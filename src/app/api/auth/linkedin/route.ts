import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET(req: Request) {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!clientId || !appUrl) {
    return NextResponse.json(
      { error: "LinkedIn App not configured. Please contact support." },
      { status: 500 }
    );
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  const { searchParams } = new URL(req.url);
  const addAnother = searchParams.get("add") === "1";

  const redirectUri = `${appUrl}/api/auth/linkedin/callback`;
  const state = crypto.randomBytes(16).toString("hex");

  cookies().set("li_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 10,
    path: "/",
  });

  // Save whether this is an "add another" attempt
  if (addAnother) {
    cookies().set("li_add_another", "1", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 10,
      path: "/",
    });
  }

  // Scopes:
  // - openid, profile, email: OIDC identity
  // - w_member_social: post as member
  // - rw_organization_social: post as organization (requires Community Management API product)
const scopes = ["openid", "profile", "email", "w_member_social"].join(" ");

  const authUrl =
    `https://www.linkedin.com/oauth/v2/authorization` +
    `?response_type=code` +
    `&client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${encodeURIComponent(state)}`;

  return NextResponse.redirect(authUrl);
}
