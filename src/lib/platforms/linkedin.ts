import { BasePlatform, PublishOptions, PublishResult } from "./base";
import { Account } from "@/models/Account";

export class LinkedInPlatform extends BasePlatform {
  readonly platform = "linkedin";
  readonly label = "LinkedIn";

  private async getMemberUrn(userId: string, accountId?: string): Promise<string | null> {
    // If a specific account was selected, use it directly
    const account = accountId
      ? await Account.findOne({ _id: accountId, userId, platform: "linkedin" })
      : await Account.findOne({ userId, platform: "linkedin" });

    if (!account) return null;

    // If this is an organization account, return org URN directly
    if (account.platformName === "organization") {
      return `urn:li:organization:${account.platformUserId}`;
    }

    // Personal account — get/cache member URN from userinfo
    if (account.platformUserId && account.platformUserId.startsWith("urn:li:person:")) {
      return account.platformUserId;
    }

    try {
      const res = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${account.accessToken}` },
      });
      const data = await res.json();
      if (!data?.sub) {
        console.error("LinkedIn userinfo failed:", data);
        return null;
      }

      const urn = `urn:li:person:${data.sub}`;

      account.platformUserId = urn;
      account.platformUsername = data.name || account.platformUsername;
      await account.save();

      return urn;
    } catch (err) {
      console.error("LinkedIn getMemberUrn error:", err);
      return null;
    }
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    // Get the specific account's token (supports both personal and org accounts)
    const account = options.accountId
      ? await Account.findOne({ _id: options.accountId, userId: options.userId, platform: "linkedin" })
      : await Account.findOne({ userId: options.userId, platform: "linkedin" });

    if (!account?.accessToken) {
      return { success: false, error: "LinkedIn not connected. Connect in Settings." };
    }

    // Check token expiry before attempting any API call
    if (account.expiresAt && new Date(account.expiresAt) < new Date()) {
      console.error(
        `[linkedin] Token expired for account ${String(account._id)} (${account.platformUsername || "unknown"})`,
        `— expiresAt: ${account.expiresAt.toISOString()}, now: ${new Date().toISOString()}`
      );
      return {
        success: false,
        error: `LinkedIn token expired at ${account.expiresAt.toISOString()}. Reconnect LinkedIn in Settings.`,
      };
    }

    const token = account.accessToken.trim().replace(/^bearer\s+/i, "").trim();
    if (token.startsWith("demo_")) {
      return { success: true, externalId: `demo_${Date.now()}` };
    }

    const authorUrn = await this.getMemberUrn(options.userId, options.accountId);
    if (!authorUrn) {
      return {
        success: false,
        error: "LinkedIn author ID not found. Reconnect LinkedIn in Settings.",
      };
    }

    try {
      console.log("[linkedin] POST /v2/ugcPosts", {
        author: authorUrn,
        contentLength: options.content.length,
      });

      const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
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
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        console.error(
          `[linkedin] publish failed — status ${res.status}`,
          JSON.stringify(data, null, 2)
        );
        return {
          success: false,
          error: `LinkedIn ${res.status}: ${data?.message ?? data?.serviceErrorCode ?? JSON.stringify(data) ?? "unknown error"}`,
        };
      }
      return { success: true, externalId: data.id };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "LinkedIn publish failed" };
    }
  }
}
