export type Platform = "instagram" | "facebook" | "twitter" | "youtube" | "linkedin";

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

export interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
  connectedPlatforms: Platform[];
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
