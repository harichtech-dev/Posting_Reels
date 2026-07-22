import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { PasswordReset } from "@/models/PasswordReset";

export async function POST(req: Request) {
  try {
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 });
    }

    await connectDB();

    const record = await PasswordReset.findOne({
      email: email.toLowerCase().trim(),
      otp: otp.trim(),
      verified: false,
    });

    if (!record) {
      return NextResponse.json({ error: "Invalid OTP" }, { status: 400 });
    }

    if (record.expiresAt < new Date()) {
      await PasswordReset.deleteOne({ _id: record._id });
      return NextResponse.json({ error: "OTP expired. Please request a new one." }, { status: 400 });
    }

    record.verified = true;
    await record.save();

    return NextResponse.json({ message: "OTP verified successfully" });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json({ error: "Failed to verify OTP" }, { status: 500 });
  }
}
