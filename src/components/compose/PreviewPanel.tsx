"use client";

import { cn } from "@/lib/utils";
import type { Platform } from "@/types";
import {
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Linkedin,
  Globe,
  Calendar,
} from "lucide-react";

interface PreviewPanelProps {
  content: string;
  mediaUrls: string[];
  selectedPlatforms: Platform[];
}

const platformIcons: Record<Platform, typeof Instagram> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
  youtube: Youtube,
  linkedin: Linkedin,
};

const platformColors: Record<Platform, { color: string; gradient?: string }> = {
  instagram: { color: "#E1306C", gradient: "linear-gradient(45deg, #F77737, #FD1D1D, #E1306C, #C13584, #833AB4)" },
  facebook: { color: "#1877F2" },
  twitter: { color: "#1D9BF0" },
  youtube: { color: "#FF0000" },
  linkedin: { color: "#0A66C2" },
};

export function PreviewPanel({
  content,
  mediaUrls,
  selectedPlatforms,
}: PreviewPanelProps) {
  const validUrls = mediaUrls.filter((u) => u && u.trim());
  const hasContent = content.trim().length > 0 || validUrls.length > 0;

  if (selectedPlatforms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center p-6">
        <Globe className="w-12 h-12 mb-4" style={{ color: "#7F7F7F" }} />
        <p style={{ color: "#7F7F7F" }} className="text-sm">
          Select platforms above to see previews
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold" style={{ color: "#1A1A1A" }}>Preview</h2>

      <div className="space-y-4">
        {selectedPlatforms.map((platform) => {
          const Icon = platformIcons[platform];
          return (
            <div
              key={platform}
              className="rounded-xl border overflow-hidden animate-fade-in"
              style={{
                borderColor: "#E0E0E0",
                backgroundColor: "#FFFFFF",
              }}
            >
              <div
                className="flex items-center gap-2 px-4 py-2.5"
                style={{ background: platformColors[platform].gradient || platformColors[platform].color, color: "#FFFFFF" }}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm font-medium capitalize">
                  {platform}
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: "#7F7F7F", color: "#FFFFFF" }}
                  >
                    <span className="text-xs font-medium">U</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "#1A1A1A" }}>Your Name</p>
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: "#7F7F7F" }}>
                      <Calendar className="w-3 h-3" />
                      <span>Just now</span>
                    </div>
                  </div>
                </div>

                {hasContent ? (
                  <>
                    {validUrls.length > 0 && (
                      <div className="grid gap-2 rounded-lg overflow-hidden">
                        {mediaUrls.length === 2 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {validUrls.slice(0, 2).map((url, i) => (
                              <div key={i} className="relative aspect-square rounded-lg overflow-hidden" style={{ backgroundColor: "#F5F5F5" }}>
                                <img src={url} alt="" className="w-full h-full object-cover"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                              </div>
                            ))}
                          </div>
                        ) : mediaUrls.length === 3 ? (
                          <div className="space-y-2">
                            <div className="relative aspect-video rounded-lg overflow-hidden" style={{ backgroundColor: "#F5F5F5" }}>
                              <img src={validUrls[0]} alt="" className="w-full h-full object-cover"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {validUrls.slice(1, 3).map((url, i) => (
                                <div key={i} className="relative aspect-square rounded-lg overflow-hidden" style={{ backgroundColor: "#F5F5F5" }}>
                                  <img src={url} alt="" className="w-full h-full object-cover"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className={cn("grid gap-2", mediaUrls.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
                            {validUrls.slice(0, 4).map((url, i) => (
                              <div key={i} className={`relative ${mediaUrls.length === 1 ? "aspect-video" : "aspect-square"} rounded-lg overflow-hidden`} style={{ backgroundColor: "#F5F5F5" }}>
                                <img src={url} alt="" className="w-full h-full object-cover"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                              </div>
                            ))}
                            {mediaUrls.length > 4 && (
                              <div className="flex items-center justify-center rounded-lg text-sm aspect-square" style={{ backgroundColor: "#F5F5F5", color: "#7F7F7F" }}>
                                +{mediaUrls.length - 4} more
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "#1A1A1A" }}>
                      {content || (
                        <span style={{ color: "#7F7F7F" }} className="italic">No content</span>
                      )}
                    </p>
                  </>
                ) : (
                  <div className="py-8 text-center">
                    <Globe className="w-8 h-8 mx-auto mb-2" style={{ color: "#7F7F7F" }} />
                    <p className="text-sm" style={{ color: "#7F7F7F" }}>
                      Start typing to see preview
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
