"use client";

import { useSession } from "next-auth/react";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

function getPageInfo(path: string): { title: string; description: string } {
  if (path === "/dashboard") return { title: "Dashboard", description: "Overview of your social media activity" };
  if (path === "/dashboard/compose") return { title: "Compose", description: "Create and publish content across your platforms" };
  if (path === "/dashboard/history") return { title: "History", description: "All your published posts" };
  if (path === "/dashboard/analytics") return { title: "Analytics", description: "Track your social media performance" };
  if (path === "/dashboard/settings") return { title: "Social Media", description: "Connect platforms & manage tokens" };
  return { title: "Dashboard", description: "" };
}

interface NavbarProps {
  onMenuClick?: () => void;
}

export function Navbar({ onMenuClick }: NavbarProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const pageInfo = useMemo(() => getPageInfo(pathname), [pathname]);

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur-md border-b"
      style={{
        backgroundColor: "rgba(255,255,255,0.9)",
        borderColor: "#E0E0E0",
      }}
    >
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 lg:px-6 h-14 sm:h-16">

        <div className="flex flex-col flex-shrink-0 min-w-0">
          <h1 className="text-sm sm:text-lg font-bold leading-tight truncate" style={{ color: "#1A1A1A" }}>{pageInfo.title}</h1>
          {pageInfo.description && (
            <p className="text-[10px] sm:text-[11px] leading-tight truncate hidden sm:block" style={{ color: "#7F7F7F" }}>{pageInfo.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 flex-1 justify-end">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0"
            style={{
              backgroundColor: "#7F7F7F",
              color: "#FFFFFF",
            }}
          >
            {session?.user?.name?.charAt(0)?.toUpperCase() ?? "U"}
          </div>
        </div>
      </div>
    </header>
  );
}
