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
  },
  { timestamps: true }
);

AccountSchema.index({ userId: 1, platform: 1 }, { unique: true });

export const Account: Model<IAccount> =
  mongoose.models.Account ?? mongoose.model<IAccount>("Account", AccountSchema);