"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { PenSquare } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Registration failed");
        return;
      }

      router.push("/login?registered=true");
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
          <h1 className="text-xl sm:text-2xl font-semibold" style={{ color: "#1A1A1A" }}>Create account</h1>
          <p className="text-sm mt-1" style={{ color: "#7F7F7F" }}>
            Start managing your social presence
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="name"
            name="name"
            label="Name"
            placeholder="Your name"
            required
            autoComplete="name"
          />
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
            placeholder="At least 8 characters"
            required
            autoComplete="new-password"
          />

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ color: "#7F7F7F", backgroundColor: "#F5F5F5" }}>
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Create account
          </Button>
        </form>

        <p className="text-sm text-center mt-6" style={{ color: "#7F7F7F" }}>
          Already have an account?{" "}
          <Link
            href="/login"
            className="hover:opacity-80 transition-opacity"
            style={{ color: "#7F7F7F" }}
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
