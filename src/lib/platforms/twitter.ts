import { BasePlatform, PublishOptions, PublishResult } from "./base";

export class TwitterPlatform extends BasePlatform {
  readonly platform = "twitter";
  readonly label = "Twitter / X";

  async publish(options: PublishOptions): Promise<PublishResult> {
    const auth = await this.getAccessToken(options.userId);
    if (!auth) {
      return { success: false, error: "Twitter not connected. Add token in Settings." };
    }
    if (auth.isDemo) {
      return { success: true, externalId: `demo_${Date.now()}` };
    }

    try {
      const res = await fetch("https://api.twitter.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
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
