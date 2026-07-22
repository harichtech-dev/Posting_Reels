"use client";

import { cn } from "@/lib/utils";
import type { Platform } from "@/types";
import { Instagram, Facebook, Twitter, Youtube, Linkedin } from "lucide-react";

interface PlatformSelectorProps {
  selected: Platform[];
  onChange: (platforms: Platform[]) => void;
  results: Record<Platform, { status: "idle" | "loading" | "success" | "error"; error?: string }>;
}

const platforms: { id: Platform; label: string; icon: typeof Instagram; color: string; gradient?: string }[] = [
  { id: "instagram", label: "Instagram", icon: Instagram, color: "#E1306C", gradient: "linear-gradient(45deg, #F77737, #FD1D1D, #E1306C, #C13584, #833AB4)" },
  { id: "facebook", label: "Facebook", icon: Facebook, color: "#1877F2" },
  { id: "twitter", label: "Twitter", icon: Twitter, color: "#1D9BF0" },
  { id: "youtube", label: "YouTube", icon: Youtube, color: "#FF0000" },
  { id: "linkedin", label: "LinkedIn", icon: Linkedin, color: "#0A66C2" },
];

export function PlatformSelector({ selected, onChange, results }: PlatformSelectorProps) {
  const toggle = (id: Platform) => {
    if (selected.includes(id)) {
      onChange(selected.filter((p) => p !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium" style={{ color: "#7F7F7F" }}>
        Platforms
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {platforms.map(({ id, label, icon: Icon, color, gradient }) => {
          const isSelected = selected.includes(id);
          const result = results[id];
          const isLoading = result?.status === "loading";
          const isError = result?.status === "error";

          return (
            <button
              key={id}
              onClick={() => toggle(id)}
              disabled={isLoading}
              className={cn(
                "relative flex flex-col items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all duration-200",
                isSelected
                  ? "border-transparent"
                  : "hover:opacity-80",
                isLoading && "cursor-wait opacity-70",
                isError && "border-[#7F7F7F]"
              )}
              style={{
                borderColor: isSelected ? color : "#E0E0E0",
                backgroundColor: isSelected ? `${color}15` : "#FFFFFF",
                color: isSelected ? "#1A1A1A" : "#7F7F7F",
              }}
            >
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{
                  background: gradient || color,
                  color: "#FFFFFF",
                }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-xs">{label}</span>
              {isSelected && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: gradient || color }} />
              )}
              {isLoading && (
                <svg className="absolute top-2 right-2 w-4 h-4 animate-spin" style={{ color }} viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {isError && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: gradient || color }} title={result.error} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
