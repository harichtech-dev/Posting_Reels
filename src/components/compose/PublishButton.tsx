"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Send, Calendar, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import type { PublishResult } from "@/types";

interface PublishButtonProps {
  content: string;
  platforms: string[];
  onPublish: () => Promise<PublishResult[]>;
  onSchedule: (scheduledAt: string) => Promise<void>;
  disabled?: boolean;
}

export function PublishButton({
  content,
  platforms,
  onPublish,
  onSchedule,
  disabled,
}: PublishButtonProps) {
  const [publishing, setPublishing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleValue, setScheduleValue] = useState("");

  const hasContent = content.trim().length > 0;
  const hasPlatforms = platforms.length > 0;
  const canPublish = hasContent && hasPlatforms && !disabled;

  const hasScheduleTime = scheduleValue.length > 0;
  const isScheduleInFuture = hasScheduleTime && new Date(scheduleValue) > new Date();
  const canSchedule = canPublish && isScheduleInFuture && !scheduling;

  const handlePublish = async () => {
    if (!canPublish) return;
    setPublishing(true);
    try {
      await onPublish();
    } finally {
      setPublishing(false);
    }
  };

  const handleSchedule = async () => {
    if (!canSchedule) return;
    setScheduling(true);
    try {
      await onSchedule(scheduleValue);
      setShowSchedule(false);
      setScheduleValue("");
    } finally {
      setScheduling(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Button
        onClick={handlePublish}
        disabled={!canPublish || publishing}
        loading={publishing}
        size="lg"
        className="flex-1"
      >
        {publishing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Publishing...
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            Publish to {platforms.length} account{platforms.length !== 1 ? "s" : ""}
          </>
        )}
      </Button>

      <Button
        variant="secondary"
        size="lg"
        onClick={() => setShowSchedule(!showSchedule)}
        disabled={publishing}
      >
        <Calendar className="w-4 h-4" />
      </Button>

      {showSchedule && (
        <div
          className="absolute bottom-full right-0 mb-2 p-4 rounded-xl border shadow-xl min-w-[280px] animate-fade-in z-10"
          style={{
            borderColor: "#E0E0E0",
            backgroundColor: "#FFFFFF",
          }}
        >
          <p className="text-sm mb-3" style={{ color: "#7F7F7F" }}>Schedule post</p>
          <input
            type="datetime-local"
            value={scheduleValue}
            onChange={(e) => setScheduleValue(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:border-accent"
            style={{
              backgroundColor: "#F5F5F5",
              borderColor: "#E0E0E0",
              color: "#1A1A1A",
            }}
            min={new Date().toISOString().slice(0, 16)}
          />
          <Button
            className="w-full mt-3"
            size="sm"
            onClick={handleSchedule}
            disabled={!canSchedule}
            loading={scheduling}
          >
            {scheduling ? "Scheduling..." : "Schedule"}
          </Button>
        </div>
      )}
    </div>
  );
}
