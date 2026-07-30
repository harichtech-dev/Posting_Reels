import { BasePlatform, PublishOptions, PublishResult, DeleteResult } from "./base";
import { Account } from "@/models/Account";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class InstagramPlatform extends BasePlatform {
  readonly platform = "instagram";
  readonly label = "Instagram";

  private async getIGCredentials(
    userId: string,
    accountId?: string
  ): Promise<{ pageToken: string; igId: string } | null> {
    // Pick the exact Instagram account the user selected in Compose. If none
    // was specified, fall back to the first connected Instagram account.
    // No .env fallback and no manual App ID/Secret path here on purpose —
    // this only works with a real Facebook OAuth connect done in Settings.
    const igAccount = accountId
      ? await Account.findOne({ _id: accountId, userId, platform: "instagram" })
      : await Account.findOne({ userId, platform: "instagram" });

    const igId = igAccount?.platformUserId;

    if (!igId || igId === "pending") {
      console.warn("IG: No Instagram account connected. Connect Facebook in Settings.");
      return null;
    }

    // Every connected IG account stores the long-lived token of the exact
    // Facebook Page it's linked to (saved automatically when the user
    // connected Facebook in Settings) — so we always use its OWN token.
    if (igAccount?.accessToken && igAccount.accessToken !== "pending") {
      return { pageToken: igAccount.accessToken, igId };
    }

    console.warn("IG: Account connected but token missing. Reconnect Facebook in Settings.");
    return null;
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const creds = await this.getIGCredentials(options.userId, options.accountId);
    if (!creds) {
      return {
        success: false,
        error: "Instagram not configured. Connect an Instagram account in Settings.",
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

    // Build caption with collaborators mentioned
    let caption = options.content;
    if (options.collaborators && options.collaborators.length > 0) {
      const mentions = options.collaborators.map((u) => `@${u.replace(/^@/, "")}`).join(" ");
      caption = `${caption}\n\n${mentions}`;
    }

    try {
      // Step 1: Create media container
      console.log("=== Instagram Step 1: Create Media ===", { igId, mediaUrl });

      const createBody: Record<string, unknown> = {
        image_url: mediaUrl,
        caption,
        access_token: pageToken,
      };

      const createRes = await fetch(`${GRAPH_BASE}/${igId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createBody),
      });
      const createData = await createRes.json();

      if (createData.error || !createData.id) {
        const e = createData.error || {};
        if (e.code === 190) {
          return { success: false, error: "Instagram token expired. Re-connect Facebook in Settings." };
        }
        return {
          success: false,
          error: `Instagram Error (${e.code ?? createRes.status}): ${e.message ?? "Media creation failed"}`,
        };
      }

      console.log("IG container created:", createData.id);

      // Step 2: Publish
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