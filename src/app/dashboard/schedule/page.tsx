"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import {
  Globe, Twitter, Instagram, Facebook, Linkedin, Youtube,
  Search, ChevronLeft, ChevronRight, Trash2, CalendarClock,
  PenSquare, Clock,
} from "lucide-react";
import { formatDate, truncate } from "@/lib/utils";
import Link from "next/link";
import toast from "react-hot-toast";

const platformIcons: Record<string, typeof Twitter> = {
  twitter: Twitter, instagram: Instagram, facebook: Facebook, linkedin: Linkedin, youtube: Youtube,
};

interface ScheduledPost {
  _id: string;
  content: string;
  mediaUrls: string[];
  scheduledAt: string;
  platforms: { platform: string; status: string; accountId?: string }[];
  createdAt: string;
}

export default function SchedulePage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState("");
  const limit = 10;

  const fetchPosts = useCallback(() => {
    setLoading(true);
    fetch(`/api/posts/scheduled?page=${page}&limit=${limit}`)
      .then((r) => r.json())
      .then((data) => {
        setPosts(data.posts ?? []);
        setTotal(data.pagination?.total ?? 0);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/posts?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Scheduled post cancelled");
      setPosts((prev) => prev.filter((p) => p._id !== id));
      setTotal((prev) => prev - 1);
    } catch {
      toast.error("Failed to cancel post");
    } finally {
      setDeleting(null);
    }
  };

  const handleReschedule = async (id: string) => {
    if (!rescheduleValue) return;
    const newDate = new Date(rescheduleValue);
    if (newDate <= new Date()) {
      toast.error("Pick a future time");
      return;
    }

    setRescheduling(id);
    try {
      const res = await fetch(`/api/posts/${id}/schedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduledAt: newDate.toISOString() }),
      });
      if (!res.ok) throw new Error("Reschedule failed");
      toast.success(`Rescheduled for ${formatDate(newDate)}`);
      setRescheduleValue("");
      setRescheduling(null);
      fetchPosts();
    } catch {
      toast.error("Failed to reschedule");
      setRescheduling(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold flex items-center gap-2" style={{ color: "#1A1A1A" }}>
            <CalendarClock className="w-5 h-5" style={{ color: "#7F7F7F" }} />
            Scheduled Posts
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "#7F7F7F" }}>
            {total} upcoming post{total !== 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/dashboard/compose">
          <Button><PenSquare className="w-4 h-4" /> New post</Button>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent><Skeleton className="h-20" /></CardContent></Card>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent>
            <div className="text-center py-12">
              <CalendarClock className="w-10 h-10 mx-auto mb-3" style={{ color: "#7F7F7F" }} />
              <p className="text-sm mb-3" style={{ color: "#7F7F7F" }}>
                No scheduled posts yet
              </p>
              <Link href="/dashboard/compose">
                <Button size="sm"><PenSquare className="w-4 h-4" /> Compose a post</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {posts.map((post) => (
              <Card key={post._id} hover>
                <CardContent>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm" style={{ color: "#1A1A1A" }}>{truncate(post.content, 200)}</p>

                      {/* Scheduled time — shown prominently */}
                      <div className="flex items-center gap-1.5 mt-2">
                        <Clock className="w-3.5 h-3.5" style={{ color: "#0A66C2" }} />
                        <span className="text-xs font-semibold" style={{ color: "#0A66C2" }}>
                          {formatDate(new Date(post.scheduledAt))}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {post.platforms.map((p) => {
                          const Icon = platformIcons[p.platform] ?? Globe;
                          const isScheduled = p.status === "scheduled";
                          return (
                            <span
                              key={p.platform}
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded"
                              style={{
                                color: isScheduled ? "#0A66C2" : "#7F7F7F",
                                backgroundColor: isScheduled ? "#EFF6FF" : "#F5F5F5",
                                fontWeight: isScheduled ? 600 : 400,
                              }}
                            >
                              <Icon className="w-3 h-3" />
                              {p.platform}
                            </span>
                          );
                        })}
                        {post.mediaUrls.length > 0 && (
                          <span
                            className="text-[10px] px-2 py-0.5 rounded"
                            style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}
                          >
                            {post.mediaUrls.length} image{post.mediaUrls.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {/* Edit: opens compose with content pre-filled */}
                      <Link
                        href={`/dashboard/compose?edit=${post._id}`}
                        className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                        title="Edit in Compose"
                      >
                        <PenSquare className="w-3.5 h-3.5" style={{ color: "#7F7F7F" }} />
                      </Link>

                      {/* Reschedule */}
                      <div className="relative">
                        <button
                          onClick={() => {
                            setRescheduling(rescheduling === post._id ? null : post._id);
                            setRescheduleValue("");
                          }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                          title="Reschedule"
                        >
                          <CalendarClock className="w-3.5 h-3.5" style={{ color: "#7F7F7F" }} />
                        </button>

                        {rescheduling === post._id && (
                          <div
                            className="absolute top-full right-0 mt-1 p-3 rounded-xl border shadow-xl min-w-[240px] animate-fade-in z-20"
                            style={{ borderColor: "#E0E0E0", backgroundColor: "#FFFFFF" }}
                          >
                            <p className="text-xs mb-2" style={{ color: "#7F7F7F" }}>New date & time</p>
                            <input
                              type="datetime-local"
                              value={rescheduleValue}
                              onChange={(e) => setRescheduleValue(e.target.value)}
                              className="w-full rounded-lg border px-2 py-1.5 text-xs focus:outline-none focus:border-accent"
                              style={{ backgroundColor: "#F5F5F5", borderColor: "#E0E0E0", color: "#1A1A1A" }}
                              min={new Date().toISOString().slice(0, 16)}
                            />
                            <div className="flex gap-2 mt-2">
                              <Button
                                size="sm"
                                className="flex-1"
                                onClick={() => handleReschedule(post._id)}
                                disabled={!rescheduleValue || new Date(rescheduleValue) <= new Date()}
                                loading={rescheduling === post._id}
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => { setRescheduling(null); setRescheduleValue(""); }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Cancel / Delete */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(post._id)}
                        loading={deleting === post._id}
                        disabled={deleting === post._id}
                        title="Cancel scheduled post"
                      >
                        <Trash2 className="w-3.5 h-3.5" style={{ color: "#1A1A1A" }} />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm" style={{ color: "#7F7F7F" }}>Page {page} of {totalPages}</span>
              <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
