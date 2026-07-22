import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

const VALID_PLATFORMS = ["twitter", "instagram", "facebook", "linkedin", "youtube"];
const APP_SECRET_PLATFORMS = ["facebook", "instagram"];

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { platform, appId, appSecret, accessToken, pageId, igBusinessId, pageAccessToken } = body;

    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // === Facebook: long-lived Page Access Token (recommended, no App Review needed) ===
    if (platform === "facebook" && pageAccessToken?.trim()) {
      if (!pageId?.trim()) {
        return NextResponse.json({ error: "Page ID is required" }, { status: 400 });
      }

      // Verify the token actually works for this page
      const verifyRes = await fetch(
        `https://graph.facebook.com/v21.0/${pageId.trim()}?fields=id,name&access_token=${encodeURIComponent(
          pageAccessToken.trim()
        )}`
      );
      const verifyData = await verifyRes.json();

      if (verifyData.error || !verifyData.id) {
        const errMsg = verifyData.error?.message ?? "Invalid Page Access Token or Page ID";
        return NextResponse.json({ error: `Meta API: ${errMsg}` }, { status: 400 });
      }

      await Account.findOneAndUpdate(
        { userId: user._id, platform: "facebook" },
        {
          $set: {
            userId: user._id,
            platform: "facebook",
            appId: appId?.trim() || undefined,
            appSecret: appSecret?.trim() || undefined,
            accessToken: pageAccessToken.trim(),
            platformUserId: pageId.trim(),
            platformName: pageId.trim(),
            platformUsername: verifyData.name || `Page ID: ${pageId.trim()}`,
          },
        },
        { upsert: true, new: true }
      );

      if (!user.connectedPlatforms?.includes("facebook")) {
        user.connectedPlatforms = [...(user.connectedPlatforms || []), "facebook"];
        await user.save();
      }

      return NextResponse.json({ success: true, message: "Facebook Page connected!" });
    }

    if (APP_SECRET_PLATFORMS.includes(platform)) {
      if (!appId?.trim() || !appSecret?.trim()) {
        return NextResponse.json({ error: "App ID and App Secret are required" }, { status: 400 });
      }

      // Verify credentials with Meta API
      const verifyRes = await fetch(
        `https://graph.facebook.com/oauth/access_token?client_id=${appId.trim()}&client_secret=${appSecret.trim()}&grant_type=client_credentials`
      );
      const verifyData = await verifyRes.json();

      if (verifyData.error || !verifyData.access_token) {
        const errMsg = verifyData.error?.message ?? "Invalid App ID or App Secret";
        return NextResponse.json({ error: `Meta API: ${errMsg}` }, { status: 400 });
      }

      const updateData: Record<string, unknown> = {
        userId: user._id,
        platform,
        appId: appId.trim(),
        appSecret: appSecret.trim(),
        accessToken: verifyData.access_token,
        platformUserId:
          platform === "facebook"
            ? pageId?.trim() || appId.trim()
            : igBusinessId?.trim() || appId.trim(),
        platformUsername:
          platform === "facebook"
            ? pageId?.trim()
              ? `Page ID: ${pageId.trim()}`
              : `App: ${appId.trim()}`
            : igBusinessId?.trim()
            ? `IG ID: ${igBusinessId.trim()}`
            : `App: ${appId.trim()}`,
        platformName: pageId?.trim() || "",
      };

      await Account.findOneAndUpdate(
        { userId: user._id, platform },
        { $set: updateData },
        { upsert: true, new: true }
      );

      if (!user.connectedPlatforms?.includes(platform)) {
        user.connectedPlatforms = [...(user.connectedPlatforms || []), platform];
        await user.save();
      }

      return NextResponse.json({ success: true, message: `${platform} credentials verified & saved!` });
    } else {
      // Twitter / LinkedIn / YouTube — Bearer Token
      if (!accessToken?.trim()) {
        return NextResponse.json({ error: "Access Token is required" }, { status: 400 });
      }

      await Account.findOneAndUpdate(
        { userId: user._id, platform },
        {
          $set: {
            userId: user._id,
            platform,
            accessToken: accessToken.trim(),
            platformUserId: `manual_${platform}_${user._id}`,
            platformUsername: `${platform}_account`,
          },
        },
        { upsert: true, new: true }
      );

      if (!user.connectedPlatforms?.includes(platform)) {
        user.connectedPlatforms = [...(user.connectedPlatforms || []), platform];
        await user.save();
      }

      return NextResponse.json({ success: true, message: `${platform} token saved!` });
    }
  } catch (error) {
    console.error("Connect error:", error);
    return NextResponse.json({ error: "Failed to connect" }, { status: 500 });
  }
}