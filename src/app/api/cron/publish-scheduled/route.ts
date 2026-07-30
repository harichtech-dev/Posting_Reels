import { connectDB } from "@/lib/db";
import { Post } from "@/models/Post";
import { NextResponse } from "next/server";
import { publishScheduledPost } from "@/lib/publishPost";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDB();

    const now = new Date();
    const duePosts = await Post.find({
      scheduledAt: { $lte: now },
      "platforms.status": "scheduled",
    }).limit(50);

    if (duePosts.length === 0) {
      return NextResponse.json({ message: "No scheduled posts due", processed: 0 });
    }

    console.log(`[cron] Found ${duePosts.length} due post(s)`);

    let published = 0;
    let failed = 0;

    for (const post of duePosts) {
      try {
        const results = await publishScheduledPost(String(post._id), { fromScheduler: true });
        if (results.some((r) => r.success)) published++;
        if (results.every((r) => !r.success)) failed++;
      } catch (err) {
        console.error(`[cron] Failed to publish scheduled post ${post._id}:`, err);
        failed++;
      }
    }

    return NextResponse.json({
      message: `Processed ${duePosts.length} posts`,
      processed: duePosts.length,
      published,
      failed,
    });
  } catch (error) {
    console.error("Cron publish error:", error);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}
