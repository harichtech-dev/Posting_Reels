import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Account } from "@/models/Account";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ accounts: [] });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ accounts: [] });
    }

    const accounts = await Account.find({ userId: user._id })
      .select("platform platformUsername platformUserId platformAvatar platformName parentPageId")
      .sort({ createdAt: 1 })
      .lean();

    const safeAccounts = accounts.map((acct) => ({
      id: String(acct._id),
      platform: acct.platform,
      platformUsername: acct.platformUsername,
      platformUserId: acct.platformUserId,
      platformAvatar: acct.platformAvatar,
      platformName: acct.platformName,
      parentPageId: acct.parentPageId,
      isConnected: true,
    }));

    return NextResponse.json({ accounts: safeAccounts });
  } catch (error) {
    console.error("Accounts error:", error);
    return NextResponse.json({ error: "Failed to fetch accounts" }, { status: 500 });
  }
}
