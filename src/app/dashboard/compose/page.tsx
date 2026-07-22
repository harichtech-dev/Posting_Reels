"use client";

import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { EditorPanel } from "@/components/compose/EditorPanel";
import { PreviewPanel } from "@/components/compose/PreviewPanel";
import { PlatformSelector } from "@/components/compose/PlatformSelector";
import { PublishButton } from "@/components/compose/PublishButton";
import { Card } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import toast from "react-hot-toast";
import type { Platform, PublishResult, PlatformStatus } from "@/types";

interface PlatformResult {
  platform: string;
  success: boolean;
  externalId?: string;
  error?: string;
}

export default function ComposePage() {
  const { data: session, status: sessionStatus } = useSession();
  const [content, setContent] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>([]);
  const [results, setResults] = useState<
    Record<Platform, { status: PlatformStatus; error?: string }>
  >({
    instagram: { status: "idle" },
    facebook: { status: "idle" },
    twitter: { status: "idle" },
    youtube: { status: "idle" },
    linkedin: { status: "idle" },
  });

  const handlePublish = useCallback(async (): Promise<PublishResult[]> => {
    if (!session?.user?.email || selectedPlatforms.length === 0) return [];

    // Set all selected platforms to loading
    const newResults = { ...results };
    selectedPlatforms.forEach((p) => { newResults[p] = { status: "loading" }; });
    setResults(newResults);

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          mediaUrls,
          platforms: selectedPlatforms,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? "Publish failed");

      // Handle per-platform results from API
      const platformResults: PlatformResult[] = data.platformResults ?? [];
      const updated = { ...results };

      if (platformResults.length > 0) {
        // Use per-platform results
        for (const pr of platformResults) {
          const platform = pr.platform as Platform;
          if (selectedPlatforms.includes(platform)) {
            updated[platform] = {
              status: pr.success ? "success" : "error",
              error: pr.error,
            };
          }
        }
      } else {
        // Fallback: mark all as success
        selectedPlatforms.forEach((p) => {
          updated[p] = { status: "success" };
        });
      }

      setResults(updated);

      // Show appropriate toast
      const succeeded = platformResults.filter((r) => r.success).map((r) => r.platform);
      const failed = platformResults.filter((r) => !r.success);

      if (failed.length === 0) {
        toast.success(`Published to ${succeeded.join(", ")}`);
      } else if (succeeded.length > 0) {
        toast.success(`Published to ${succeeded.join(", ")}`);
        failed.forEach((f) => toast.error(`${f.platform}: ${f.error}`, { duration: 5000 }));
      } else {
        toast.error(`Failed: ${failed[0]?.error ?? "All platforms failed"}`, { duration: 6000 });
      }

      // Only clear form if at least one succeeded
      if (succeeded.length > 0) {
        setContent("");
        setMediaUrls([]);
        setSelectedPlatforms([]);
      }

      return platformResults.map((pr) => ({
        platform: pr.platform as Platform,
        success: pr.success,
        externalId: pr.externalId,
        error: pr.error,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Publish failed";
      const updated = { ...results };
      selectedPlatforms.forEach((p) => {
        updated[p] = { status: "error", error: message };
      });
      setResults(updated);
      toast.error(`Failed: ${message}`);
      return selectedPlatforms.map((p) => ({
        platform: p,
        success: false,
        error: message,
      }));
    }
  }, [content, mediaUrls, selectedPlatforms, session, results]);

  const resetResults = () => {
    setResults({
      instagram: { status: "idle" },
      facebook: { status: "idle" },
      twitter: { status: "idle" },
      youtube: { status: "idle" },
      linkedin: { status: "idle" },
    });
  };

  if (sessionStatus === "loading") {
    return (
      <div className="space-y-6 animate-fade-in">
        <CardSkeleton />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      <PlatformSelector
        selected={selectedPlatforms}
        onChange={(p) => { setSelectedPlatforms(p); resetResults(); }}
        results={results}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <EditorPanel
            content={content}
            onContentChange={setContent}
            mediaUrls={mediaUrls}
            onMediaChange={setMediaUrls}
            selectedPlatforms={selectedPlatforms}
          />
        </Card>

        <Card className="p-5">
          <PreviewPanel
            content={content}
            mediaUrls={mediaUrls}
            selectedPlatforms={selectedPlatforms}
          />
        </Card>
      </div>

      <Card className="p-5">
        <div className="relative">
          <PublishButton
            content={content}
            platforms={selectedPlatforms}
            onPublish={handlePublish}
          />
        </div>
      </Card>
    </div>
  );
}
