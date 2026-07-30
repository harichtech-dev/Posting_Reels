"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/Input";
import { cn, getCharacterCount } from "@/lib/utils";
import { X, Upload } from "lucide-react";
import type { Platform } from "@/types";

interface EditorPanelProps {
  content: string;
  onContentChange: (content: string) => void;
  mediaUrls: string[];
  onMediaChange: (urls: string[]) => void;
  selectedPlatforms: Platform[];
  collaborators: string[];
  onCollaboratorsChange: (collaborators: string[]) => void;
}

const platformLimits: Record<Platform, number> = {
  twitter: 280,
  instagram: 2200,
  facebook: 63206,
  youtube: 5000,
  linkedin: 3000,
};

export function EditorPanel({
  content,
  onContentChange,
  mediaUrls,
  onMediaChange,
  selectedPlatforms,
  collaborators,
  onCollaboratorsChange,
}: EditorPanelProps) {
  const [uploading, setUploading] = useState(false);

  const charCount = getCharacterCount(content);
  const maxChars = selectedPlatforms.length > 0
    ? Math.min(...selectedPlatforms.map((p) => platformLimits[p]))
    : 63206;
  const isOverLimit = charCount > maxChars;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      const urls = (data.urls ?? []).filter((u: string) => u && u.trim());
      if (res.ok && urls.length > 0) {
        onMediaChange([...mediaUrls, ...urls]);
      }
    } catch {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        urls.push(URL.createObjectURL(files[i]));
      }
      onMediaChange([...mediaUrls, ...urls]);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeMedia = (index: number) => {
    onMediaChange(mediaUrls.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>Editor</h2>
        <div className="flex items-center gap-2">
          {selectedPlatforms.map((p) => (
            <span
              key={p}
              className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded"
              style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}
            >
              {p}
            </span>
          ))}
        </div>
      </div>

      <div className="relative">
        <Textarea
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          placeholder="What do you want to share?"
          className="min-h-[320px] text-base leading-relaxed resize-y"
          rows={12}
        />
        <div
          className={cn(
            "absolute bottom-3 right-3 text-xs font-mono px-2 py-1 rounded",
            isOverLimit ? "bg-red-500/10" : ""
          )}
          style={{
            color: isOverLimit ? "#7F7F7F" : "#7F7F7F",
            backgroundColor: isOverLimit ? undefined : "#F5F5F5",
          }}
        >
          {charCount}/{maxChars}
        </div>
      </div>

      {mediaUrls.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {mediaUrls.map((url, i) => (
            <div
              key={i}
              className="relative group rounded-lg overflow-hidden border h-24"
              style={{ borderColor: "#E0E0E0", backgroundColor: "#F5F5F5" }}
            >
              <img
                src={url}
                alt=""
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
              <button
                onClick={() => removeMedia(i)}
                className="absolute top-1 right-1 p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ backgroundColor: "rgba(0,0,0,0.6)", color: "#FFFFFF" }}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <label
        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-dashed text-sm transition-all cursor-pointer w-full hover:opacity-80"
        style={{ borderColor: "#E0E0E0", color: "#7F7F7F" }}
      >
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
          disabled={uploading}
        />
        {uploading ? (
          <>
            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Uploading...
          </>
        ) : (
          <>
            <Upload className="w-4 h-4" />
            Add media
          </>
        )}
      </label>

      {selectedPlatforms.includes("instagram") && (
        <div className="space-y-2">
          <label className="block text-sm font-medium" style={{ color: "#7F7F7F" }}>
            Instagram Collaborators (optional)
          </label>
          <div className="flex flex-wrap gap-2">
            {collaborators.map((user, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                style={{ backgroundColor: "#F3E8FF", color: "#7C3AED" }}
              >
                @{user}
                <button
                  type="button"
                  onClick={() => onCollaboratorsChange(collaborators.filter((_, j) => j !== i))}
                  className="hover:text-red-500 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <input
            type="text"
            placeholder="Type Instagram username and press Enter"
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:border-purple-400"
            style={{ backgroundColor: "#F5F5F5", borderColor: "#E0E0E0", color: "#1A1A1A" }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const input = e.target as HTMLInputElement;
                const username = input.value.trim().replace(/^@/, "");
                if (username && !collaborators.includes(username)) {
                  onCollaboratorsChange([...collaborators, username]);
                  input.value = "";
                }
              }
            }}
          />
          <p className="text-xs" style={{ color: "#B0B0B0" }}>
            Collaborators will be tagged in your Instagram post. They'll receive a request to approve.
          </p>
        </div>
      )}
    </div>
  );
}
