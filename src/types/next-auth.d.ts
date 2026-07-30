import { DefaultSession, DefaultUser } from "next-auth";
import { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      plan?: {
        tier?: string | null;
        accountLimit?: number;
        status?: string;
      };
      onboardingCompleted?: boolean;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    plan?: {
      tier?: string | null;
      accountLimit?: number;
      status?: string;
    };
    onboardingCompleted?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    planTier?: string | null;
    accountLimit?: number;
    onboardingCompleted?: boolean;
  }
}
