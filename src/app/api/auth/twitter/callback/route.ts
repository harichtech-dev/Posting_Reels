import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

export async function GET(req: Request) {
  const clientId = process.env.TWITTER_CLIENT_ID;
  const clientSecret = process.env.TWITTER_CLIENT_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!clientId || !clientSecret || !appUrl) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=not_configured`);
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const errorParam = searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=cancelled`);
  }
  if (!code) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=missing_code`);
  }

  const cookieStore = cookies();
  const savedState = cookieStore.get("tw_oauth_state")?.value;
  const codeVerifier = cookieStore.get("tw_oauth_verifier")?.value;

  if (!savedState || !codeVerifier || savedState !== state) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=state_mismatch`);
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=session_expired`);
  }

  const redirectUri = `${appUrl}/api/auth/twitter/callback`;

  try {
    // Step 1: Exchange code for access token (confidential client -> Basic auth)
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch("https://api.twitter.com/2/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basicAuth}`,
      },
      body: new URLSearchParams({
        code,
        grant_type: "authorization_code",
        client_id: clientId,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      console.error("Twitter token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=token_exchange`);
    }

    // Step 2: Get the connected Twitter user's profile
    const meRes = await fetch("https://api.twitter.com/2/users/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const meData = await meRes.json();
    const twUser = meData?.data;

    // Step 3: Save to DB
    await connectDB();
    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=user_not_found`);
    }

    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000)
      : undefined;

    await Account.findOneAndUpdate(
      { userId: user._id, platform: "twitter" },
      {
        userId: user._id,
        platform: "twitter",
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        platformUserId: twUser?.id ?? "unknown",
        platformUsername: twUser?.username ? `@${twUser.username}` : "Twitter Account",
      },
      { upsert: true, new: true }
    );

    if (!user.connectedPlatforms.includes("twitter")) {
      user.connectedPlatforms.push("twitter");
      await user.save();
    }

    cookieStore.delete("tw_oauth_state");
    cookieStore.delete("tw_oauth_verifier");

    return NextResponse.redirect(`${appUrl}/dashboard/settings?connected=twitter`);
  } catch (err: any) {
    console.error("Twitter OAuth callback error:", err);
    if (err?.code === 11000) {
      console.error("[Twitter] E11000 duplicate key error:", JSON.stringify(err.keyPattern));
      return NextResponse.redirect(
        `${appUrl}/dashboard/settings?error=duplicate_key&detail=${encodeURIComponent(
          `Stale index detected: ${JSON.stringify(err.keyPattern)}. Run: npx tsx scripts/fix-account-index.ts`
        )}`
      );
    }
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=server_error`);
  }
}
