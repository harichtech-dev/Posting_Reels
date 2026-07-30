import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPlatformPost {
  platform: string;
  accountId?: mongoose.Types.ObjectId;
  accountLabel?: string;
  status: "pending" | "published" | "failed" | "scheduled" | "publishing";
  externalId?: string;
  error?: string;
  publishedAt?: Date;
}

export interface IPost extends Document {
  userId: mongoose.Types.ObjectId;
  content: string;
  mediaUrls: string[];
  collaborators: string[];
  platforms: IPlatformPost[];
  scheduledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformPostSchema = new Schema<IPlatformPost>(
  {
    platform: {
      type: String,
      required: true,
      enum: ["instagram", "facebook", "twitter", "youtube", "linkedin"],
    },
    accountId: { type: Schema.Types.ObjectId, ref: "Account" },
    accountLabel: { type: String },
    status: {
      type: String,
      required: true,
      enum: ["pending", "published", "failed", "scheduled", "publishing"],
    },
    externalId: { type: String },
    error: { type: String },
    publishedAt: { type: Date },
  },
  { _id: false }
);

const PostSchema = new Schema<IPost>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    content: { type: String, required: true },
    mediaUrls: { type: [String], default: [] },
    collaborators: { type: [String], default: [] },
    platforms: { type: [PlatformPostSchema], default: [] },
    scheduledAt: { type: Date },
  },
  { timestamps: true }
);

PostSchema.index({ userId: 1, createdAt: -1 });
PostSchema.index({ scheduledAt: 1, "platforms.status": 1 });

export const Post: Model<IPost> =
  mongoose.models.Post ?? mongoose.model<IPost>("Post", PostSchema);
