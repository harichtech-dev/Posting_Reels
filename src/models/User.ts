import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUserPlan {
  tier: "starter" | "personal" | "agency" | null;
  accountLimit: number;
  status: "trialing" | "active" | "expired" | "cancelled";
  trialEndsAt?: Date;
  selectedAt?: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  image?: string;
  emailVerified?: Date;
  connectedPlatforms: string[];
  plan: IUserPlan;
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserPlanSchema = new Schema<IUserPlan>(
  {
    tier: {
      type: String,
      enum: ["starter", "personal", "agency", null],
      default: null,
    },
    accountLimit: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["trialing", "active", "expired", "cancelled"],
      default: "trialing",
    },
    trialEndsAt: { type: Date },
    selectedAt: { type: Date },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    image: { type: String },
    emailVerified: { type: Date },
    connectedPlatforms: {
      type: [String],
      enum: ["instagram", "facebook", "twitter", "youtube", "linkedin"],
      default: [],
    },
    plan: { type: UserPlanSchema, default: () => ({}) },
    onboardingCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", UserSchema);
