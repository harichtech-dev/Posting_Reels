import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAccount extends Document {
  userId: mongoose.Types.ObjectId;
  platform: string;
  appId?: string;
  appSecret?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  platformUserId: string;
  platformUsername?: string;
  platformName?: string;
  platformAvatar?: string;
  // For an Instagram account, this stores the Facebook Page ID it rides on
  // (so we always know which Page token to reuse for posting).
  parentPageId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema = new Schema<IAccount>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["instagram", "facebook", "twitter", "youtube", "linkedin"],
    },
    appId: { type: String },
    appSecret: { type: String },
    accessToken: { type: String, default: "pending" },
    refreshToken: { type: String },
    expiresAt: { type: Date },
    platformUserId: { type: String, default: "pending" },
    platformUsername: { type: String },
    platformName: { type: String },
    platformAvatar: { type: String },
    parentPageId: { type: String },
  },
  { timestamps: true }
);

// IMPORTANT: unique key includes platformUserId so a single user can connect
// MULTIPLE Facebook Pages / Instagram Business accounts at the same time.
// Previously this was just {userId, platform}, which meant connecting a
// second Page silently overwrote the first one.
AccountSchema.index({ userId: 1, platform: 1, platformUserId: 1 }, { unique: true });

export const Account: Model<IAccount> =
  mongoose.models.Account ?? mongoose.model<IAccount>("Account", AccountSchema);