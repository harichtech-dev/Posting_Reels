import { BasePlatform, PublishOptions, PublishResult, DeleteResult } from "./base";
import { Account } from "@/models/Account";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class FacebookPlatform extends BasePlatform {
  readonly platform = "facebook";
  readonly label = "Facebook";

  /**
   * Priority:
   * 1. Settings mein manually saved long-lived Page Access Token (DB mein) —
   *    ye properly permission-scoped hota hai aur practically expire nahi hota
   *    jab tak permission revoke na ho.
   * 2. App ID + App Secret se fresh token (sirf tab kaam karega jab App ko
   *    Meta se "Page Public Metadata Access" feature approved ho — App Review).
   * 3. .env fallback (legacy/manual).
   */
  private async getFBCredentials(
    userId: string
  ): Promise<{ pageToken: string; pageId: string } | null> {
    const fbAccount = await Account.findOne({ userId, platform: "facebook" });

    const pageId =
      fbAccount?.platformName?.trim() || fbAccount?.platformUserId?.trim();

    // 1. Manually saved real Page Access Token (preferred — no App Review needed)
    if (
      fbAccount?.accessToken &&
      fbAccount.accessToken !== "pending" &&
      pageId &&
      pageId !== fbAccount?.appId
    ) {
      return { pageToken: fbAccount.accessToken, pageId };
    }

    const appId = fbAccount?.appId;
    const appSecret = fbAccount?.appSecret;

    // 2. App ID/Secret based auto-refresh (works only with App Review approval)
    if (appId && appSecret && pageId) {
      try {
        const appTokenRes = await fetch(
          `${GRAPH_BASE}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&grant_type=client_credentials`
        );
        const appTokenData = await appTokenRes.json();
        if (!appTokenData.access_token) {
          console.error("FB: App token failed:", appTokenData);
        } else {
          const pageTokenRes = await fetch(
            `${GRAPH_BASE}/${pageId}?fields=access_token&access_token=${appTokenData.access_token}`
          );
          const pageTokenData = await pageTokenRes.json();
          if (pageTokenData.access_token) {
            return { pageToken: pageTokenData.access_token, pageId };
          }
          console.error("FB: Page token failed:", pageTokenData);
        }
      } catch (err) {
        console.error("FB getFBCredentials error:", err);
      }
    }

    // 2b. Even if app-token method failed, a manually saved token in DB still works
    if (fbAccount?.accessToken && fbAccount.accessToken !== "pending" && pageId) {
      return { pageToken: fbAccount.accessToken, pageId };
    }

    // 3. Last resort: .env values (legacy/manual setup)
    const envPageToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
    const envPageId = process.env.FACEBOOK_PAGE_ID;
    if (envPageToken && envPageId) {
      return { pageToken: envPageToken, pageId: envPageId };
    }

    return null;
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const creds = await this.getFBCredentials(options.userId);

    if (!creds) {
      return {
        success: false,
        error:
          "Facebook configured nahi hai. Settings mein App ID, App Secret & Page ID add karo — ek baar add karne ke baad token khud-ba-khud refresh hota rahega.",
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
              "Page Token invalid ho gaya. Settings mein App ID / App Secret / Page ID dobara check karo (ye galat ya purane Page ke ho sakte hain).",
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
    const pageToken = creds?.pageToken || process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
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