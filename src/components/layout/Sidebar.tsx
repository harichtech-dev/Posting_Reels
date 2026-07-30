"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  PenSquare,
  CalendarClock,
  History,
  Share2,
  BarChart3,
  LogOut,
  X,
  Menu,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Image from "next/image";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/compose", label: "Compose", icon: PenSquare },
  { href: "/dashboard/schedule", label: "Schedule", icon: CalendarClock },
  { href: "/dashboard/history", label: "History", icon: History },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Social Media", icon: Share2 },
];

interface SidebarProps {
  open?: boolean;
  collapsed?: boolean;
  onClose?: () => void;
  onToggleCollapse?: () => void;
}

export function Sidebar({ open = false, collapsed = false, onClose, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();

  const content = (
    <>
      {/* Header */}
      <div className="h-16 flex items-center border-b flex-shrink-0" style={{ borderColor: "#E0E0E0" }}>
        {collapsed ? (
          <button
            onClick={onToggleCollapse}
            className="flex items-center justify-center w-full h-full px-2"
            title="Expand sidebar"
          >
            <Image
              src="/shilp-group-black-logo.svg"
              alt="Allmeta"
              width={40}
              height={40}
              className="w-10 h-10 object-contain"
              priority
            />
          </button>
        ) : (
          <div className="flex items-center justify-between w-full px-4">
            <Link href="/dashboard" className="flex items-center">
              <Image
                src="/shilp-group-black-logo.svg"
                alt="Allmeta"
                width={100}
                height={24}
                className="h-6 w-auto object-contain"
                priority
              />
            </Link>
            <button
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg transition-colors hover:opacity-80"
              style={{ color: "#7F7F7F" }}
              title="Collapse sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        )}
        {/* Mobile close button */}
        <button
          onClick={onClose}
          aria-label="Close sidebar"
          className="lg:hidden p-2 rounded-lg transition-colors absolute right-2 top-3"
          style={{ color: "#7F7F7F" }}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav Items */}
      <nav className={cn("flex-1 py-4 space-y-1 overflow-y-auto scrollbar-thin", collapsed ? "px-2" : "px-3")}>
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-200 relative",
                collapsed ? "justify-center px-3 py-3" : "px-4 py-3",
              )}
              style={{
                color: isActive ? "#1A1A1A" : "#7F7F7F",
                backgroundColor: isActive ? "rgba(127,127,127,0.12)" : undefined,
                borderLeft: isActive ? "3px solid #7F7F7F" : "3px solid transparent",
              }}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Sign Out */}
      <div className="p-3 border-t flex-shrink-0" style={{ borderColor: "#E0E0E0" }}>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          title={collapsed ? "Sign out" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-200 w-full",
            collapsed ? "justify-center px-3 py-3" : "px-4 py-3"
          )}
          style={{ color: "#7F7F7F" }}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen fixed left-0 top-0 z-40 transition-all duration-300 ease-in-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
        style={{ backgroundColor: "#FFFFFF", borderRight: "1px solid #E0E0E0" }}
      >
        {content}
      </aside>

      {/* Mobile drawer backdrop */}
      <div
        onClick={onClose}
        className={cn(
          "lg:hidden fixed inset-0 z-40 transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        style={{ backgroundColor: "rgba(0, 0, 0, 0.6)" }}
      />

      {/* Mobile drawer */}
      <aside
        className={cn(
          "lg:hidden flex flex-col w-64 max-w-[85vw] h-screen fixed left-0 top-0 z-50 transition-transform duration-300 ease-in-out",
          open ? "translate-x-0" : "-translate-x-full"
        )}
        style={{ backgroundColor: "#FFFFFF", borderRight: "1px solid #E0E0E0" }}
      >
        {content}
      </aside>
    </>
  );
}
