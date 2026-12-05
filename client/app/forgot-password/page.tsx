"use client";

import React, { useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KeyRound } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [devToken, setDevToken] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const { data } = await axiosInstance.post("/api/auth/forgot-password", {
        email: email.trim(),
      });
      setMessage(data.message);
      if (data.devResetToken) setDevToken(data.devResetToken);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not initiate password reset.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <Card className="max-w-md w-full p-8 border border-border/50 shadow-lg space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">Reset Password</h1>
          <p className="text-xs text-muted-foreground">
            Request a secure, time-limited (15-minute) password reset token
          </p>
        </div>

        {error && (
          <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
            {error}
          </div>
        )}

        {message && (
          <div className="p-3.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs border border-emerald-500/20 space-y-2">
            <p>{message}</p>
            {devToken && (
              <div className="pt-1 space-y-2">
                <p className="font-semibold">Reset Token:</p>
                <code className="block p-2 rounded bg-background border text-[11px] break-all">
                  {devToken}
                </code>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="inline-block text-primary font-bold underline"
                >
                  Continue to Set New Password →
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Account Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full rounded-full">
            {loading ? "Generating Token..." : "Send Reset Token"}
          </Button>
        </form>

        <div className="text-center text-xs">
          <Link href="/login" className="text-primary font-semibold hover:underline">
            ← Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}
