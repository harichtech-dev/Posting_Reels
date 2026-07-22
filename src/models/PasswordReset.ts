import mongoose, { Schema, Document } from "mongoose";

export interface IPasswordReset extends Document {
  email: string;
  otp: string;
  expiresAt: Date;
  verified: boolean;
}

const PasswordResetSchema = new Schema<IPasswordReset>({
  email: { type: String, required: true, lowercase: true, trim: true },
  otp: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  verified: { type: Boolean, default: false },
});

PasswordResetSchema.index({ email: 1, createdAt: 1 }, { expireAfterSeconds: 600 });

export const PasswordReset = mongoose.models.PasswordReset || mongoose.model<IPasswordReset>("PasswordReset", PasswordResetSchema);
