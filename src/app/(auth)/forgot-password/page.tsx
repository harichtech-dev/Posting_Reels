"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Mail, ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function ForgotPasswordPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to send OTP");
        return;
      }

      setSuccess("OTP sent to your email!");
      sessionStorage.setItem("resetEmail", email);
      window.location.href = "/verify-otp";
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
            <Mail className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Forgot Password</h1>
          <p className="text-sm mt-1" style={{ color: "#7F7F7F" }}>
            Enter your email to receive an OTP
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {error}
            </p>
          )}

          {success && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {success}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Send OTP
          </Button>
        </form>

        <p className="text-sm text-center mt-6" style={{ color: "#7F7F7F" }}>
          <Link
            href="/login"
            className="hover:opacity-80 transition-opacity inline-flex items-center gap-1"
            style={{ color: "#7F7F7F" }}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
