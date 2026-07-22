"use client";

import { useState, FormEvent, useEffect } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Lock, ArrowLeft, CheckCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function ResetPasswordPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");

  useEffect(() => {
    const storedEmail = sessionStorage.getItem("resetEmail");
    const storedOtp = sessionStorage.getItem("verifiedOtp");
    if (!storedEmail || !storedOtp) {
      window.location.href = "/forgot-password";
      return;
    }
    setEmail(storedEmail);
    setOtp(storedOtp);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const newPassword = formData.get("newPassword") as string;
    const confirmPassword = formData.get("confirmPassword") as string;

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to reset password");
        return;
      }

      sessionStorage.removeItem("resetEmail");
      sessionStorage.removeItem("verifiedOtp");
      setSuccess(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div
        className="min-h-screen min-h-[100dvh] flex items-center justify-center px-4 py-8"
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <Card className="w-full max-w-md p-6 sm:p-8">
          <div className="text-center">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: "#7F7F7F" }}>
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Password Reset!</h1>
            <p className="text-sm mt-2" style={{ color: "#7F7F7F" }}>
              Your password has been updated successfully.
            </p>
            <Link href="/login">
              <Button className="w-full mt-6" size="lg">
                Sign in with new password
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen min-h-[100dvh] flex items-center justify-center px-4 py-8"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: "#7F7F7F" }}>
            <Lock className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Reset Password</h1>
          <p className="text-sm mt-1" style={{ color: "#7F7F7F" }}>
            Enter your new password
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="newPassword"
            name="newPassword"
            type="password"
            label="New Password"
            placeholder="Enter new password"
            required
            minLength={6}
            autoComplete="new-password"
          />
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            label="Confirm Password"
            placeholder="Confirm new password"
            required
            minLength={6}
            autoComplete="new-password"
          />

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Reset Password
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
