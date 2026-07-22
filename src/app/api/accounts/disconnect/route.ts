import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized - please log in again" }, { status: 401 });
    }

    const { platform } = await req.json();

    if (!platform) {
      return NextResponse.json({ error: "platform is required" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found - your account may have been deleted" }, { status: 404 });
    }

    const deletedAccount = await Account.findOneAndDelete({ userId: user._id, platform });
    if (!deletedAccount) {
      return NextResponse.json({ error: "Platform not connected" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Disconnected successfully" });
  } catch (error) {
    console.error("Disconnect error:", error);
    return NextResponse.json({ error: "Failed to disconnect - please try again" }, { status: 500 });
  }
}
