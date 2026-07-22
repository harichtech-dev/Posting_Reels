import { connectDB } from "@/lib/db";
import { Post } from "@/models/Post";
import { User } from "@/models/User";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({
        totalPosts: 0, weekPosts: 0, scheduledPosts: 0,
        connectedPlatforms: 0, platforms: [], recentPosts: [],
      });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({
        totalPosts: 0, weekPosts: 0, scheduledPosts: 0,
        connectedPlatforms: 0, platforms: [], recentPosts: [],
      });
    }

    const totalPosts = await Post.countDocuments({ userId: user._id });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const weekPosts = await Post.countDocuments({
      userId: user._id,
      createdAt: { $gte: sevenDaysAgo },
    });

    const scheduledPosts = await Post.countDocuments({
      userId: user._id,
      "platforms.status": "scheduled",
    });

    const recentPosts = await Post.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    return NextResponse.json({
      totalPosts,
      weekPosts,
      scheduledPosts,
      connectedPlatforms: user.connectedPlatforms?.length ?? 0,
      platforms: user.connectedPlatforms ?? [],
      recentPosts,
    });
  } catch (error) {
    console.error("Stats error:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
