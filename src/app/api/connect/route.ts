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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { platform, accessToken } = await req.json();

    if (!platform) {
      return NextResponse.json({ error: "platform required" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const validPlatforms = ["twitter", "instagram", "facebook", "linkedin", "youtube"];
    if (!validPlatforms.includes(platform)) {
      return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
    }

    const finalToken = accessToken?.trim()
      ? accessToken.trim()
      : `demo_${platform}_${Date.now()}`;

    await Account.findOneAndUpdate(
      { userId: user._id, platform },
      {
        userId: user._id,
        platform,
        accessToken: finalToken,
        platformUserId: finalToken.startsWith("demo_") ? `demo_${platform}_${user._id}` : `manual_${platform}_${user._id}`,
        platformUsername: `${user.name}_${platform}`,
      },
      { upsert: true, new: true }
    );

    if (!user.connectedPlatforms.includes(platform)) {
      user.connectedPlatforms.push(platform);
      await user.save();
    }

    return NextResponse.json({
      message: `Connected to ${platform}`,
      connectedPlatforms: user.connectedPlatforms,
    });
  } catch (error) {
    console.error("Connect error:", error);
    return NextResponse.json({ error: "Failed to connect" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { platform } = await req.json();

    if (!platform) {
      return NextResponse.json({ error: "platform required" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await Account.deleteOne({ userId: user._id, platform });
    user.connectedPlatforms = user.connectedPlatforms.filter((p) => p !== platform);
    await user.save();

    return NextResponse.json({
      message: `Disconnected from ${platform}`,
      connectedPlatforms: user.connectedPlatforms,
    });
  } catch (error) {
    console.error("Disconnect error:", error);
    return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 });
  }
}
