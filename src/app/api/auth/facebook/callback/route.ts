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

    // Upsert a lightweight Account representing the Facebook login identity.
    // This is a non-postable grouping node — Pages nest under it.
    await Account.findOneAndUpdate(
      { userId: user._id, platform: "facebook", platformUserId: meData.id },
      {
        userId: user._id,
        platform: "facebook",
        platformUserId: meData.id,
        platformUsername: meData.name ?? "Facebook Login",
        platformName: "login",
        accessToken: "n/a",
      },
      { upsert: true, new: true }
    );

    if (pagesData?.data?.length > 0) {
      console.log("STEP 6 - Found", pagesData.data.length, "page(s)");

      // Loop over EVERY page the user manages (not just the first one), so
      // someone with multiple Facebook Pages can connect all of them.
      for (const page of pagesData.data) {
        const pageToken: string = page.access_token;
        const pageId: string = page.id;
        const pageName: string = page.name ?? "Facebook Page";

        await Account.findOneAndUpdate(
          { userId: user._id, platform: "facebook", platformUserId: pageId },
          {
            userId: user._id,
            platform: "facebook",
            accessToken: pageToken,
            platformUserId: pageId,
            platformUsername: pageName,
            parentPageId: meData.id,
          },
          { upsert: true, new: true }
        );
        if (!connectedPlatforms.includes("facebook")) connectedPlatforms.push("facebook");

        // Check if THIS page has a linked Instagram Business account
        const igRes = await fetch(
          `${GRAPH_BASE}/${pageId}?fields=instagram_business_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(pageToken)}`
        );
        const igData = await igRes.json();
        const igId = igData?.instagram_business_account?.id;

        if (igId) {
          console.log("Found Instagram Business Account on page", pageName, ":", igId);
          await Account.findOneAndUpdate(
            { userId: user._id, platform: "instagram", platformUserId: igId },
            {
              userId: user._id,
              platform: "instagram",
              // IG posting reuses the SAME page token as its parent FB page.
              accessToken: pageToken,
              platformUserId: igId,
              platformUsername: igData.instagram_business_account?.username ?? `ig_${igId}`,
              platformAvatar: igData.instagram_business_account?.profile_picture_url,
              parentPageId: pageId,
              platformName: pageName,
            },
            { upsert: true, new: true }
          );
          if (!connectedPlatforms.includes("instagram")) connectedPlatforms.push("instagram");
        }
      }
    } else {
      // No pages returned from Meta for this login. This is NOT an env
      // config issue — it means the Facebook account the user just logged
      // into doesn't manage any Facebook Page (or didn't grant the
      // "pages_show_list" permission). There is no manual fallback here on
      // purpose: everything must come from the real OAuth redirect.
      console.warn("STEP 6 - /me/accounts returned no pages for this Facebook login.");
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=no_facebook_page`);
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
  } catch (err: any) {
    console.error("Facebook OAuth callback error:", err);
    // MongoDB duplicate-key error (E11000) = stale index blocking second account
    if (err?.code === 11000) {
      console.error("[Facebook] E11000 duplicate key error:", JSON.stringify(err.keyPattern));
      return NextResponse.redirect(
        `${appUrl}/dashboard/settings?error=duplicate_key&detail=${encodeURIComponent(
          `Stale index detected: ${JSON.stringify(err.keyPattern)}. Run: npx tsx scripts/fix-account-index.ts`
        )}`
      );
    }
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=server_error`);
  }
}
