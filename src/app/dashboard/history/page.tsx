"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import { Globe, Twitter, Instagram, Facebook, Linkedin, Youtube, Search, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { formatDate, truncate } from "@/lib/utils";
import Link from "next/link";
import { PenSquare } from "lucide-react";
import toast from "react-hot-toast";

const platformIcons: Record<string, typeof Twitter> = {
  twitter: Twitter, instagram: Instagram, facebook: Facebook, linkedin: Linkedin, youtube: Youtube,
};

interface Post {
  _id: string;
  content: string;
  mediaUrls: string[];
  platforms: { platform: string; status: string; publishedAt?: string }[];
  createdAt: string;
}

export default function HistoryPage() {
  const { data: session } = useSession();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const limit = 10;

  const fetchPosts = () => {
    setLoading(true);
    fetch(`/api/posts?page=${page}&limit=${limit}`)
      .then((r) => r.json())
      .then((data) => {
        setPosts(data.posts ?? []);
        setTotal(data.pagination?.total ?? 0);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPosts(); }, [page]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/posts?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Post deleted");
      setPosts((prev) => prev.filter((p) => p._id !== id));
      setTotal((prev) => prev - 1);
    } catch {
      toast.error("Failed to delete post");
    } finally {
      setDeleting(null);
    }
  };

  const filtered = search
    ? posts.filter((p) => p.content.toLowerCase().includes(search.toLowerCase()))
    : posts;

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-end">
        <Link href="/dashboard/compose">
          <Button><PenSquare className="w-4 h-4" /> New post</Button>
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#7F7F7F" }} />
        <input
          type="text"
          placeholder="Search posts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 text-sm border rounded-lg focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
          style={{
            backgroundColor: "#F5F5F5",
            borderColor: "#E0E0E0",
            color: "#1A1A1A",
          }}
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent><Skeleton className="h-20" /></CardContent></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            <div className="text-center py-12">
              <Globe className="w-10 h-10 mx-auto mb-3" style={{ color: "#7F7F7F" }} />
              <p className="text-sm" style={{ color: "#7F7F7F" }}>
                {search ? "No posts match your search" : "No posts yet"}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {filtered.map((post) => (
              <Card key={post._id} hover>
                <CardContent>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm" style={{ color: "#1A1A1A" }}>{truncate(post.content, 200)}</p>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {post.platforms.map((p) => {
                          const Icon = platformIcons[p.platform] ?? Globe;
                          const isPublished = p.status === "published";
                          const isFailed = p.status === "failed";
                          return (
                            <span
                              key={p.platform}
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded"
                              style={{
                                color: isFailed ? "#7F7F7F" : "#1A1A1A",
                                backgroundColor: "#F5F5F5",
                                textDecoration: isFailed ? "line-through" : "none",
                                fontWeight: isPublished ? 600 : 400,
                              }}
                            >
                              <Icon className="w-3 h-3" />
                              {p.platform} · {p.status}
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
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs whitespace-nowrap" style={{ color: "#7F7F7F" }}>
                        {formatDate(new Date(post.createdAt))}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(post._id)}
                        loading={deleting === post._id}
                        disabled={deleting === post._id}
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
