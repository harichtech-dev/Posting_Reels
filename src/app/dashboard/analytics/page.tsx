"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Globe, Twitter, Instagram, Facebook, Linkedin, Youtube, TrendingUp, Calendar } from "lucide-react";

const platformIcons: Record<string, typeof Twitter> = {
  twitter: Twitter, instagram: Instagram, facebook: Facebook, linkedin: Linkedin, youtube: Youtube,
};

interface AnalyticsData {
  totalPosts: number;
  weekPosts: number;
  scheduledPosts: number;
  platforms: string[];
  platformBreakdown: Record<string, number>;
  recentPosts: { content: string; platforms: { platform: string }[]; createdAt: string }[];
}

const platformStyles: Record<string, React.CSSProperties> = {
  twitter: { backgroundColor: "#1D9BF0", color: "#FFFFFF" },
  instagram: { background: "linear-gradient(45deg, #F77737, #FD1D1D, #E1306C, #C13584, #833AB4)", color: "#FFFFFF" },
  facebook: { backgroundColor: "#1877F2", color: "#FFFFFF" },
  linkedin: { backgroundColor: "#0A66C2", color: "#FFFFFF" },
  youtube: { backgroundColor: "#FF0000", color: "#FFFFFF" },
};

const platformBarColors: Record<string, string> = {
  twitter: "#1D9BF0",
  instagram: "#E1306C",
  facebook: "#1877F2",
  linkedin: "#0A66C2",
  youtube: "#FF0000",
};

export default function AnalyticsPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/stats")
      .then((r) => r.json())
      .then((stats) => {
          fetch("/api/posts?limit=100")
          .then((r) => r.json())
          .then((postsData) => {
            const posts = postsData.posts ?? [];
            const breakdown: Record<string, number> = {};
            posts.forEach((p: { platforms: { platform: string }[] }) => {
              p.platforms.forEach((pl) => {
                breakdown[pl.platform] = (breakdown[pl.platform] ?? 0) + 1;
              });
            });
            setData({ ...stats, platformBreakdown: breakdown });
          });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [session]);

  return (
      <div className="space-y-6 animate-fade-in">
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}><CardContent><Skeleton className="h-24" /></CardContent></Card>
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader><p className="text-sm" style={{ color: "#7F7F7F" }}>Total posts</p></CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{data.totalPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>All time</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><p className="text-sm" style={{ color: "#7F7F7F" }}>This week</p></CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{data.weekPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  <TrendingUp className="w-3 h-3 inline mr-1" style={{ color: "#1A1A1A" }} />
                  {data.weekPosts > 0 ? "Active" : "No activity"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><p className="text-sm" style={{ color: "#7F7F7F" }}>Scheduled</p></CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{data.scheduledPosts}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>
                  <Calendar className="w-3 h-3 inline mr-1" />
                  Pending
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><p className="text-sm" style={{ color: "#7F7F7F" }}>Connected</p></CardHeader>
              <CardContent>
                <p className="text-3xl font-bold" style={{ color: "#1A1A1A" }}>{data.platforms.length}</p>
                <p className="text-xs mt-1" style={{ color: "#7F7F7F" }}>platforms</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><h2 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>Posts by platform</h2></CardHeader>
            <CardContent>
              {Object.keys(data.platformBreakdown).length === 0 ? (
                <div className="text-center py-8">
                  <Globe className="w-8 h-8 mx-auto mb-2" style={{ color: "#7F7F7F" }} />
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>No platform data yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {Object.entries(data.platformBreakdown).map(([platform, count]) => {
                    const Icon = platformIcons[platform] ?? Globe;
                    const maxCount = Math.max(...Object.values(data.platformBreakdown));
                    const width = maxCount > 0 ? (count / maxCount) * 100 : 0;
                    return (
                      <div key={platform} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={platformStyles[platform] ?? { backgroundColor: "#F5F5F5" }}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-sm w-20 capitalize" style={{ color: "#1A1A1A" }}>{platform}</span>
                        <div className="flex-1 h-3 rounded-full overflow-hidden" style={{ backgroundColor: "#F5F5F5" }}>
                          <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: platformBarColors[platform] ?? "#7F7F7F" }} />
                        </div>
                        <span className="text-sm w-8 text-right" style={{ color: "#7F7F7F" }}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><h2 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>Recent activity</h2></CardHeader>
            <CardContent>
              {data.recentPosts.length === 0 ? (
                <p className="text-sm text-center py-8" style={{ color: "#7F7F7F" }}>No recent posts</p>
              ) : (
                <div className="space-y-2">
                  {data.recentPosts.slice(0, 5).map((post, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: "#7F7F7F" }} />
                      <span className="truncate flex-1" style={{ color: "#1A1A1A" }}>{post.content}</span>
                      <span className="text-xs flex-shrink-0" style={{ color: "#7F7F7F" }}>{new Date(post.createdAt).toLocaleDateString()}</span>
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
