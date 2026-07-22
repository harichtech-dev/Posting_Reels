"use client";

import { useState, useCallback, useEffect } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Navbar } from "@/components/layout/Navbar";
import { BottomNav } from "@/components/layout/BottomNav";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ComposeSkeleton } from "@/components/ui/Skeleton";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  const toggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const openSidebar = useCallback(() => {
    setSidebarOpen(true);
  }, []);

  if (status === "loading") {
    return (
      <div className="min-h-screen min-h-[100dvh] p-4 sm:p-6" style={{ backgroundColor: "#FFFFFF" }}>
        <ComposeSkeleton />
      </div>
    );
  }

  if (!session) return null;

  const marginLeft = isDesktop ? (sidebarCollapsed ? "72px" : "256px") : "0px";

  return (
    <div className="min-h-screen min-h-[100dvh]" style={{ backgroundColor: "#FFFFFF" }}>
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={toggleCollapse}
      />
      <div
        className="pb-16 lg:pb-0 transition-[margin-left] duration-300 ease-in-out min-h-screen min-h-[100dvh]"
        style={{ marginLeft }}
      >
        <Navbar onMenuClick={openSidebar} />
        <main className="p-3 sm:p-4 lg:p-6">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
