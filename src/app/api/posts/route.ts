import { connectDB } from "@/lib/db";
import { Post } from "@/models/Post";
import { User } from "@/models/User";
import { Account } from "@/models/Account";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPlatform } from "@/lib/platforms";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { content, mediaUrls, accountIds, platforms, collaborators, scheduledAt } = await req.json();

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    // Resolve which specific connected accounts to publish to.
    let targetAccounts: { _id: unknown; platform: string; platformUsername?: string }[] = [];

    if (accountIds && accountIds.length > 0) {
      targetAccounts = await Account.find({ _id: { $in: accountIds }, userId: user._id })
        .select("platform platformUsername")
        .lean();
    } else if (platforms && platforms.length > 0) {
      for (const p of platforms) {
        const acct = await Account.findOne({ userId: user._id, platform: p })
          .select("platform platformUsername")
          .lean();
        if (acct) targetAccounts.push(acct);
      }
    }

    if (targetAccounts.length === 0) {
      return NextResponse.json(
        { error: "At least one connected account is required" },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "";
    const absoluteMediaUrls: string[] = (mediaUrls ?? []).map((u: string) =>
      /^https?:\/\//i.test(u) ? u : `${baseUrl}${u.startsWith("/") ? "" : "/"}${u}`
    );

    for (const url of absoluteMediaUrls) {
      if (!/^https?:\/\//i.test(url)) {
        return NextResponse.json(
          { error: `Invalid media URL: ${url}. Must be publicly accessible.` },
          { status: 400 }
        );
      }
    }

    // Determine if this is a scheduled or immediate publish
    const isScheduled = scheduledAt && new Date(scheduledAt) > new Date();

    if (isScheduled) {
      // Scheduled: store the post but don't publish yet
      const post = await Post.create({
        userId: user._id,
        content: content.trim(),
        mediaUrls: mediaUrls ?? [],
        collaborators: collaborators ?? [],
        scheduledAt: new Date(scheduledAt),
        platforms: targetAccounts.map((a) => ({
          platform: a.platform,
          accountId: a._id,
          accountLabel: a.platformUsername,
          status: "scheduled" as const,
        })),
      });

      return NextResponse.json(
        {
          id: post._id,
          message: `Scheduled for ${new Date(scheduledAt).toLocaleString()}`,
          post,
        },
        { status: 201 }
      );
    }

    // Immediate publish: existing behavior
    console.log("=== Publish Request ===");
    console.log("User:", session.user.email);
    console.log("Target accounts:", targetAccounts.map((a) => `${a.platform}:${a.platformUsername}`));

    const post = await Post.create({
      userId: user._id,
      content: content.trim(),
      mediaUrls: mediaUrls ?? [],
      collaborators: collaborators ?? [],
      platforms: targetAccounts.map((a) => ({
        platform: a.platform,
        accountId: a._id,
        accountLabel: a.platformUsername,
        status: "pending" as const,
      })),
    });

    const platformResults: {
      accountId: string;
      platform: string;
      accountLabel?: string;
      success: boolean;
      externalId?: string;
      error?: string;
    }[] = [];

    for (const account of targetAccounts) {
      const accountIdStr = String(account._id);
      const platform = getPlatform(account.platform);
      if (!platform) {
        platformResults.push({
          accountId: accountIdStr,
          platform: account.platform,
          accountLabel: account.platformUsername,
          success: false,
          error: `No service for ${account.platform}`,
        });
        continue;
      }

      try {
        const result = await platform.publish({
          userId: user._id.toString(),
          content: content.trim(),
          mediaUrls: absoluteMediaUrls,
          accountId: accountIdStr,
          collaborators: collaborators ?? [],
        });
        platformResults.push({
          accountId: accountIdStr,
          platform: account.platform,
          accountLabel: account.platformUsername,
          ...result,
        });
      } catch (err) {
        platformResults.push({
          accountId: accountIdStr,
          platform: account.platform,
          accountLabel: account.platformUsername,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    for (const result of platformResults) {
      const entry = post.platforms.find((p) => String(p.accountId) === result.accountId);
      if (entry) {
        entry.status = result.success ? "published" : "failed";
        entry.externalId = result.externalId;
        entry.error = result.error;
        if (result.success) entry.publishedAt = new Date();
      }
    }

    await post.save();

    const allSuccess = platformResults.every((r) => r.success);
    const succeededLabels = platformResults.filter((r) => r.success).map((r) => r.accountLabel || r.platform);

    return NextResponse.json(
      {
        id: post._id,
        message: allSuccess
          ? `Published to ${succeededLabels.join(", ")}`
          : "Some accounts failed",
        post,
        platformResults,
      },
      { status: allSuccess ? 201 : 207 }
    );
  } catch (error) {
    console.error("Publish error:", error);
    return NextResponse.json({ error: "Failed to publish" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const post = await Post.findOne({ _id: id, userId: user._id });
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const deleteResults: { platform: string; success: boolean; error?: string }[] = [];

    for (const p of post.platforms) {
      if (p.externalId && p.status === "published") {
        const platform = getPlatform(p.platform);
        if (platform) {
          try {
            const result = await platform.deletePost(p.externalId, String(user._id));
            deleteResults.push({ platform: p.platform, ...result });
          } catch (err) {
            deleteResults.push({
              platform: p.platform,
              success: false,
              error: err instanceof Error ? err.message : "Delete failed",
            });
          }
        }
      }
    }

    await Post.deleteOne({ _id: id });
    return NextResponse.json({ message: "Post deleted", platformResults: deleteResults });
  } catch (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ posts: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
    }

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") ?? "1");
    const limit = parseInt(searchParams.get("limit") ?? "20");

    await connectDB();

    const user = await User.findOne({ email: session.user.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({ posts: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
    }

    const skip = (page - 1) * limit;
    const [posts, total] = await Promise.all([
      Post.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments({ userId: user._id }),
    ]);

    return NextResponse.json({
      posts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Fetch posts error:", error);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}
