import { BasePlatform } from "./base";
import { TwitterPlatform } from "./twitter";
import { InstagramPlatform } from "./instagram";
import { FacebookPlatform } from "./facebook";
import { LinkedInPlatform } from "./linkedin";
import { YouTubePlatform } from "./youtube";

const platformInstances: Record<string, BasePlatform> = {
  twitter: new TwitterPlatform(),
  instagram: new InstagramPlatform(),
  facebook: new FacebookPlatform(),
  linkedin: new LinkedInPlatform(),
  youtube: new YouTubePlatform(),
};

export function getPlatform(name: string): BasePlatform | undefined {
  return platformInstances[name];
}

export function getAllPlatforms(): BasePlatform[] {
  return Object.values(platformInstances);
}

export { BasePlatform } from "./base";
export type { PublishOptions, PublishResult } from "./base";
