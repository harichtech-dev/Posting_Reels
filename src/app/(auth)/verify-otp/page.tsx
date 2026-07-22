"use client";

import { useState, FormEvent, useEffect } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function VerifyOtpPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    const storedEmail = sessionStorage.getItem("resetEmail");
    if (!storedEmail) {
      window.location.href = "/forgot-password";
      return;
    }
    setEmail(storedEmail);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const otp = formData.get("otp") as string;

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid OTP");
        return;
      }

      sessionStorage.setItem("verifiedOtp", otp);
      window.location.href = "/reset-password";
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
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Verify OTP</h1>
          <p className="text-sm mt-1" style={{ color: "#7F7F7F" }}>
            Enter the 6-digit code sent to {email}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="otp"
            name="otp"
            type="text"
            label="OTP"
            placeholder="Enter 6-digit OTP"
            required
            maxLength={6}
            pattern="[0-9]{6}"
            inputMode="numeric"
            autoComplete="one-time-code"
          />

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Verify OTP
          </Button>
        </form>

        <p className="text-sm text-center mt-6" style={{ color: "#7F7F7F" }}>
          <Link
            href="/forgot-password"
            className="hover:opacity-80 transition-opacity inline-flex items-center gap-1"
            style={{ color: "#7F7F7F" }}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Forgot Password
          </Link>
        </p>
      </Card>
    </div>
  );
}
