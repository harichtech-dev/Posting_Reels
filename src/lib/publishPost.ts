import { connectDB } from "./db";
import { Post, IPost } from "@/models/Post";
import { Account } from "@/models/Account";
import { getPlatform } from "./platforms";

export interface PlatformPublishResult {
  accountId: string;
  platform: string;
  accountLabel?: string;
  success: boolean;
  externalId?: string;
  error?: string;
}

/**
 * Atomically claim a scheduled post for publishing by flipping all
 * "scheduled" platform entries to "publishing". Returns the post if
 * claimed successfully, or null if another tick already grabbed it.
 */
async function claimPostForPublishing(postId: string): Promise<IPost | null> {
  const post = await Post.findOneAndUpdate(
    {
      _id: postId,
      "platforms.status": "scheduled",
    },
    {
      $set: {
        "platforms.$[elem].status": "publishing",
      },
    },
    {
      arrayFilters: [{ "elem.status": "scheduled" }],
      new: true,
    }
  );
  return post;
}

/**
 * Publish a single post to all its target accounts.
 * Used by both the immediate-publish API and the scheduled cron job.
 *
 * When called from the scheduler, this atomically claims the post first
 * (flips "scheduled" → "publishing") to prevent double-publishing.
 * When called from the API (immediate publish), entries start as "pending"
 * so the claim step is skipped.
 */
export async function publishScheduledPost(
  postId: string,
  options?: { fromScheduler?: boolean }
): Promise<PlatformPublishResult[]> {
  await connectDB();

  let post: IPost | null;

  if (options?.fromScheduler) {
    // Atomic claim: only one tick can grab this post
    post = await claimPostForPublishing(postId);
    if (!post) {
      console.log(`[scheduler] Post ${postId} already claimed or no scheduled entries — skipping`);
      return [];
    }
    console.log(`[scheduler] Claimed post ${postId} for publishing`);
  } else {
    post = await Post.findById(postId);
  }

  if (!post) throw new Error("Post not found");

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const absoluteMediaUrls: string[] = (post.mediaUrls ?? []).map((u: string) =>
    /^https?:\/\//i.test(u) ? u : `${baseUrl}${u.startsWith("/") ? "" : "/"}${u}`
  );

  const results: PlatformPublishResult[] = [];

  for (const platformEntry of post.platforms) {
    // When from scheduler, we look for "publishing" (already claimed).
    // When from API (immediate), we look for "pending".
    const targetStatus = options?.fromScheduler ? "publishing" : "pending";
    if (platformEntry.status !== targetStatus) continue;

    const accountIdStr = String(platformEntry.accountId);
    const platform = getPlatform(platformEntry.platform);

    if (!platform) {
      console.error(`[scheduler] ❌ No platform service for "${platformEntry.platform}" on post ${postId}`);
      results.push({
        accountId: accountIdStr,
        platform: platformEntry.platform,
        accountLabel: platformEntry.accountLabel,
        success: false,
        error: `No service for ${platformEntry.platform}`,
      });
      continue;
    }

    // Check token expiry before attempting publish
    if (options?.fromScheduler) {
      try {
        const account = await Account.findById(accountIdStr).lean();
        if (account?.expiresAt && new Date(account.expiresAt) < new Date()) {
          console.error(
            `[scheduler] ❌ ${platformEntry.platform} token EXPIRED for account ${accountIdStr} (${account.platformUsername || "unknown"})`,
            `— expiresAt: ${account.expiresAt.toISOString()}, now: ${new Date().toISOString()}`
          );
          results.push({
            accountId: accountIdStr,
            platform: platformEntry.platform,
            accountLabel: platformEntry.accountLabel,
            success: false,
            error: `Token expired at ${account.expiresAt.toISOString()}. Reconnect in Settings.`,
          });
          continue;
        }
      } catch {
        // Don't block publishing if we can't check expiry — let the API call fail with its own error
      }
    }

    console.log(
      `[scheduler] publishing post ${postId} to ${platformEntry.platform} (${platformEntry.accountLabel || accountIdStr})`
    );

    try {
      const result = await platform.publish({
        userId: String(post.userId),
        content: post.content,
        mediaUrls: absoluteMediaUrls,
        accountId: accountIdStr,
        collaborators: post.collaborators ?? [],
      });

      if (result.success) {
        console.log(`[scheduler] ✅ published ${postId} → ${platformEntry.platform}`);
      } else {
        console.error(
          `[scheduler] ❌ failed ${postId} → ${platformEntry.platform}:`,
          result.error
        );
      }

      results.push({
        accountId: accountIdStr,
        platform: platformEntry.platform,
        accountLabel: platformEntry.accountLabel,
        ...result,
      });
    } catch (err) {
      console.error(
        `[scheduler] ❌ failed ${postId} → ${platformEntry.platform}:`,
        err  // full error object, not just message
      );
      results.push({
        accountId: accountIdStr,
        platform: platformEntry.platform,
        accountLabel: platformEntry.accountLabel,
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  // Update post platform statuses
  for (const result of results) {
    const entry = post.platforms.find((p) => String(p.accountId) === result.accountId);
    if (entry) {
      entry.status = result.success ? "published" : "failed";
      entry.externalId = result.externalId;
      entry.error = result.error;
      if (result.success) entry.publishedAt = new Date();
    }
  }

  await post.save();
  return results;
}
