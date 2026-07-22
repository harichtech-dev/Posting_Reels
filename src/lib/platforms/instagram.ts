import { BasePlatform, PublishOptions, PublishResult, DeleteResult } from "./base";
import { Account } from "@/models/Account";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class InstagramPlatform extends BasePlatform {
  readonly platform = "instagram";
  readonly label = "Instagram";

  private async getIGCredentials(
    userId: string
  ): Promise<{ pageToken: string; igId: string } | null> {
    // 1. Env fallback
    const envPageToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
    const envIgId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
    if (envPageToken && envIgId) {
      return { pageToken: envPageToken, igId: envIgId };
    }

    const igAccount = await Account.findOne({ userId, platform: "instagram" });
    const fbAccount = await Account.findOne({ userId, platform: "facebook" });
    const igId = igAccount?.platformUserId;

    if (!igId || igId === "pending") {
      console.warn("IG: Missing Instagram Business Account ID.");
      return null;
    }

    // 2. PREFERRED: Facebook tab me jo long-lived Page Access Token already
    // save kiya hai, wahi token Instagram posting ke liye reuse karte hain
    // (IG Business Account same Facebook Page se linked hota hai, isliye
    // same Page Token Graph API me dono jagah kaam karta hai). Isse purana
    // "App Secret se naya token banao" wala fragile flow hata diya — wahi
    // baar-baar "Instagram token expired" error de raha tha.
    if (fbAccount?.accessToken && fbAccount.accessToken !== "pending") {
      return { pageToken: fbAccount.accessToken, igId };
    }

    // 3. FALLBACK: agar Facebook tab connect nahi kiya, App ID/Secret se
    // purana exchange flow try karo (advanced/legacy users ke liye).
    const appId = igAccount?.appId;
    const appSecret = igAccount?.appSecret;
    const fbPageId = igAccount?.platformName;

    if (!appId || !appSecret || !fbPageId) {
      console.warn("IG: Missing credentials. Pehle Facebook tab connect karo, ya App ID/Secret/Page ID daalo.");
      return null;
    }

    try {
      // App Token lo
      const appTokenRes = await fetch(
        `${GRAPH_BASE}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&grant_type=client_credentials`
      );
      const appTokenData = await appTokenRes.json();
      if (!appTokenData.access_token) {
        console.error("IG: App token failed:", appTokenData);
        return null;
      }

      // Page Token lo
      const pageTokenRes = await fetch(
        `${GRAPH_BASE}/${fbPageId}?fields=access_token&access_token=${appTokenData.access_token}`
      );
      const pageTokenData = await pageTokenRes.json();
      if (pageTokenData.error || !pageTokenData.access_token) {
        console.error("IG: Page token failed:", pageTokenData);
        return null;
      }

      return { pageToken: pageTokenData.access_token, igId };
    } catch (err) {
      console.error("IG getIGCredentials error:", err);
      return null;
    }
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const creds = await this.getIGCredentials(options.userId);
    if (!creds) {
      return {
        success: false,
        error: "Instagram not configured. Add App ID, App Secret, FB Page ID & IG Business ID in Settings.",
      };
    }

    const { pageToken, igId } = creds;
    const mediaUrl = options.mediaUrls?.[0]?.trim();

    if (!mediaUrl) {
      return { success: false, error: "Instagram requires at least one image." };
    }
    if (!/^https?:\/\//i.test(mediaUrl)) {
      return { success: false, error: `Image URL must be public (https://...). Got: ${mediaUrl}` };
    }

    try {
      // Step 1: Media container banao
      console.log("=== Instagram Step 1: Create Media ===", { igId, mediaUrl });

      const createRes = await fetch(`${GRAPH_BASE}/${igId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: mediaUrl,
          caption: options.content,
          access_token: pageToken,
        }),
      });
      const createData = await createRes.json();

      if (createData.error || !createData.id) {
        const e = createData.error || {};
        if (e.code === 190) {
          return { success: false, error: "Instagram token expired. Re-save credentials in Settings." };
        }
        return {
          success: false,
          error: `Instagram Error (${e.code ?? createRes.status}): ${e.message ?? "Media creation failed"}`,
        };
      }

      console.log("IG container created:", createData.id);

      // Step 2: Publish karo
      console.log("=== Instagram Step 2: Publish ===");

      const pubRes = await fetch(`${GRAPH_BASE}/${igId}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creation_id: createData.id, access_token: pageToken }),
      });
      const pubData = await pubRes.json();

      if (pubData.error || !pubData.id) {
        const e = pubData.error || {};
        return {
          success: false,
          error: `Instagram Publish Error (${e.code ?? pubRes.status}): ${e.message ?? "Publish failed"}`,
        };
      }

      console.log("Instagram publish success. Media ID:", pubData.id);
      return { success: true, externalId: pubData.id };
    } catch (err) {
      console.error("Instagram publish error:", err);
      return { success: false, error: err instanceof Error ? err.message : "Instagram publish failed" };
    }
  }

  async deletePost(externalId: string): Promise<DeleteResult> {
    if (externalId.startsWith("demo_")) return { success: true };
    return { success: false, error: "Instagram delete not supported via API" };
  }
}