import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decode } from "next-auth/jwt";

export async function middleware(req: NextRequest) {
  const sessionToken =
    req.cookies.get("__Secure-next-auth.session-token")?.value ||
    req.cookies.get("next-auth.session-token")?.value;

  const pathname = req.nextUrl.pathname;

  // Onboarding routes — allow if logged in, redirect to dashboard if onboarding done
  if (pathname.startsWith("/onboarding")) {
    if (!sessionToken) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", req.url);
      return NextResponse.redirect(loginUrl);
    }

    // Decode JWT to check onboarding status
    try {
      const token = await decode({
        token: sessionToken,
        secret: process.env.NEXTAUTH_SECRET!,
      });

      if (token?.onboardingCompleted === true) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
    } catch {
      // If token invalid, let auth handle it
    }

    return NextResponse.next();
  }

  // Dashboard routes — require login
  if (pathname.startsWith("/dashboard")) {
    if (!sessionToken) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", req.url);
      return NextResponse.redirect(loginUrl);
    }

    // Decode JWT to check onboarding status
    try {
      const token = await decode({
        token: sessionToken,
        secret: process.env.NEXTAUTH_SECRET!,
      });

      // New user with no plan selected yet — redirect to onboarding
      if (token?.onboardingCompleted === false && !token?.planTier) {
        return NextResponse.redirect(new URL("/onboarding/plan-selection", req.url));
      }
    } catch {
      // If token invalid, let auth handle it
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*"],
};
