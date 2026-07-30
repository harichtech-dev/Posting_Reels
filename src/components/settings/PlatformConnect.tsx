"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import toast from "react-hot-toast";
import {
  Twitter, Instagram, Facebook, Linkedin, Youtube,
  XCircle, Loader2, Plus, Building2, FileText, AlertTriangle, Info,
  Copy, Check, X, User,
} from "lucide-react";
import type { ConnectedAccount, Platform } from "@/types";

interface PlatformConfig {
  id: Platform;
  label: string;
  icon: any;
  gradient: string;
  color: string;
  authRoute?: string;
  note?: string;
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

  // Find children — anyone whose parentPageId points to an item in this list
  for (const item of items) {
    if (item.parentPageId && byUserId.has(item.parentPageId)) {
      childSet.add(item.platformUserId!);
    }
  }

  // Build recursively
  function buildNode(account: ConnectedAccount, depth: number): TreeNode {
    const children = items
      .filter((i) => i.parentPageId === account.platformUserId)
      .map((child) => buildNode(child, depth + 1));
    return { account, children, depth };
  }

  // Roots = items whose parentPageId is empty or points to nothing in this list
  for (const item of items) {
    if (!childSet.has(item.platformUserId!)) {
      // This is either a true root, or its parent is not in the list
      if (!item.parentPageId || !byUserId.has(item.parentPageId)) {
        roots.push(buildNode(item, 0));
      }
    }
  }

