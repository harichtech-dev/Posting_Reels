import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPlatformPost {
  platform: string;
  status: "pending" | "published" | "failed" | "scheduled";
  externalId?: string;
  error?: string;
  publishedAt?: Date;
}

export interface IPost extends Document {
  userId: mongoose.Types.ObjectId;
  content: string;
  mediaUrls: string[];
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
    status: {
      type: String,
      required: true,
      enum: ["pending", "published", "failed", "scheduled"],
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
    platforms: { type: [PlatformPostSchema], default: [] },
    scheduledAt: { type: Date },
  },
  { timestamps: true }
);

PostSchema.index({ userId: 1, createdAt: -1 });

export const Post: Model<IPost> =
  mongoose.models.Post ?? mongoose.model<IPost>("Post", PostSchema);
