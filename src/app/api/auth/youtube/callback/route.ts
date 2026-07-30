import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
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
  const savedState = cookieStore.get("yt_oauth_state")?.value;
  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=state_mismatch`);
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=session_expired`);
  }

  const redirectUri = `${appUrl}/api/auth/youtube/callback`;

  try {
    // Step 1: Exchange code for access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      console.error("YouTube token exchange failed:", tokenData);
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=token_exchange`);
    }

    // Step 2: Get the connected channel's info
    const chRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
    );
    const chData = await chRes.json();
    const channel = chData?.items?.[0];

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
      { userId: user._id, platform: "youtube" },
      {
        userId: user._id,
        platform: "youtube",
        accessToken: tokenData.access_token,
        // Google only sends refresh_token on first-ever consent; keep old one if missing this time
        ...(tokenData.refresh_token ? { refreshToken: tokenData.refresh_token } : {}),
        expiresAt,
        appId: clientId,
        appSecret: clientSecret,
        platformUserId: channel?.id ?? "unknown",
        platformUsername: channel?.snippet?.title ?? "YouTube Channel",
      },
      { upsert: true, new: true }
    );

    if (!user.connectedPlatforms.includes("youtube")) {
      user.connectedPlatforms.push("youtube");
      await user.save();
    }

    cookieStore.delete("yt_oauth_state");

    return NextResponse.redirect(`${appUrl}/dashboard/settings?connected=youtube`);
  } catch (err: any) {
    console.error("[YouTube] OAuth callback error:", err);
    if (err?.code === 11000) {
      console.error("[YouTube] E11000 duplicate key error:", JSON.stringify(err.keyPattern));
      return NextResponse.redirect(
        `${appUrl}/dashboard/settings?error=duplicate_key&detail=${encodeURIComponent(
          `Stale index detected: ${JSON.stringify(err.keyPattern)}. Run: npx tsx scripts/fix-account-index.ts`
        )}`
      );
    }
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=server_error`);
  }
}
