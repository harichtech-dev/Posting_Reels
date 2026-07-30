export type Platform = "instagram" | "facebook" | "twitter" | "youtube" | "linkedin";

// A single connected account/page (e.g. one specific Facebook Page, or one
// specific Instagram Business account). A user can have several of these
// for the same platform.
export interface ConnectedAccount {
  id: string;
  platform: Platform;
  platformUsername?: string;
  platformUserId?: string;
  platformAvatar?: string;
  platformName?: string;
  parentPageId?: string;
  isConnected: boolean;
}

export type PlatformStatus = "idle" | "loading" | "success" | "error";

export interface PlatformConfig {
  id: Platform;
  label: string;
  color: string;
  icon: string;
  maxChars?: number;
}

export interface PostDraft {
  id?: string;
  content: string;
  mediaUrls: string[];
  platforms: Platform[];
  scheduledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublishedPost {
  id: string;
  userId: string;
  content: string;
  mediaUrls: string[];
  platforms: {
    platform: Platform;
    status: "pending" | "published" | "failed" | "scheduled";
    externalId?: string;
    error?: string;
    publishedAt?: Date;
  }[];
  scheduledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type PlanTier = "starter" | "personal" | "agency";

export interface UserPlan {
  tier: PlanTier | null;
  accountLimit: number;
  status: "trialing" | "active" | "expired" | "cancelled";
  trialEndsAt?: string;
  selectedAt?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
  connectedPlatforms: Platform[];
  plan: UserPlan;
  onboardingCompleted: boolean;
}

export interface PublishResult {
  platform: Platform;
  success: boolean;
  error?: string;
  externalId?: string;
}

export interface Toast {
  id: string;
  type: "success" | "error" | "loading";
  message: string;
  platform?: Platform;
}
