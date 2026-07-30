import { connectDB } from "@/lib/db";
import { Post } from "@/models/Post";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { scheduledAt } = await req.json();

    if (!scheduledAt) {
      return NextResponse.json({ error: "scheduledAt is required" }, { status: 400 });
    }

    const newDate = new Date(scheduledAt);
    if (newDate <= new Date()) {
      return NextResponse.json({ error: "Scheduled time must be in the future" }, { status: 400 });
    }

    await connectDB();

    const post = await Post.findByIdAndUpdate(
      params.id,
      {
        scheduledAt: newDate,
        // Reset all platform statuses to scheduled if they were scheduled
        $set: {
          "platforms.$[elem].status": "scheduled",
        },
      },
      {
        arrayFilters: [{ "elem.status": "scheduled" }],
        new: true,
      }
    );

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Post rescheduled", post });
  } catch (error) {
    console.error("Reschedule error:", error);
    return NextResponse.json({ error: "Failed to reschedule" }, { status: 500 });
  }
}
