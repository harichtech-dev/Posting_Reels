"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { PenSquare, Globe, Clock, BarChart3, Twitter, Instagram, Facebook, Linkedin, Youtube, Calendar, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/utils";

interface DashboardStats {
  totalPosts: number;
  weekPosts: number;
  scheduledPosts: number;
  connectedPlatforms: number;
  platforms: string[];
  recentPosts: {
    _id: string;
    content: string;
    platforms: { platform: string }[];
    createdAt: string;
  }[];
}

const platformIcons: Record<string, typeof Twitter> = {
  twitter: Twitter,
  instagram: Instagram,
  facebook: Facebook,
  linkedin: Linkedin,
  youtube: Youtube,
};

export default function DashboardPage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/stats")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          console.error("Stats API error:", data.error);
          setStats({ totalPosts: 0, weekPosts: 0, scheduledPosts: 0, connectedPlatforms: 0, platforms: [], recentPosts: [] });
        } else {
          setStats(data);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [session]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* <div className="flex items-center justify-end">
        <Link href="/dashboard/compose">
          <Button>
            <PenSquare className="w-4 h-4" />
            New post
          </Button>
        </Link>
      </div> */}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="w-24 h-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="w-16 h-8 mb-2" />
                <Skeleton className="w-32 h-3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>Posts published</p>
                  <Globe className="w-4 h-4" style={{ color: "#7F7F7F" }} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{stats.totalPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  {stats.weekPosts > 0 ? `+${stats.weekPosts} this week` : "No posts this week"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>Active platforms</p>
                  <BarChart3 className="w-4 h-4" style={{ color: "#7F7F7F" }} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{stats.connectedPlatforms}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  {(stats.platforms ?? []).length > 0 ? (stats.platforms ?? []).join(", ") : "No platforms connected"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>Scheduled</p>
                  <Clock className="w-4 h-4" style={{ color: "#7F7F7F" }} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{stats.scheduledPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  {stats.scheduledPosts > 0 ? "Pending publication" : "No scheduled posts"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>This week</p>
                  <Calendar className="w-4 h-4" style={{ color: "#7F7F7F" }} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{stats.weekPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  Posts in last 7 days
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>Recent posts</h2>
            </CardHeader>
            <CardContent>
              {(stats.recentPosts ?? []).length === 0 ? (
                <div className="text-center py-12">
                  <Globe className="w-10 h-10 mx-auto mb-3" style={{ color: "#7F7F7F" }} />
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>
                    No posts yet. Create your first post!
                  </p>
                  <Link href="/dashboard/compose">
                    <Button variant="secondary" className="mt-4">
                      <PenSquare className="w-4 h-4" />
                      Compose
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {(stats.recentPosts ?? []).map((post) => (
                    <div
                      key={post._id}
                      className="flex items-start gap-4 p-4 rounded-lg border transition-all hover:opacity-80"
                      style={{ borderColor: "#E0E0E0" }}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate" style={{ color: "#1A1A1A" }}>
                          {post.content}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          {post.platforms.map((p: { platform: string }) => {
                            const Icon = platformIcons[p.platform] ?? Globe;
                            return (
                              <span
                                key={p.platform}
                                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded"
                                style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}
                              >
                                <Icon className="w-3 h-3" />
                                {p.platform}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs" style={{ color: "#7F7F7F" }}>
                          {formatDate(new Date(post.createdAt))}
                        </span>
                        <button
                          onClick={async () => {
                            try {
                              await fetch(`/api/posts?id=${post._id}`, { method: "DELETE" });
                              setStats((prev) => prev ? { ...prev, totalPosts: prev.totalPosts - 1, recentPosts: (prev.recentPosts ?? []).filter((p: { _id: string }) => p._id !== post._id) } : prev);
                            } catch {}
                          }}
                          className="p-1 transition-colors hover:opacity-80"
                          style={{ color: "#7F7F7F" }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