  // Also add items whose parent exists but wasn't classified as root
  // (handles edge cases where parent fetch failed)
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

function getAccountTypeLabel(item: ConnectedAccount): string {
  if (item.platformName === "login") return "Login";
  if (item.platform === "facebook") return "Page";
  if (item.platform === "instagram") return "Business Account";
  if (item.platform === "linkedin" && item.platformName === "organization") return "Organization";
  if (item.platform === "twitter") return "Profile";
  if (item.platform === "youtube") return "Channel";
  return "";
}

function getAccountTypeIcon(item: ConnectedAccount) {
  if (item.platformName === "login") return User;
  if (item.platform === "facebook") return FileText;
  if (item.platform === "linkedin" && item.platformName === "organization") return Building2;
  return null;
}

const platformConfigs: PlatformConfig[] = [
  {
    id: "facebook",
    label: "Facebook",
    icon: Facebook,
    gradient: "linear-gradient(135deg, #1877F2, #0d5fd4)",
    color: "#1877F2",
    authRoute: "/api/auth/facebook",
    note: "Connects every Facebook Page you manage. Has multiple Pages? They'll all show up below.",
  },
  {
    id: "instagram",
    label: "Instagram",
    icon: Instagram,
    gradient: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
    color: "#dc2743",
    authRoute: "/api/auth/facebook",
    note: "Every Instagram Business account linked to one of your Facebook Pages connects automatically.",
  },
  {
    id: "twitter",
    label: "Twitter / X",
    icon: Twitter,
    gradient: "linear-gradient(135deg, #1DA1F2, #0d8cd4)",
    color: "#1DA1F2",
    authRoute: "/api/auth/twitter",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    icon: Linkedin,
    gradient: "linear-gradient(135deg, #0A66C2, #084ea0)",
    color: "#0A66C2",
    authRoute: "/api/auth/linkedin",
    note: "Connects your personal profile. Company Pages appear if the Community Management API is enabled on your LinkedIn app.",
  },
  {
    id: "youtube",
    label: "YouTube",
    icon: Youtube,
    gradient: "linear-gradient(135deg, #FF0000, #cc0000)",
    color: "#FF0000",
    authRoute: "/api/auth/youtube",
  },
];

const ERROR_MESSAGES: Record<string, string> = {
  not_configured: "This platform is not configured yet. Please contact support.",
  cancelled: "Connection was cancelled.",
  missing_code: "Authorization code not found. Please try again.",
  state_mismatch: "Security check failed. Please try again.",
  session_expired: "Session expired. Please login again.",
  token_exchange: "Could not retrieve token from platform. Please try again.",
  user_not_found: "User not found.",
  no_facebook_page: "No Facebook Page found on your account. Create a Page on Facebook first, then try again.",
  server_error: "Something went wrong. Please try again later.",
  duplicate_key: "A duplicate connection was detected. If you're connecting a second account, run the index fix script: npx tsx scripts/fix-account-index.ts",
};

function LinkedInConnectModal({
  isOpen,
  onClose,
  appUrl,
}: {
  isOpen: boolean;
  onClose: () => void;
  appUrl: string;
}) {
  const [copied, setCopied] = useState(false);
  const connectUrl = `${appUrl}/api/auth/linkedin?add=1`;

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(connectUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement("textarea");
      el.value = connectUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [connectUrl]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={onClose} />
      <div
        className="relative w-full max-w-lg rounded-2xl border shadow-2xl animate-fade-in overflow-hidden"
        style={{ borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" }}
      >
        <div
          className="flex items-center gap-3 px-5 py-4"
          style={{ background: "linear-gradient(135deg, #0A66C2, #084ea0)", color: "#FFFFFF" }}
        >
          <Linkedin className="w-5 h-5" />
          <span className="font-semibold flex-1">Connect Another LinkedIn Account</span>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: "#FFF7ED", color: "#9A3412" }}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>LinkedIn does <strong>not</strong> support automatic account switching. Use one of the methods below.</span>
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-2" style={{ color: "#1A1A1A" }}>
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ backgroundColor: "#0A66C2", color: "#FFFFFF" }}>1</span>
              Use an Incognito / Private window (Recommended)
            </h4>
            <ol className="ml-7 space-y-1.5 text-xs" style={{ color: "#555555" }}>
              <li>1. Open a new <strong>Incognito</strong> (Chrome) or <strong>Private</strong> (Firefox/Safari) window.</li>
              <li>2. Go to the app and <strong>log in with your app account</strong> first (the OAuth callback needs your app session).</li>
              <li>3. Paste the link below into the address bar and visit it.</li>
              <li>4. Log into the <strong>different LinkedIn account</strong> when prompted.</li>
              <li>5. Approve the permissions. The new account will appear in Social Media.</li>
            </ol>
            <div className="flex items-center gap-2 mt-2">
              <div className="flex-1 rounded-lg border px-3 py-2 text-xs font-mono truncate" style={{ backgroundColor: "#F5F5F5", borderColor: "#E0E0E0", color: "#555555" }}>
                {connectUrl}
              </div>
              <button onClick={copyLink} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-all shrink-0" style={{ borderColor: copied ? "#22C55E" : "#E0E0E0", backgroundColor: copied ? "#F0FDF4" : "#FFFFFF", color: copied ? "#166534" : "#555555" }}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-2" style={{ color: "#1A1A1A" }}>
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ backgroundColor: "#0A66C2", color: "#FFFFFF" }}>2</span>
              Log out and clear cookies
            </h4>
            <ol className="ml-7 space-y-1.5 text-xs" style={{ color: "#555555" }}>
              <li>1. Go to <a href="https://www.linkedin.com/logout" target="_blank" rel="noopener noreferrer" className="underline font-medium" style={{ color: "#0A66C2" }}>linkedin.com/logout</a> and log out.</li>
              <li>2. Clear LinkedIn cookies via your browser settings.</li>
              <li>3. Come back here and click &quot;Connect another&quot; again.</li>
              <li>4. Log into the different LinkedIn account when prompted.</li>
            </ol>
          </div>
          <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: "#EFF6FF", color: "#1E40AF" }}>
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Both methods work because LinkedIn&apos;s OAuth reuses your browser&apos;s LinkedIn session cookie. Breaking that session forces LinkedIn to show the account chooser.</span>
          </div>
        </div>
        <div className="px-5 py-3 border-t flex justify-end" style={{ borderColor: "#EEEEEE" }}>
          <Button onClick={onClose} variant="secondary" size="sm">Got it</Button>
        </div>
      </div>
    </div>
  );
}

interface PlatformConnectProps {
  accountLimit?: number;
  onAccountCountChange?: (count: number) => void;
}

