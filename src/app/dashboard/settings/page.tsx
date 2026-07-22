"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import toast from "react-hot-toast";
import {
  Twitter, Instagram, Facebook, Linkedin, Youtube,
  CheckCircle, XCircle, Loader2,
} from "lucide-react";

type Platform = "twitter" | "instagram" | "facebook" | "linkedin" | "youtube";

interface PlatformConfig {
  id: Platform;
  label: string;
  icon: any;
  gradient: string;
  color: string;
  // Instagram connects automatically as a side-effect of the Facebook OAuth
  // flow (it rides on the same Page token), so it has no direct auth route.
  authRoute?: string;
  note?: string;
}

const platformConfigs: PlatformConfig[] = [
  {
    id: "facebook",
    label: "Facebook",
    icon: Facebook,
    gradient: "linear-gradient(135deg, #1877F2, #0d5fd4)",
    color: "#1877F2",
    authRoute: "/api/auth/facebook",
  },
  {
    id: "instagram",
    label: "Instagram",
    icon: Instagram,
    gradient: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
    color: "#dc2743",
    authRoute: "/api/auth/facebook",
    note: "Facebook Page se linked Instagram Business account tumhare Facebook connect ke saath khud connect ho jaayega.",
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
  not_configured: "Ye platform abhi App ID/Secret ke saath configure nahi hai. .env.local check karo.",
  cancelled: "Connection cancel kar diya gaya.",
  missing_code: "Authorization code nahi mila. Dubara try karo.",
  state_mismatch: "Security check fail hua. Dubara try karo.",
  session_expired: "Session expire ho gaya. Login karke dubara try karo.",
  token_exchange: "Platform se token nahi mil paaya. Dubara try karo.",
  user_not_found: "User nahi mila.",
  no_facebook_page: "Tumhare Facebook account se koi Page nahi mila.",
  server_error: "Kuch galat ho gaya. Thodi der me try karo.",
};

function SettingsPageInner() {
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [connectedPlatforms, setConnectedPlatforms] = useState<Record<Platform, boolean>>({
    twitter: false, instagram: false, facebook: false, linkedin: false, youtube: false,
  });
  const [platformUsernames, setPlatformUsernames] = useState<Record<Platform, string>>({
    twitter: "", instagram: "", facebook: "", linkedin: "", youtube: "",
  });
  const [connecting, setConnecting] = useState<Platform | null>(null);
  const [disconnecting, setDisconnecting] = useState<Platform | null>(null);

  const fetchAccounts = () => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((data) => {
        const connected: Record<Platform, boolean> = {
          twitter: false, instagram: false, facebook: false, linkedin: false, youtube: false,
        };
        const usernames: Record<Platform, string> = {
          twitter: "", instagram: "", facebook: "", linkedin: "", youtube: "",
        };
        for (const acct of data.accounts ?? []) {
          if (acct.isConnected) {
            connected[acct.platform as Platform] = true;
            usernames[acct.platform as Platform] = acct.platformUsername || "";
          }
        }
        setConnectedPlatforms(connected);
        setPlatformUsernames(usernames);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  // Show a toast for the redirect result coming back from /api/auth/{platform}/callback
  useEffect(() => {
    const connected = searchParams.get("connected");
    const error = searchParams.get("error");

    if (connected) {
      connected.split(",").forEach((p) => toast.success(`${p} connected!`));
      window.history.replaceState({}, "", "/dashboard/settings");
      fetchAccounts();
    }
    if (error) {
      toast.error(ERROR_MESSAGES[error] ?? "Connect nahi ho paaya, dubara try karo.");
      window.history.replaceState({}, "", "/dashboard/settings");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleConnect = (config: PlatformConfig) => {
    if (!config.authRoute) return;
    setConnecting(config.id);
    // Full page redirect into the platform's OAuth consent screen.
    // The platform redirects back to our callback route, which saves the
    // account and sends the browser back here with ?connected=<platform>.
    window.location.href = config.authRoute;
  };

  const handleDisconnect = async (platform: Platform) => {
    setDisconnecting(platform);
    try {
      const res = await fetch("/api/accounts/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      toast.success(`${platform} disconnected`);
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
      {platformConfigs.map((config) => {
        const Icon = config.icon;
        const isConnected = connectedPlatforms[config.id];
        const isConnecting = connecting === config.id;
        const isDisconnecting = disconnecting === config.id;
        const username = platformUsernames[config.id];

        return (
          <div
            key={config.id}
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" }}
          >
            <div
              className="flex items-center gap-3 px-4 py-3"
              style={{ background: config.gradient, color: "#FFFFFF" }}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium flex-1 text-sm">{config.label}</span>
              {isConnected && <CheckCircle className="w-4 h-4" />}
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                {isConnected ? (
                  <>
                    <p className="text-sm font-medium" style={{ color: "#1A1A1A" }}>
                      ✅ Connected
                    </p>
                    {username && (
                      <p className="text-xs mt-0.5" style={{ color: "#7F7F7F" }}>{username}</p>
                    )}
                  </>
                ) : (
                  <p className="text-sm" style={{ color: "#7F7F7F" }}>
                    {config.note ?? `Ek click me apna ${config.label} account connect karo.`}
                  </p>
                )}
              </div>

              <div className="flex gap-2 items-center shrink-0">
                {isConnected && config.authRoute && (
                  <button
                    onClick={() => handleDisconnect(config.id)}
                    disabled={isDisconnecting}
                    className="p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                    title="Disconnect"
                  >
                    {isDisconnecting ? (
                      <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#7F7F7F" }} />
                    ) : (
                      <XCircle className="w-4 h-4" style={{ color: "#EF4444" }} />
                    )}
                  </button>
                )}

                {config.authRoute && (
                  <Button
                    onClick={() => handleConnect(config)}
                    disabled={isConnecting}
                    loading={isConnecting}
                    style={{ background: config.color, color: "#FFFFFF" }}
                  >
                    {isConnecting ? "Redirecting..." : isConnected ? "Reconnect" : "Connect"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

import { Suspense } from "react";

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsPageInner />
    </Suspense>
  );
}
