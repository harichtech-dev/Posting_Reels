import { Account, IAccount } from "@/models/Account";

export interface PublishOptions {
  userId: string;
  content: string;
  mediaUrls: string[];
  accountId?: string;
  collaborators?: string[];
}

export interface PublishResult {
  success: boolean;
  externalId?: string;
  error?: string;
}

export interface DeleteResult {
  success: boolean;
  error?: string;
}

export abstract class BasePlatform {
  abstract readonly platform: string;
  abstract readonly label: string;

  async getAccessToken(userId: string): Promise<{ token: string; isDemo: boolean } | null> {
    const account = await Account.findOne({ userId, platform: this.platform });
    if (!account?.accessToken) return null;

    // User kabhi-kabhi "Bearer " word bhi token ke saath paste kar deta hai
    // Settings me. Yaha se hata dete hai taaki "Bearer Bearer xxx" wali galti
    // kabhi na ho — code khud niche Authorization header me "Bearer " add karta hai.
    const rawToken = account.accessToken.trim();
    const cleanToken = rawToken.replace(/^bearer\s+/i, "").trim();

    return {
      token: cleanToken,
      isDemo: cleanToken.startsWith("demo_"),
    };
  }

  async getAccountRecord(userId: string): Promise<IAccount | null> {
    return Account.findOne({ userId, platform: this.platform });
  }

  abstract publish(options: PublishOptions): Promise<PublishResult>;

  async deletePost(externalId: string, userId?: string): Promise<DeleteResult> {
    return { success: false, error: `${this.label} does not support delete` };
  }
}