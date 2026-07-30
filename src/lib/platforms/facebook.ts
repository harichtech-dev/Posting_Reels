import { BasePlatform, PublishOptions, PublishResult, DeleteResult } from "./base";
import { Account } from "@/models/Account";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class FacebookPlatform extends BasePlatform {
  readonly platform = "facebook";
  readonly label = "Facebook";

  /**
   * Uses the Page Access Token saved automatically when the user connected
   * Facebook via the OAuth redirect in Settings. No .env fallback and no
   * manual App ID/Secret exchange path — pure OAuth-connect only.
   */
  private async getFBCredentials(
    userId: string,
    accountId?: string
  ): Promise<{ pageToken: string; pageId: string } | null> {
    const fbAccount = accountId
      ? await Account.findOne({ _id: accountId, userId, platform: "facebook" })
      : await Account.findOne({ userId, platform: "facebook" });

    const pageId = fbAccount?.platformUserId?.trim();

    if (fbAccount?.accessToken && fbAccount.accessToken !== "pending" && pageId) {
      return { pageToken: fbAccount.accessToken, pageId };
    }

    return null;
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const creds = await this.getFBCredentials(options.userId, options.accountId);

    if (!creds) {
      return {
        success: false,
        error: "Facebook not connected. Go to Settings and connect Facebook.",
      };
    }

    const { pageToken, pageId } = creds;

    const mediaUrl = options.mediaUrls?.[0]?.trim() || null;

    if (mediaUrl && !/^https?:\/\//i.test(mediaUrl)) {
      return {
        success: false,
        error: `Image URL public hona chahiye (https://...). Got: ${mediaUrl}`,
      };
    }

    try {
      let endpoint: string;
      let body: Record<string, unknown>;

      if (mediaUrl) {
        endpoint = `${GRAPH_BASE}/${pageId}/photos`;
        body = { url: mediaUrl, caption: options.content, access_token: pageToken };
      } else {
        endpoint = `${GRAPH_BASE}/${pageId}/feed`;
        body = { message: options.content, access_token: pageToken };
      }

      console.log("=== Facebook Publish ===", { pageId, hasMedia: !!mediaUrl });

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      console.log("FB Response:", res.status, JSON.stringify(data));

      if (!res.ok || data.error) {
        const e = data.error || {};
        const code = e.code ?? res.status;
        const msg = e.message ?? "Unknown error";

        if (code === 190) {
          return {
            success: false,
            error:
              "Page Token invalid ho gaya. Settings mein jaake Facebook ko dubara Connect karo.",
          };
        }
        if (code === 200 || code === 10) {
          return {
            success: false,
            error: `Permission missing (${code}): ${msg}. Meta Developer Console → App → Permissions mein 'pages_manage_posts' add karo.`,
          };
        }
        return { success: false, error: `Facebook Error (${code}): ${msg}` };
      }

      const externalId = data.id ?? data.post_id;
      if (!externalId) return { success: false, error: "Facebook returned no post ID" };

      console.log("Facebook publish success! Post ID:", externalId);
      return { success: true, externalId };
    } catch (err) {
      console.error("Facebook publish exception:", err);
      return {
        success: false,
        error: err instanceof Error ? err.message : "Facebook publish failed",
      };
    }
  }

  async deletePost(externalId: string, userId?: string): Promise<DeleteResult> {
    if (externalId.startsWith("demo_")) return { success: true };

    const creds = userId ? await this.getFBCredentials(userId) : null;
    const pageToken = creds?.pageToken;
    if (!pageToken) return { success: false, error: "No page token for delete" };

    try {
      const res = await fetch(`${GRAPH_BASE}/${externalId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: pageToken }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        return { success: false, error: `Delete failed: ${data.error?.message ?? res.status}` };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Delete failed" };
    }
  }
}