import { BasePlatform, PublishOptions, PublishResult } from "./base";

export class YouTubePlatform extends BasePlatform {
  readonly platform = "youtube";
  readonly label = "YouTube";

  /**
   * Google ka access_token sirf 1 ghante chalta hai, lekin refresh_token
   * (jab tak revoke na ho) hamesha chalta hai. Isliye har publish se pehle
   * naya access_token generate kar lete hain refresh_token se — manual
   * dobara token dalne ki zarurat nahi padti.
   */
  private async getFreshAccessToken(userId: string): Promise<string | null> {
    const account = await this.getAccountRecord(userId);
    if (!account) return null;

    // Preferred: auto-refresh via Client ID + Client Secret + Refresh Token
    if (account.appId && account.appSecret && account.refreshToken) {
      try {
        const res = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: account.appId,
            client_secret: account.appSecret,
            refresh_token: account.refreshToken,
            grant_type: "refresh_token",
          }),
        });
        const data = await res.json();
        if (data.access_token) return data.access_token;
        console.error("YouTube: refresh_token exchange failed:", data);
      } catch (err) {
        console.error("YouTube: refresh_token exchange error:", err);
      }
    }

    // Fallback: manually pasted access token (will expire in ~1hr)
    if (account.accessToken && account.accessToken !== "pending") {
      return account.accessToken;
    }

    return null;
  }

  async publish(options: PublishOptions): Promise<PublishResult> {
    const account = await this.getAccountRecord(options.userId);
    if (!account) {
      return { success: false, error: "YouTube not connected. Add credentials in Settings." };
    }
    if (account.accessToken?.startsWith("demo_")) {
      return { success: true, externalId: `demo_${Date.now()}` };
    }

    const accessToken = await this.getFreshAccessToken(options.userId);
    if (!accessToken) {
      return {
        success: false,
        error: "YouTube token invalid/expired. Settings mein Client ID, Client Secret & Refresh Token add karo.",
      };
    }

    try {
      const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: { title: options.content.substring(0, 100), description: options.content },
          status: { privacyStatus: "public" },
        }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error?.message ?? "YouTube API error" };
      return { success: true, externalId: data.id };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "YouTube publish failed" };
    }
  }
}