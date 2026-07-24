import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export async function GET(req: Request) {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const envPageId = process.env.FACEBOOK_PAGE_ID;
  const envPageToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  const envIgId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;

  if (!appId || !appSecret || !appUrl) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=not_configured`);
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const errorParam = searchParams.get("error");

  if (errorParam) {
    console.error("Facebook OAuth - User denied or error:", errorParam);
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=cancelled`);
  }

  if (!code) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=missing_code`);
  }

  // Get current user from NextAuth session
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=session_expired`);
  }

  const redirectUri = `${appUrl}/api/auth/facebook/callback`;

  try {
    console.log("\n=== FACEBOOK OAUTH DEBUG START ===");
    console.log("User email (from session):", session.user.email);

    // Step 1: Exchange code for short-lived token
    const tokenRes = await fetch(
      `${GRAPH_BASE}/oauth/access_token` +
        `?client_id=${appId}` +
        `&client_secret=${appSecret}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&code=${code}`
    );
    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      console.error("STEP 1 FAILED:", JSON.stringify(tokenData, null, 2));
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=token_exchange`);
    }
    const shortToken = tokenData.access_token;
    console.log("STEP 1 OK - Short-lived token obtained");

    // Step 2: Exchange for long-lived token
    const longTokenRes = await fetch(
      `${GRAPH_BASE}/oauth/access_token` +
        `?grant_type=fb_exchange_token` +
        `&client_id=${appId}` +
        `&client_secret=${appSecret}` +
        `&fb_exchange_token=${shortToken}`
    );
    const longTokenData = await longTokenRes.json();
    const longToken = longTokenData.access_token ?? shortToken;
    console.log("STEP 2 OK - Long-lived token obtained");

    // Step 3: Debug - Get user info
    const meRes = await fetch(
      `${GRAPH_BASE}/me?fields=id,name,email&access_token=${encodeURIComponent(longToken)}`
    );
    const meData = await meRes.json();
    console.log("STEP 3 - OAuth User:", JSON.stringify(meData, null, 2));

    // Step 4: Debug - Check permissions
    const permsRes = await fetch(
      `${GRAPH_BASE}/me/permissions?access_token=${encodeURIComponent(longToken)}`
    );
    const permsData = await permsRes.json();
    console.log("STEP 4 - Permissions:", JSON.stringify(permsData, null, 2));

    const grantedPerms = permsData?.data
      ?.filter((p: { status: string }) => p.status === "granted")
      .map((p: { permission: string }) => p.permission) ?? [];
    console.log("Granted permissions:", grantedPerms);

    // Step 5: Get Pages
    const pagesRes = await fetch(
      `${GRAPH_BASE}/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(longToken)}`
    );
    const pagesData = await pagesRes.json();
    console.log("STEP 5 - Pages Response:", JSON.stringify(pagesData, null, 2));

    // Find user from session
    await connectDB();
    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      console.error("User not found in DB:", session.user.email);
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=user_not_found`);
    }

    const connectedPlatforms: string[] = [];

    if (pagesData?.data?.length > 0) {
      console.log("STEP 6 - Found", pagesData.data.length, "page(s)");

      const page = pagesData.data[0];
      const pageToken: string = page.access_token;
      const pageId: string = page.id;
      const pageName: string = page.name ?? "Facebook Page";

      await Account.findOneAndUpdate(
        { userId: user._id, platform: "facebook" },
        {
          userId: user._id,
          platform: "facebook",
          accessToken: pageToken,
          platformUserId: pageId,
          platformUsername: pageName,
        },
        { upsert: true, new: true }
      );
      connectedPlatforms.push("facebook");

      const igRes = await fetch(
        `${GRAPH_BASE}/${pageId}?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(pageToken)}`
      );
      const igData = await igRes.json();
      const igId = igData?.instagram_business_account?.id;

      if (igId) {
        console.log("Found Instagram Business Account:", igId);
        await Account.findOneAndUpdate(
          { userId: user._id, platform: "instagram" },
          {
            userId: user._id,
            platform: "instagram",
            accessToken: pageToken,
            platformUserId: igId,
            platformUsername: igData.instagram_business_account?.username ?? `ig_${igId}`,
          },
          { upsert: true, new: true }
        );
        connectedPlatforms.push("instagram");
      }
    } else {
      // Fallback to env credentials
      console.warn("STEP 6 - /me/accounts empty, trying env fallback...");

      if (envPageId && envPageToken) {
        await Account.findOneAndUpdate(
          { userId: user._id, platform: "facebook" },
          {
            userId: user._id,
            platform: "facebook",
            accessToken: envPageToken,
            platformUserId: envPageId,
            platformUsername: "SHILP GROUP",
          },
          { upsert: true, new: true }
        );
        connectedPlatforms.push("facebook");

        if (envIgId) {
          await Account.findOneAndUpdate(
            { userId: user._id, platform: "instagram" },
            {
              userId: user._id,
              platform: "instagram",
              accessToken: envPageToken,
              platformUserId: envIgId,
              platformUsername: `ig_${envIgId}`,
            },
            { upsert: true, new: true }
          );
          connectedPlatforms.push("instagram");
        }
      } else {
        return NextResponse.redirect(`${appUrl}/dashboard/settings?error=no_facebook_page`);
      }
    }

    for (const p of connectedPlatforms) {
      if (!user.connectedPlatforms.includes(p)) {
        user.connectedPlatforms.push(p);
      }
    }
    await user.save();

    console.log("=== FACEBOOK OAUTH END ===");
    console.log("Connected:", connectedPlatforms.join(", "));

    return NextResponse.redirect(
      `${appUrl}/dashboard/settings?connected=${connectedPlatforms.join(",")}`
    );
  } catch (err) {
    console.error("Facebook OAuth callback error:", err);
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=server_error`);
  }
}
