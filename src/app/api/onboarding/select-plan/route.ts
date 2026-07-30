import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

const PLAN_LIMITS: Record<string, number> = {
  starter: 1,
  personal: 5,
  agency: 25,
};

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { tier } = await req.json();

    if (!tier || !PLAN_LIMITS[tier]) {
      return NextResponse.json(
        { error: "Invalid plan tier. Choose starter, personal, or agency." },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const now = new Date();
    const trialEnds = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    user.plan = {
      tier,
      accountLimit: PLAN_LIMITS[tier],
      status: "trialing",
      trialEndsAt: trialEnds,
      selectedAt: now,
    };
    await user.save();

    return NextResponse.json({
      success: true,
      plan: user.plan,
    });
  } catch (error) {
    console.error("Select plan error:", error);
    return NextResponse.json({ error: "Failed to select plan" }, { status: 500 });
  }
}
