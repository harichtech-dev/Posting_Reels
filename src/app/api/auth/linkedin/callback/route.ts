import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

export async function GET(req: Request) {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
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
  const savedState = cookieStore.get("li_oauth_state")?.value;
  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=state_mismatch`);
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=session_expired`);
  }

  const redirectUri = `${appUrl}/api/auth/linkedin/callback`;

  try {
    // Step 1: Exchange code for access token
    const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      console.error("[LinkedIn] Token exchange failed:", JSON.stringify(tokenData));
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=token_exchange`);
    }

    const accessToken = tokenData.access_token;
    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000)
      : undefined;

    // Step 2: Get connected user's profile (OpenID Connect userinfo endpoint)
    const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meData = await meRes.json();

    if (!meData?.sub) {
      console.error("[LinkedIn] userinfo failed:", JSON.stringify(meData));
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=token_exchange`);
    }

    console.log("[LinkedIn] User authenticated:", meData.name, "(sub:", meData.sub, ")");

    // Step 3: Save to DB
    await connectDB();
    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.redirect(`${appUrl}/dashboard/settings?error=user_not_found`);
    }

    const connectedPlatforms: string[] = [];

    // Save personal LinkedIn account
    await Account.findOneAndUpdate(
      { userId: user._id, platform: "linkedin", platformUserId: meData.sub },
      {
        userId: user._id,
        platform: "linkedin",
        accessToken,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        platformUserId: meData.sub,
        platformUsername: meData.name ?? "LinkedIn Profile",
        platformAvatar: meData.picture,
      },
      { upsert: true, new: true }
    );
    if (!connectedPlatforms.includes("linkedin")) connectedPlatforms.push("linkedin");

    // Step 4: Fetch organizations via the CORRECT endpoint
    // GET /v2/organizationAcls?q=roleAssignee&role=ADMINISTRATOR
    // This requires the "Community Management API" product on the LinkedIn app.
    // If that product isn't approved, this will return 403 or empty results.
    let orgCount = 0;
    let orgError: string | null = null;

    try {
      const orgsRes = await fetch(
        "https://api.linkedin.com/v2/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&projection=(elements*(organization~(id,localizedName,vanityName,logoV2)))",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "X-Restli-Protocol-Version": "2.0.0",
          },
        }
      );

      const orgsData = await orgsRes.json();

      if (!orgsRes.ok) {
        // Common errors:
        // 403 = "Community Management API" product not approved on the LinkedIn app
        // 401 = token doesn't have org scope
        orgError = `LinkedIn API ${orgsRes.status}: ${JSON.stringify(orgsData)}`;
        console.error("[LinkedIn] Organizations fetch failed:", orgError);
      } else {
        const elements = orgsData?.elements ?? [];

        for (const el of elements) {
          // The org data is nested under "organization~" key
          const org = el["organization~"];
          if (!org?.id) continue;

          const orgId = String(org.id);
          const orgName = org.localizedName ?? org.vanityName ?? `Organization ${orgId}`;
          const logoUrl =
            org.logoV2?.imageOriginal ??
            org.logoV2?.["400x400"]?.comElement ??
            null;

          await Account.findOneAndUpdate(
            { userId: user._id, platform: "linkedin", platformUserId: orgId },
            {
              userId: user._id,
              platform: "linkedin",
              accessToken,
              refreshToken: tokenData.refresh_token,
              expiresAt,
              platformUserId: orgId,
              platformUsername: orgName,
              platformAvatar: logoUrl,
              platformName: "organization",
              parentPageId: meData.sub,
            },
            { upsert: true, new: true }
          );
          orgCount++;
          console.log("[LinkedIn] Saved organization:", orgName, "(id:", orgId, ")");
        }
      }
    } catch (orgErr) {
      orgError = orgErr instanceof Error ? orgErr.message : String(orgErr);
      console.error("[LinkedIn] Organizations fetch exception:", orgError);
    }

    // Build result info for the redirect
    const orgInfo = orgCount > 0 ? ` + ${orgCount} organization(s)` : "";
    const orgWarning = orgError
      ? `&org_error=${encodeURIComponent("Organization fetch failed - ensure Community Management API product is enabled on your LinkedIn app")}`
      : "";

    for (const p of connectedPlatforms) {
      if (!user.connectedPlatforms.includes(p)) {
        user.connectedPlatforms.push(p);
      }
    }
    await user.save();

    cookieStore.delete("li_oauth_state");
    cookieStore.delete("li_add_another");

    return NextResponse.redirect(
      `${appUrl}/dashboard/settings?connected=linkedin${orgInfo}${orgWarning}`
    );
  } catch (err: any) {
    console.error("[LinkedIn] OAuth callback error:", err);
    if (err?.code === 11000) {
      console.error("[LinkedIn] E11000 duplicate key error:", JSON.stringify(err.keyPattern));
      return NextResponse.redirect(
        `${appUrl}/dashboard/settings?error=duplicate_key&detail=${encodeURIComponent(
          `Stale index detected: ${JSON.stringify(err.keyPattern)}. Run: npx tsx scripts/fix-account-index.ts`
        )}`
      );
    }
    return NextResponse.redirect(`${appUrl}/dashboard/settings?error=server_error`);
  }
}
