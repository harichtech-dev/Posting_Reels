import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET(req: Request) {
  const appId = process.env.FACEBOOK_APP_ID;
  const configId = process.env.FACEBOOK_CONFIG_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!appId || !appUrl) {
    return NextResponse.json(
      { error: "Facebook App not configured." },
      { status: 500 }
    );
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  const { searchParams } = new URL(req.url);
  const addAnother = searchParams.get("add") === "1";

  const redirectUri = `${appUrl}/api/auth/facebook/callback`;

  // When adding another account, force the login/account-chooser screen
  // instead of silently reusing the active Facebook session.
  const authType = addAnother ? "reauthenticate" : "rerequest";

  let fbUrl: string;

  if (configId) {
    // Facebook Login for Business — shows a dedicated asset picker (Pages)
    // so the user can explicitly choose which Pages to share with the app.
    fbUrl =
      `https://www.facebook.com/v21.0/dialog/oauth` +
      `?client_id=${appId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&config_id=${configId}` +
      `&response_type=code` +
      `&auth_type=${authType}`;
  } else {
    // Fallback: classic scope-based flow (may only return previously-granted Pages)
    const scopes = [
      "public_profile",
      "business_management",
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "pages_manage_metadata",
      "instagram_basic",
      "instagram_content_publish",
      "instagram_manage_contents",
    ].join(",");

    fbUrl =
      `https://www.facebook.com/v21.0/dialog/oauth` +
      `?client_id=${appId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent(scopes)}` +
      `&response_type=code` +
      `&auth_type=${authType}`;
  }

  return NextResponse.redirect(fbUrl);
}
