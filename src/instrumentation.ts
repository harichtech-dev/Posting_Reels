let schedulerStarted = false;
let schedulerInterval: ReturnType<typeof setInterval> | null = null;

const POLL_INTERVAL_MS = 30_000; // 30 seconds

async function tick() {
  try {
    // Dynamic import to avoid issues with module resolution at load time
    const { connectDB } = await import("@/lib/db");
    const { Post } = await import("@/models/Post");
    const { publishScheduledPost } = await import("@/lib/publishPost");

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

        if (results.length === 0) {
          // Already claimed by another tick or no schedulable entries
          continue;
        }

        const succeeded = results.filter((r) => r.success);
        const failed = results.filter((r) => !r.success);

        if (failed.length === 0) {
          console.log(
            `[scheduler] ✅ post ${postId} published to ${succeeded.map((r) => r.platform).join(", ")}`
          );
        } else if (succeeded.length > 0) {
          console.log(
            `[scheduler] ⚠️ post ${postId} partial: ${succeeded.map((r) => r.platform).join(", ")} ok, ${failed.map((r) => r.platform).join(", ")} failed`
          );
        } else {
          console.error(
            `[scheduler] ❌ post ${postId} all platforms failed:`,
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

async function processBacklog() {
  try {
    const { connectDB } = await import("@/lib/db");
    const { Post } = await import("@/models/Post");
    const { publishScheduledPost } = await import("@/lib/publishPost");

    await connectDB();

    const now = new Date();
    const missedPosts = await Post.find({
      scheduledAt: { $lte: now },
      "platforms.status": "scheduled",
    }).limit(50);

    if (missedPosts.length === 0) {
      console.log("[scheduler] no backlog of missed posts");
      return;
    }

    console.log(
      `[scheduler] ⚠️ found ${missedPosts.length} missed post(s) with scheduledAt in the past — processing now`
    );

    for (const post of missedPosts) {
      const postId = String(post._id);
      const scheduledTime = post.scheduledAt?.toISOString() ?? "unknown";
      const ago = post.scheduledAt
        ? `${Math.round((now.getTime() - new Date(post.scheduledAt).getTime()) / 60000)} minutes ago`
        : "unknown";

      console.log(
        `[scheduler] backfill: post ${postId} was scheduled for ${scheduledTime} (${ago})`
      );

      try {
        const results = await publishScheduledPost(postId, { fromScheduler: true });

        if (results.length === 0) continue;

        const succeeded = results.filter((r) => r.success);
        const failed = results.filter((r) => !r.success);

        if (failed.length === 0) {
          console.log(
            `[scheduler] ✅ backfill: post ${postId} published to ${succeeded.map((r) => r.platform).join(", ")}`
          );
        } else {
          console.error(
            `[scheduler] ❌ backfill: post ${postId} failed:`,
            failed.map((r) => `${r.platform}: ${r.error}`)
          );
        }
      } catch (err) {
        console.error(`[scheduler] ❌ backfill: post ${postId} threw:`, err);
      }
    }
  } catch (err) {
    console.error("[scheduler] backlog processing error:", err);
  }
}

export function register() {
  // Only run in Node.js runtime (not Edge, not browser)
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Guard against double-invocation during hot reload in dev
  if (schedulerStarted) return;
  schedulerStarted = true;

  console.log(`[scheduler] started, polling every ${POLL_INTERVAL_MS / 1000}s`);

  // Process any missed posts from before this server instance started
  processBacklog();

  // Start the polling loop
  schedulerInterval = setInterval(tick, POLL_INTERVAL_MS);

  // Graceful shutdown
  const shutdown = () => {
    if (schedulerInterval) {
      clearInterval(schedulerInterval);
      schedulerInterval = null;
      console.log("[scheduler] stopped");
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
