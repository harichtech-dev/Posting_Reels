"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ConnectedAccount, Platform } from "@/types";
import { Instagram, Facebook, Twitter, Youtube, Linkedin, ChevronDown, Check, Loader2, Building2, FileText, User } from "lucide-react";

interface AccountSelectorProps {
  selectedAccountIds: string[];
  onChange: (accountIds: string[]) => void;
  results: Record<string, { status: "idle" | "loading" | "success" | "error"; error?: string }>;
}

const platformMeta: Record<Platform, { label: string; icon: typeof Instagram; color: string; gradient?: string }> = {
  instagram: { label: "Instagram", icon: Instagram, color: "#E1306C", gradient: "linear-gradient(45deg, #F77737, #FD1D1D, #E1306C, #C13584, #833AB4)" },
  facebook: { label: "Facebook", icon: Facebook, color: "#1877F2" },
  twitter: { label: "Twitter / X", icon: Twitter, color: "#1D9BF0" },
  youtube: { label: "YouTube", icon: Youtube, color: "#FF0000" },
  linkedin: { label: "LinkedIn", icon: Linkedin, color: "#0A66C2" },
};

const platformOrder: Platform[] = ["facebook", "instagram", "twitter", "linkedin", "youtube"];

function getAccountLabel(item: ConnectedAccount): string {
  if (item.platformUsername) return item.platformUsername;
  if (item.platformUserId) return item.platformUserId;
  return "Unknown";
}

function getAccountTypeIcon(item: ConnectedAccount) {
  if (item.platformName === "login") return User;
  if (item.platform === "facebook") return FileText;
  if (item.platform === "linkedin" && item.platformName === "organization") return Building2;
  return null;
}

function getAccountTypeLabel(item: ConnectedAccount): string {
  if (item.platformName === "login") return "Login";
  if (item.platform === "facebook") return "Page";
  if (item.platform === "instagram") return "Business Account";
  if (item.platform === "linkedin" && item.platformName === "organization") return "Organization";
  if (item.platform === "twitter") return "Profile";
  if (item.platform === "youtube") return "Channel";
  return "";
}

interface TreeNode {
  account: ConnectedAccount;
  children: TreeNode[];
  depth: number;
}

function buildAccountTree(items: ConnectedAccount[]): TreeNode[] {
  const byUserId = new Map<string, ConnectedAccount>();
  for (const item of items) {
    if (item.platformUserId) byUserId.set(item.platformUserId, item);
  }

  const roots: TreeNode[] = [];
  const childSet = new Set<string>();

  for (const item of items) {
    if (item.parentPageId && byUserId.has(item.parentPageId)) {
      childSet.add(item.platformUserId!);
    }
  }

  function buildNode(account: ConnectedAccount, depth: number): TreeNode {
    const children = items
      .filter((i) => i.parentPageId === account.platformUserId)
      .map((child) => buildNode(child, depth + 1));
    return { account, children, depth };
  }

  for (const item of items) {
    if (!childSet.has(item.platformUserId!)) {
      if (!item.parentPageId || !byUserId.has(item.parentPageId)) {
        roots.push(buildNode(item, 0));
      }
    }
  }

  const allClassified = new Set(roots.map((r) => r.account.platformUserId));
  function collectClassified(nodes: TreeNode[]) {
    for (const n of nodes) {
      allClassified.add(n.account.platformUserId!);
      collectClassified(n.children);
    }
  }
  collectClassified(roots);

  for (const item of items) {
    if (!allClassified.has(item.platformUserId!)) {
      roots.push(buildNode(item, 0));
    }
  }

  return roots;
}

/** Flatten tree into a list of {account, depth} for rendering, excluding login nodes */
function flattenTree(nodes: TreeNode[]): { account: ConnectedAccount; depth: number }[] {
  const result: { account: ConnectedAccount; depth: number }[] = [];
  function walk(nodeList: TreeNode[]) {
    for (const node of nodeList) {
      if (node.account.platformName !== "login") {
        result.push({ account: node.account, depth: node.depth });
      }
      walk(node.children);
    }
  }
  walk(nodes);
  return result;
}

