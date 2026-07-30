"use client";

import { Suspense, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PlatformConnect } from "@/components/settings/PlatformConnect";
import { ArrowRight, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

function ConnectAccountsInner() {
  const router = useRouter();
  const [accountCount, setAccountCount] = useState(0);
  const [completing, setCompleting] = useState(false);

  const handleComplete = useCallback(async () => {
    setCompleting(true);
    try {
      const res = await fetch("/api/onboarding/complete", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to continue");
        return;
      }

      router.push("/dashboard");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setCompleting(false);
    }
  }, [router]);

  const handleSkip = useCallback(async () => {
    setCompleting(true);
    try {
      const res = await fetch("/api/onboarding/complete", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to continue");
        return;
      }

      router.push("/dashboard");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setCompleting(false);
    }
  }, [router]);

  return (
    <div
      className="min-h-screen min-h-[100dvh] flex items-center justify-center px-4 py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="w-full max-w-2xl space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: "#1A1A1A" }}>
            Connect your accounts
          </h1>
          <p className="text-sm" style={{ color: "#7F7F7F" }}>
            Link at least one social media account to get started.
          </p>
        </div>

        <Card className="p-5 sm:p-6">
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#7F7F7F" }} />
              </div>
            }
          >
            <PlatformConnect onAccountCountChange={setAccountCount} />
          </Suspense>
        </Card>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            onClick={handleSkip}
            disabled={completing}
            className="text-sm hover:opacity-80 transition-opacity"
            style={{ color: "#7F7F7F" }}
          >
            Skip for now
          </button>

          <Button
            onClick={handleComplete}
            disabled={accountCount === 0}
            loading={completing}
          >
            {accountCount === 0 ? (
              "Connect at least one account"
            ) : (
              <>
                Continue to dashboard
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ConnectAccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20" style={{ backgroundColor: "#FFFFFF" }}>
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#7F7F7F" }} />
        </div>
      }
    >
      <ConnectAccountsInner />
    </Suspense>
  );
}
