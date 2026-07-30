import { BasePlatform, PublishOptions, PublishResult } from "./base";
import { Account } from "@/models/Account";

export class TwitterPlatform extends BasePlatform {
  readonly platform = "twitter";
  readonly label = "Twitter / X";

  /**
   * Twitter access tokens expire after ~2 hours.
   * If expired, use the refresh_token to get a new access_token.
   */
  private async getFreshAccessToken(userId: string): Promise<string | null> {
    const account = await Account.findOne({ userId, platform: "twitter" });
    if (!account) return null;

    const token = account.accessToken?.trim().replace(/^bearer\s+/i, "").trim();
    if (!token) return null;

    // If no expiry info or token doesn't look expired, use as-is
    if (!account.expiresAt) return token;

    // Give 5 min buffer before actual expiry
    const bufferMs = 5 * 60 * 1000;
    if (new Date(account.expiresAt).getTime() > Date.now() + bufferMs) {
      return token;
    }

    // Token is expired or about to expire — try refresh
    if (!account.refreshToken) {
      console.warn("Twitter: token expired but no refresh_token available. Reconnect in Settings.");
      return token; // Return expired token, let API call fail so user sees the error
    }

    const clientId = process.env.TWITTER_CLIENT_ID;
    const clientSecret = process.env.TWITTER_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      console.error("Twitter: TWITTER_CLIENT_ID / TWITTER_CLIENT_SECRET not set in env");
      return token;
    }

    try {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const res = await fetch("https://api.twitter.com/2/oauth2/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${basicAuth}`,
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: account.refreshToken,
          client_id: clientId,
        }),
      });
      const data = await res.json();

      if (data.access_token) {
        // Save the new tokens
        account.accessToken = data.access_token;
        if (data.refresh_token) {
          account.refreshToken = data.refresh_token;
        }
        if (data.expires_in) {
          account.expiresAt = new Date(Date.now() + data.expires_in * 1000);
        }
        await account.save();
        console.log("Twitter: token refreshed successfully");
        return data.access_token;
      }

      console.error("Twitter: refresh_token exchange failed:", data);
      return token;
    } catch (err) {
      console.error("Twitter: token refresh error:", err);
      return token;
    }
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const accessToken = await this.getFreshAccessToken(options.userId);
    if (!accessToken) {
      return { success: false, error: "Twitter not connected. Connect in Settings." };
    }
    if (accessToken.startsWith("demo_")) {
      return { success: true, externalId: `demo_${Date.now()}` };
    }

    try {
      const res = await fetch("https://api.twitter.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: options.content }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.detail ?? data?.title ?? "Twitter API error" };
      return { success: true, externalId: data?.data?.id };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Twitter publish failed" };
    }
  }
}
