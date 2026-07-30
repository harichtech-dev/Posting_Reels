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

    const { accountId, platform } = await req.json();

    if (!accountId && !platform) {
      return NextResponse.json({ error: "accountId is required" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found - your account may have been deleted" }, { status: 404 });
    }

    const query = accountId
      ? { _id: accountId, userId: user._id }
      : { userId: user._id, platform };

    const deletedAccount = await Account.findOneAndDelete(query);
    if (!deletedAccount) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // If no accounts of this platform remain, drop it from the user's
    // connectedPlatforms list too.
    const remaining = await Account.countDocuments({ userId: user._id, platform: deletedAccount.platform });
    if (remaining === 0) {
      user.connectedPlatforms = user.connectedPlatforms.filter((p: string) => p !== deletedAccount.platform);
      await user.save();
    }

    return NextResponse.json({ success: true, message: "Disconnected successfully" });
  } catch (error) {
    console.error("Disconnect error:", error);
    return NextResponse.json({ error: "Failed to disconnect - please try again" }, { status: 500 });
  }
}
