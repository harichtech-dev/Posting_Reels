"use client";

import { useState, useCallback, useEffect } from "react";
import { useSession } from "next-auth/react";
import { EditorPanel } from "@/components/compose/EditorPanel";
import { PreviewPanel } from "@/components/compose/PreviewPanel";
import { AccountSelector } from "@/components/compose/AccountSelector";
import { PublishButton } from "@/components/compose/PublishButton";
import { Card } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import toast from "react-hot-toast";
import type { Platform, PublishResult, PlatformStatus, ConnectedAccount } from "@/types";

interface PlatformResult {
  accountId: string;
  platform: string;
  accountLabel?: string;
  success: boolean;
  externalId?: string;
  error?: string;
}

export default function ComposePage() {
  const { data: session, status: sessionStatus } = useSession();
  const [content, setContent] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [results, setResults] = useState<
    Record<string, { status: PlatformStatus; error?: string }>
  >({});

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((data) => setAccounts(data.accounts ?? []))
      .catch(() => setAccounts([]));
  }, []);

  const selectedPlatforms: Platform[] = Array.from(
    new Set(
      selectedAccountIds
        .map((id) => accounts.find((a) => a.id === id)?.platform)
        .filter(Boolean) as Platform[]
    )
  );

  const resetResults = () => setResults({});

  const handlePublish = useCallback(async (): Promise<PublishResult[]> => {
    if (!session?.user?.email || selectedAccountIds.length === 0) return [];

    const newResults: Record<string, { status: PlatformStatus; error?: string }> = { ...results };
    selectedAccountIds.forEach((id) => { newResults[id] = { status: "loading" }; });
    setResults(newResults);

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          mediaUrls,
          accountIds: selectedAccountIds,
          collaborators,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? "Publish failed");

      const platformResults: PlatformResult[] = data.platformResults ?? [];
      const updated: Record<string, { status: PlatformStatus; error?: string }> = { ...results };

      for (const pr of platformResults) {
        updated[pr.accountId] = {
          status: pr.success ? "success" : "error",
          error: pr.error,
        };
      }
      setResults(updated);

      const succeeded = platformResults.filter((r) => r.success);
      const failed = platformResults.filter((r) => !r.success);

      const label = (r: PlatformResult) => r.accountLabel || r.platform;

      if (failed.length === 0) {
        toast.success(`Published to ${succeeded.map(label).join(", ")}`);
      } else if (succeeded.length > 0) {
        toast.success(`Published to ${succeeded.map(label).join(", ")}`);
        failed.forEach((f) => toast.error(`${label(f)}: ${f.error}`, { duration: 5000 }));
      } else {
        toast.error(`Failed: ${failed[0]?.error ?? "All accounts failed"}`, { duration: 6000 });
      }

      if (succeeded.length > 0) {
        setContent("");
        setMediaUrls([]);
        setSelectedAccountIds([]);
      }

      return platformResults.map((pr) => ({
        platform: pr.platform as Platform,
        success: pr.success,
        externalId: pr.externalId,
        error: pr.error,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Publish failed";
      const updated: Record<string, { status: PlatformStatus; error?: string }> = { ...results };
      selectedAccountIds.forEach((id) => { updated[id] = { status: "error", error: message }; });
      setResults(updated);
      toast.error(`Failed: ${message}`);
      return selectedAccountIds.map((id) => ({
        platform: (accounts.find((a) => a.id === id)?.platform ?? "facebook") as Platform,
        success: false,
        error: message,
      }));
    }
  }, [content, mediaUrls, selectedAccountIds, session, results, accounts]);

  const handleSchedule = useCallback(async (scheduledAt: string): Promise<void> => {
    if (!session?.user?.email || selectedAccountIds.length === 0) return;

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          mediaUrls,
          accountIds: selectedAccountIds,
          collaborators,
          scheduledAt,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? "Schedule failed");

      toast.success(data.message || `Scheduled for ${new Date(scheduledAt).toLocaleString()}`);
      setContent("");
      setMediaUrls([]);
      setSelectedAccountIds([]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Schedule failed";
      toast.error(`Failed: ${message}`);
    }
  }, [content, mediaUrls, selectedAccountIds, collaborators, session]);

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
      <AccountSelector
        selectedAccountIds={selectedAccountIds}
        onChange={(ids) => { setSelectedAccountIds(ids); resetResults(); }}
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
            collaborators={collaborators}
            onCollaboratorsChange={setCollaborators}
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
            platforms={selectedAccountIds}
            onPublish={handlePublish}
            onSchedule={handleSchedule}
          />
        </div>
      </Card>
    </div>
  );
}
