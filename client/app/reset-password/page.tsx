"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import axiosInstance from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check, ShieldCheck, X } from "lucide-react";

function ResetForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const checks = useMemo(
    () => [
      { label: "8+ chars", ok: newPassword.length >= 8 },
      { label: "Uppercase", ok: /[A-Z]/.test(newPassword) },
      { label: "Lowercase", ok: /[a-z]/.test(newPassword) },
      { label: "Number", ok: /[0-9]/.test(newPassword) },
      { label: "Special char", ok: /[^A-Za-z0-9]/.test(newPassword) },
    ],
    [newPassword]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await axiosInstance.post("/api/auth/reset-password", {
        token: token.trim(),
        newPassword,
      });
      setDone(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="max-w-md w-full p-8 border border-border/50 shadow-lg space-y-5">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold">Set New Password</h1>
        <p className="text-xs text-muted-foreground">
          Enter your reset token and choose a strong new password
        </p>
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
          {error}
        </div>
      )}

      {done ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-3">
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            Password reset complete! All previous sessions were revoked.
          </p>
          <Link href="/login">
            <Button className="rounded-full w-full">Sign In with New Password →</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Reset Token</label>
            <Input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">New Password</label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {checks.map((c) => (
                <span
                  key={c.label}
                  className={`text-[10px] inline-flex items-center gap-1 ${
                    c.ok ? "text-emerald-600 font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {c.ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                  {c.label}
                </span>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={loading} className="w-full rounded-full">
            {loading ? "Updating Password..." : "Reset Password"}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