export function PlatformConnect({ accountLimit, onAccountCountChange }: PlatformConnectProps) {
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [connecting, setConnecting] = useState<Platform | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [showLinkedInModal, setShowLinkedInModal] = useState(false);
  const [appUrl, setAppUrl] = useState("");

  const fetchAccounts = () => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((data) => {
        const list = data.accounts ?? [];
        setAccounts(list);
        onAccountCountChange?.(list.length);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAccounts();
    setAppUrl(window.location.origin);
  }, []);

  useEffect(() => {
    const connected = searchParams.get("connected");
    const error = searchParams.get("error");
    const orgError = searchParams.get("org_error");
    const detail = searchParams.get("detail");

    if (connected) {
      connected.split(",").forEach((p) => {
        const label = p.split(" + ")[0];
        const orgInfo = p.includes("+") ? ` (${p.split(" + ")[1]})` : "";
        toast.success(`${label} connected!${orgInfo}`);
      });
      window.history.replaceState({}, "", window.location.pathname);
      fetchAccounts();
    }
    if (orgError) {
      toast.error(orgError, { duration: 8000 });
      window.history.replaceState({}, "", window.location.pathname);
    }
    if (error) {
      const baseMsg = ERROR_MESSAGES[error] ?? "Connect nahi ho paaya, dubara try karo.";
      const fullMsg = detail ? `${baseMsg}\n\n${detail}` : baseMsg;
      toast.error(fullMsg, { duration: error === "duplicate_key" ? 10000 : 6000 });
      window.history.replaceState({}, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleConnect = (config: PlatformConfig, addAnother: boolean = false) => {
    if (!config.authRoute) return;
    if (config.id === "linkedin" && addAnother) {
      setShowLinkedInModal(true);
      return;
    }
    setConnecting(config.id);
    const url = addAnother ? `${config.authRoute}?add=1` : config.authRoute;
    window.location.href = url;
  };

  const handleDisconnect = async (accountId: string) => {
    setDisconnecting(accountId);
    try {
      const res = await fetch("/api/accounts/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success("Disconnected");
      fetchAccounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to disconnect");
    } finally {
      setDisconnecting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#7F7F7F" }} />
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <LinkedInConnectModal isOpen={showLinkedInModal} onClose={() => setShowLinkedInModal(false)} appUrl={appUrl} />

      {accountLimit !== undefined && accounts.length >= accountLimit && (
        <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: "#FFF7ED", color: "#9A3412" }}>
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>You&apos;ve reached the {accounts.length} account limit for your plan. Upgrade to connect more.</span>
        </div>
      )}

      {platformConfigs.map((config) => {
        const Icon = config.icon;
        const items = accounts.filter((a) => a.platform === config.id);
        const isConnecting = connecting === config.id;
        const isInstagram = config.id === "instagram";
        const isAtLimit = accountLimit !== undefined && accounts.length >= accountLimit;

        // Build tree for nested platforms (facebook, linkedin)
        const hasNesting = items.some((i) => i.parentPageId);
        const tree = hasNesting ? buildAccountTree(items) : [];

        return (
          <div key={config.id} className="rounded-xl border overflow-hidden" style={{ borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" }}>
            <div className="flex items-center gap-3 px-4 py-3" style={{ background: config.gradient, color: "#FFFFFF" }}>
              <Icon className="w-5 h-5" />
              <span className="font-medium flex-1 text-sm">{config.label}</span>
              {/* Count only postable accounts (exclude login nodes) */}
              {items.filter((i) => i.platformName !== "login").length > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/20">
                  {items.filter((i) => i.platformName !== "login").length} connected
                </span>
              )}
            </div>
            <div className="p-4 space-y-3">
              {items.length === 0 ? (
                <p className="text-sm" style={{ color: "#7F7F7F" }}>
                  {config.note ?? `Connect your ${config.label} account with one click.`}
                </p>
              ) : hasNesting ? (
                /* Tree rendering for nested platforms */
                <div className="space-y-1">
                  {tree.map((node) => (
                    <TreeNodeRow
                      key={node.account.platformUserId}
                      node={node}
                      config={config}
                      disconnecting={disconnecting}
                      onDisconnect={handleDisconnect}
                    />
                  ))}
                </div>
              ) : (
                /* Flat rendering for non-nested platforms (twitter, youtube, instagram without fb) */
                <div className="space-y-2">
                  {items.map((item) => (
                    <FlatAccountRow
                      key={item.id}
                      item={item}
                      config={config}
                      disconnecting={disconnecting}
                      onDisconnect={handleDisconnect}
                    />
                  ))}
                </div>
              )}
              {isInstagram && items.length === 0 && (
                <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: "#FFF7ED", color: "#9A3412" }}>
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Instagram requires a Facebook Page with a linked Instagram Business account. Connect Facebook first — your Instagram accounts will appear automatically.</span>
                </div>
              )}
              {config.id === "facebook" && items.filter((i) => i.platformName !== "login").length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: "#EFF6FF", color: "#1E40AF" }}>
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Missing a Page? Go to <a href="https://www.facebook.com/settings?tab=applications" target="_blank" rel="noopener noreferrer" className="underline font-medium">facebook.com &rarr; Settings &rarr; Business Integrations</a> &rarr; find this app &rarr; Edit &rarr; add the missing Page, then click &quot;Connect another&quot; here.</span>
                </div>
              )}
              {config.authRoute && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    onClick={() => {
                      if (isAtLimit) {
                        toast.error("Your plan limit reached. Upgrade to connect more accounts.");
                        return;
                      }
                      handleConnect(config, items.length > 0);
                    }}
                    disabled={isConnecting}
                    loading={isConnecting}
                    style={{ background: config.color, color: "#FFFFFF" }}
                    className="flex-1 sm:w-auto"
                  >
                    {isConnecting ? "Redirecting..." : items.filter((i) => i.platformName !== "login").length > 0 ? <><Plus className="w-4 h-4" /> Connect another</> : "Connect"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---- Tree row (recursive) ---- */

function TreeNodeRow({
  node,
  config,
  disconnecting,
  onDisconnect,
}: {
  node: TreeNode;
  config: PlatformConfig;
  disconnecting: string | null;
  onDisconnect: (id: string) => void;
}) {
  const { account, children, depth } = node;
  const isLogin = account.platformName === "login";
  const TypeIcon = getAccountTypeIcon(account);
  const PlatformIcon = config.icon;

  return (
    <div>
      <div
        className="flex items-center justify-between gap-3 rounded-lg px-3 py-2"
        style={{
          backgroundColor: isLogin ? "#F0F0F0" : "#F7F7F7",
          marginLeft: depth * 16,
          borderLeft: depth > 0 ? `2px solid ${config.color}40` : undefined,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {account.platformAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={account.platformAvatar} alt="" className="w-6 h-6 rounded-full shrink-0" />
          ) : (
            <div className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center" style={{ background: isLogin ? "#7F7F7F" : config.gradient }}>
              {TypeIcon ? <TypeIcon className="w-3 h-3 text-white" /> : <PlatformIcon className="w-3 h-3 text-white" />}
            </div>
          )}
          <div className="flex flex-col min-w-0">
            <span className="text-sm truncate" style={{ color: "#1A1A1A", fontWeight: isLogin ? 600 : 400 }}>
              {account.platformUsername || account.platformUserId}
            </span>
            <span className="text-[10px] flex items-center gap-1" style={{ color: "#B0B0B0" }}>
              {TypeIcon && <TypeIcon className="w-2.5 h-2.5" />}
              {getAccountTypeLabel(account)}
            </span>
          </div>
        </div>
        {/* Login nodes don't have a disconnect button — they're structural */}
        {!isLogin && (
          <button onClick={() => onDisconnect(account.id)} disabled={disconnecting === account.id} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors shrink-0" title="Disconnect this account">
            {disconnecting === account.id ? (
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#7F7F7F" }} />
            ) : (
              <XCircle className="w-4 h-4" style={{ color: "#EF4444" }} />
            )}
          </button>
        )}
      </div>
      {children.map((child) => (
        <TreeNodeRow
          key={child.account.platformUserId}
          node={child}
          config={config}
          disconnecting={disconnecting}
          onDisconnect={onDisconnect}
        />
      ))}
    </div>
  );
}

/* ---- Flat row (non-nested platforms) ---- */

function FlatAccountRow({
  item,
  config,
  disconnecting,
  onDisconnect,
}: {
  item: ConnectedAccount;
  config: PlatformConfig;
  disconnecting: string | null;
  onDisconnect: (id: string) => void;
}) {
  const Icon = config.icon;
  const TypeIcon = getAccountTypeIcon(item);

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2" style={{ backgroundColor: "#F7F7F7" }}>
      <div className="flex items-center gap-2 min-w-0">
        {item.platformAvatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.platformAvatar} alt="" className="w-6 h-6 rounded-full shrink-0" />
        ) : (
          <div className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center" style={{ background: config.gradient }}>
            <Icon className="w-3 h-3 text-white" />
          </div>
        )}
        <div className="flex flex-col min-w-0">
          <span className="text-sm truncate" style={{ color: "#1A1A1A" }}>{item.platformUsername || item.platformUserId}</span>
          <span className="text-[10px] flex items-center gap-1" style={{ color: "#B0B0B0" }}>
            {TypeIcon && <TypeIcon className="w-2.5 h-2.5" />}
            {getAccountTypeLabel(item)}
          </span>
        </div>
      </div>
      <button onClick={() => onDisconnect(item.id)} disabled={disconnecting === item.id} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors shrink-0" title="Disconnect this account">
        {disconnecting === item.id ? (
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#7F7F7F" }} />
        ) : (
          <XCircle className="w-4 h-4" style={{ color: "#EF4444" }} />
        )}
      </button>
    </div>
  );
}
