import { BasePlatform, PublishOptions, PublishResult } from "./base";
import { Account } from "@/models/Account";

export class LinkedInPlatform extends BasePlatform {
  readonly platform = "linkedin";
  readonly label = "LinkedIn";

  // LinkedIn "urn:li:person:me" literal accept nahi karta — real Member ID
  // (sub) chahiye hota hai. Ye function ek baar /v2/userinfo se member ID
  // nikal ke Account me cache kar deta hai, taaki dobara API call na lage.
  private async getMemberUrn(userId: string, token: string): Promise<string | null> {
    const account = await Account.findOne({ userId, platform: "linkedin" });

    if (account?.platformUserId && account.platformUserId.startsWith("urn:li:person:")) {
      return account.platformUserId;
    }

    try {
      const res = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!data?.sub) {
        console.error("LinkedIn userinfo failed:", data);
        return null;
      }

      const urn = `urn:li:person:${data.sub}`;

      if (account) {
        account.platformUserId = urn;
        account.platformUsername = data.name || account.platformUsername;
        await account.save();
      }

      return urn;
    } catch (err) {
      console.error("LinkedIn getMemberUrn error:", err);
      return null;
    }
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const auth = await this.getAccessToken(options.userId);
    if (!auth) {
      return { success: false, error: "LinkedIn not connected. Add token in Settings." };
    }
    if (auth.isDemo) {
      return { success: true, externalId: `demo_${Date.now()}` };
    }

    const authorUrn = await this.getMemberUrn(options.userId, auth.token);
    if (!authorUrn) {
      return {
        success: false,
        error: "LinkedIn member ID nahi mil paaya. Token me 'openid' + 'profile' scope check karo.",
      };
    }

    try {
      const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify({
          author: authorUrn,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text: options.content },
              shareMediaCategory: "NONE",
            },
          },
          visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
        }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.message ?? "LinkedIn API error" };
      return { success: true, externalId: data.id };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "LinkedIn publish failed" };
    }
  }
}