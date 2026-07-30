#!/usr/bin/env npx tsx
/**
 * Standalone scheduler script — polls MongoDB every 60 seconds and publishes
 * any post whose scheduledAt has passed.
 *
 * Usage:
 *   npx tsx scripts/scheduler.ts
 *
 * Recommended to run via pm2 for auto-restart:
 *   pm2 start "npx tsx scripts/scheduler.ts" --name scheduler
 *
 * Make sure MONGODB_URI and all platform env vars are set.
 *
 * NOTE: If you're using `npm run dev` or `npm run start` (Next.js server),
 * the in-process scheduler in instrumentation.ts handles this automatically.
 * This script is only needed if you run the scheduler as a separate process.
 */

import "dotenv/config";
import { connectDB } from "../src/lib/db";
import { Post } from "../src/models/Post";
import { publishScheduledPost } from "../src/lib/publishPost";

const POLL_INTERVAL_MS = 60_000; // 1 minute

async function tick() {
  try {
    await connectDB();

    const now = new Date();
    const duePosts = await Post.find({
      scheduledAt: { $lte: now },
      "platforms.status": "scheduled",
    }).limit(20);

    console.log(
      `[scheduler] tick @ ${now.toISOString()} — ${duePosts.length} due post(s)`
    );

    if (duePosts.length === 0) return;

    const ids = duePosts.map((p) => String(p._id));
    console.log(`[scheduler] found ${duePosts.length} due post(s):`, ids);

    for (const post of duePosts) {
      const postId = String(post._id);
      try {
        const results = await publishScheduledPost(postId, { fromScheduler: true });

        if (results.length === 0) continue;

        const succeeded = results.filter((r) => r.success);
        const failed = results.filter((r) => !r.success);

        if (failed.length === 0) {
          console.log(
            `[scheduler] ✅ post ${postId} published to ${succeeded.map((r) => r.platform).join(", ")}`
          );
        } else {
          console.error(
            `[scheduler] ❌ post ${postId} failed:`,
            failed.map((r) => `${r.platform}: ${r.error}`)
          );
        }
      } catch (err) {
        console.error(`[scheduler] ❌ post ${postId} threw:`, err);
      }
    }
  } catch (err) {
    console.error("[scheduler] tick error:", err);
  }
}

async function main() {
  console.log(`[scheduler] standalone scheduler started — polling every ${POLL_INTERVAL_MS / 1000}s`);
  await tick();
  setInterval(tick, POLL_INTERVAL_MS);
}

main();