export function AccountSelector({ selectedAccountIds, onChange, results }: AccountSelectorProps) {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDropdown, setOpenDropdown] = useState<Platform | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((data) => setAccounts(data.accounts ?? []))
      .catch(() => setAccounts([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const byPlatform = platformOrder.map((platform) => ({
    platform,
    items: accounts.filter((a) => a.platform === platform),
  }));

  const toggleAccount = (id: string) => {
    if (selectedAccountIds.includes(id)) {
      onChange(selectedAccountIds.filter((a) => a !== id));
    } else {
      onChange([...selectedAccountIds, id]);
    }
  };

  const toggleAllForPlatform = (items: ConnectedAccount[]) => {
    // Only toggle postable accounts (exclude login nodes)
    const postable = items.filter((i) => i.platformName !== "login");
    const ids = postable.map((i) => i.id);
    const allSelected = ids.every((id) => selectedAccountIds.includes(id));
    if (allSelected) {
      onChange(selectedAccountIds.filter((id) => !ids.includes(id)));
    } else {
      onChange(Array.from(new Set([...selectedAccountIds, ...ids])));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm" style={{ color: "#7F7F7F" }}>
        <Loader2 className="w-4 h-4 animate-spin" /> Loading connected accounts...
      </div>
    );
  }

  return (
    <div className="space-y-3" ref={wrapperRef}>
      <label className="block text-sm font-medium" style={{ color: "#7F7F7F" }}>
        Accounts
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {byPlatform.map(({ platform, items }) => {
          const meta = platformMeta[platform];
          const Icon = meta.icon;

          // Filter out login nodes for display purposes
          const postableItems = items.filter((i) => i.platformName !== "login");

          if (postableItems.length === 0 && items.length === 0) {
            return (
              <Link
                key={platform}
                href="/dashboard/settings"
                className="flex flex-col items-center gap-2 p-3 rounded-xl border text-xs opacity-50 hover:opacity-80 transition-opacity"
                style={{ borderColor: "#E0E0E0" }}
                title="Not connected — click to connect in Social Media"
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: meta.gradient || meta.color, color: "#FFFFFF" }}>
                  <Icon className="w-5 h-5" />
                </div>
                <span style={{ color: "#7F7F7F" }}>{meta.label}</span>
                <span style={{ color: "#B0B0B0" }}>Connect</span>
              </Link>
            );
          }

          const selectedCount = postableItems.filter((i) => selectedAccountIds.includes(i.id)).length;
          const isOpen = openDropdown === platform;

          // Check if this platform has nesting (tree structure)
          const hasNesting = items.some((i) => i.parentPageId);

          if (hasNesting) {
            // Tree mode: show as dropdown with nested items
            const tree = buildAccountTree(items);
            const flat = flattenTree(tree);

            return (
              <div key={platform} className="relative">
                <button
                  onClick={() => setOpenDropdown(isOpen ? null : platform)}
                  className="relative w-full flex flex-col items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all duration-200 hover:opacity-90"
                  style={{
                    borderColor: selectedCount > 0 ? meta.color : "#E0E0E0",
                    backgroundColor: selectedCount > 0 ? `${meta.color}15` : "#FFFFFF",
                    color: selectedCount > 0 ? "#1A1A1A" : "#7F7F7F",
                  }}
                >
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: meta.gradient || meta.color, color: "#FFFFFF" }}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs flex items-center gap-1">
                    {selectedCount > 0 ? `${selectedCount} of ${flat.length} selected` : `${flat.length} account${flat.length !== 1 ? "s" : ""}`}
                    <ChevronDown className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")} />
                  </span>
                  {selectedCount > 0 && <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: meta.gradient || meta.color }} />}
                </button>

                {isOpen && (
                  <div
                    className="absolute z-20 top-full left-0 mt-1 w-64 rounded-xl border shadow-lg py-1 animate-fade-in max-h-80 overflow-y-auto"
                    style={{ borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" }}
                  >
                    <button
                      onClick={() => toggleAllForPlatform(items)}
                      className="w-full text-left px-3 py-2 text-xs font-medium hover:bg-gray-50"
                      style={{ color: meta.color }}
                    >
                      {flat.every((f) => selectedAccountIds.includes(f.account.id)) ? "Deselect all" : "Select all"}
                    </button>
                    <div className="border-t" style={{ borderColor: "#EEEEEE" }} />
                    {tree.map((node) => (
                      <TreeSelectNode
                        key={node.account.platformUserId}
                        node={node}
                        meta={meta}
                        selectedAccountIds={selectedAccountIds}
                        results={results}
                        onToggle={toggleAccount}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          }

          // Single connected account: simple toggle chip
          if (postableItems.length === 1) {
            const item = postableItems[0];
            const isSelected = selectedAccountIds.includes(item.id);
            const result = results[item.id];
            const isLoading = result?.status === "loading";
            const TypeIcon = getAccountTypeIcon(item);

            return (
              <button
                key={platform}
                onClick={() => toggleAccount(item.id)}
                disabled={isLoading}
                className={cn(
                  "relative flex flex-col items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all duration-200",
                  isSelected ? "border-transparent" : "hover:opacity-80",
                  isLoading && "cursor-wait opacity-70"
                )}
                style={{
                  borderColor: isSelected ? meta.color : "#E0E0E0",
                  backgroundColor: isSelected ? `${meta.color}15` : "#FFFFFF",
                  color: isSelected ? "#1A1A1A" : "#7F7F7F",
                }}
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: meta.gradient || meta.color, color: "#FFFFFF" }}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs truncate max-w-full" title={getAccountLabel(item)}>
                  {getAccountLabel(item)}
                </span>
                {TypeIcon ? (
                  <span className="text-[10px] flex items-center gap-0.5" style={{ color: "#B0B0B0" }}>
                    <TypeIcon className="w-2.5 h-2.5" />
                    {getAccountTypeLabel(item)}
                  </span>
                ) : (
                  <span className="text-[10px]" style={{ color: "#B0B0B0" }}>
                    {getAccountTypeLabel(item)}
                  </span>
                )}
                {isSelected && <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: meta.gradient || meta.color }} />}
                {isLoading && <Loader2 className="absolute top-2 right-2 w-4 h-4 animate-spin" style={{ color: meta.color }} />}
              </button>
            );
          }

          // Multiple connected accounts: dropdown (flat, no nesting)
          return (
            <div key={platform} className="relative">
              <button
                onClick={() => setOpenDropdown(isOpen ? null : platform)}
                className="relative w-full flex flex-col items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all duration-200 hover:opacity-90"
                style={{
                  borderColor: selectedCount > 0 ? meta.color : "#E0E0E0",
                  backgroundColor: selectedCount > 0 ? `${meta.color}15` : "#FFFFFF",
                  color: selectedCount > 0 ? "#1A1A1A" : "#7F7F7F",
                }}
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: meta.gradient || meta.color, color: "#FFFFFF" }}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs flex items-center gap-1">
                  {selectedCount > 0 ? `${selectedCount} of ${postableItems.length} selected` : `${postableItems.length} accounts`}
                  <ChevronDown className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")} />
                </span>
                {selectedCount > 0 && <div className="absolute top-2 right-2 w-2 h-2 rounded-full" style={{ background: meta.gradient || meta.color }} />}
              </button>

              {isOpen && (
                <div
                  className="absolute z-20 top-full left-0 mt-1 w-60 rounded-xl border shadow-lg py-1 animate-fade-in"
                  style={{ borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" }}
                >
                  <button
                    onClick={() => toggleAllForPlatform(items)}
                    className="w-full text-left px-3 py-2 text-xs font-medium hover:bg-gray-50"
                    style={{ color: meta.color }}
                  >
                    {postableItems.every((i) => selectedAccountIds.includes(i.id)) ? "Deselect all" : "Select all"}
                  </button>
                  <div className="border-t" style={{ borderColor: "#EEEEEE" }} />
                  {postableItems.map((item) => {
                    const isSelected = selectedAccountIds.includes(item.id);
                    const result = results[item.id];
                    const isLoading = result?.status === "loading";
                    const TypeIcon = getAccountTypeIcon(item);
                    return (
                      <label
                        key={item.id}
                        className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50"
                        style={{ color: "#1A1A1A" }}
                      >
                        <span
                          className="w-4 h-4 rounded flex items-center justify-center border shrink-0"
                          style={{
                            borderColor: isSelected ? meta.color : "#CCCCCC",
                            backgroundColor: isSelected ? meta.color : "transparent",
                          }}
                        >
                          {isSelected && <Check className="w-3 h-3" style={{ color: "#FFFFFF" }} />}
                        </span>
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={isSelected}
                          onChange={() => toggleAccount(item.id)}
                        />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="truncate text-sm">{getAccountLabel(item)}</span>
                          <span className="text-[10px] flex items-center gap-1" style={{ color: "#B0B0B0" }}>
                            {TypeIcon && <TypeIcon className="w-2.5 h-2.5" />}
                            {getAccountTypeLabel(item)}
                          </span>
                        </div>
                        {isLoading && <Loader2 className="w-3 h-3 animate-spin shrink-0" style={{ color: meta.color }} />}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Tree node for account selector dropdown ---- */

function TreeSelectNode({
  node,
  meta,
  selectedAccountIds,
  results,
  onToggle,
}: {
  node: TreeNode;
  meta: { label: string; icon: typeof Instagram; color: string; gradient?: string };
  selectedAccountIds: string[];
  results: Record<string, { status: string; error?: string }>;
  onToggle: (id: string) => void;
}) {
  const { account, children, depth } = node;
  const isLogin = account.platformName === "login";
  const TypeIcon = getAccountTypeIcon(account);

  return (
    <>
      {isLogin ? (
        /* Login node: show as header, not selectable */
        <div
          className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider"
          style={{
            color: meta.color,
            marginLeft: depth * 12,
            backgroundColor: `${meta.color}08`,
          }}
        >
          {account.platformUsername || "Login"}
        </div>
      ) : (
        /* Regular node: selectable */
        <label
          className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50"
          style={{ color: "#1A1A1A", marginLeft: depth * 12 }}
        >
          <span
            className="w-4 h-4 rounded flex items-center justify-center border shrink-0"
            style={{
              borderColor: selectedAccountIds.includes(account.id) ? meta.color : "#CCCCCC",
              backgroundColor: selectedAccountIds.includes(account.id) ? meta.color : "transparent",
            }}
          >
            {selectedAccountIds.includes(account.id) && <Check className="w-3 h-3" style={{ color: "#FFFFFF" }} />}
          </span>
          <input
            type="checkbox"
            className="hidden"
            checked={selectedAccountIds.includes(account.id)}
            onChange={() => onToggle(account.id)}
          />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="truncate text-sm">{getAccountLabel(account)}</span>
            <span className="text-[10px] flex items-center gap-1" style={{ color: "#B0B0B0" }}>
              {TypeIcon && <TypeIcon className="w-2.5 h-2.5" />}
              {getAccountTypeLabel(account)}
            </span>
          </div>
          {results[account.id]?.status === "loading" && <Loader2 className="w-3 h-3 animate-spin shrink-0" style={{ color: meta.color }} />}
        </label>
      )}
      {children.map((child) => (
        <TreeSelectNode
          key={child.account.platformUserId}
          node={child}
          meta={meta}
          selectedAccountIds={selectedAccountIds}
          results={results}
          onToggle={onToggle}
        />
      ))}
    </>
  );
}
