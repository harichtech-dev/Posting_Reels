"use client";

import { useState, FormEvent, useEffect } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { PenSquare } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState("/dashboard");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cb = params.get("callbackUrl");
    // If callbackUrl is /onboarding/* or /dashboard/*, use it
    // Otherwise redirect to onboarding (middleware will skip if already done)
    if (cb && (cb.startsWith("/onboarding") || cb.startsWith("/dashboard"))) {
      setCallbackUrl(cb);
    }
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      const { signIn } = await import("next-auth/react");
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password");
        return;
      }

      // Always go to onboarding first — middleware skips if already done
      window.location.href = callbackUrl || "/onboarding/plan-selection";
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen min-h-[100dvh] flex items-center justify-center px-4 py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: "#7F7F7F" }}>
            <PenSquare className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Welcome back</h1>
          <p className="text-sm mt-1" style={{ color: "#7F7F7F" }}>
            Sign in to manage your platforms
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="email"
            name="email"
            type="email"
            label="Email"
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            placeholder="Enter your password"
            required
            autoComplete="current-password"
          />

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm hover:opacity-80 transition-opacity"
              style={{ color: "#7F7F7F" }}
            >
              Forgot Password?
            </Link>
          </div>

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Sign in
          </Button>
        </form>

        <p className="text-sm text-center mt-6" style={{ color: "#7F7F7F" }}>
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="hover:opacity-80 transition-opacity"
            style={{ color: "#7F7F7F" }}
          >
            Sign up
          </Link>
        </p>
      </Card>
    </div>
  );
}
