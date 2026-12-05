"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { Lock, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const { login, verifyEmail, resendVerification, isLoading, isLoggedIn } = useAuth();
  const [error, setError] = useState("");
  const [verifyEmailAddr, setVerifyEmailAddr] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const [otpCode, setOtpCode] = useState("");

  useEffect(() => {
    if (isLoggedIn) {
      if (typeof window !== "undefined") {
        window.location.href = "/dashboard";
      } else {
        router.replace("/dashboard");
      }
    }
  }, [isLoggedIn, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.email.trim() || !formData.password) {
      setError("Please enter both email and password.");
      return;
    }
    try {
      await login(formData.email.trim(), formData.password);
    } catch (err: any) {
      const resp = err?.response?.data;
      if (resp?.requiresVerification) {
        setVerifyEmailAddr(resp.email || formData.email.trim());
        try {
          const resend = await resendVerification(resp.email || formData.email.trim());
          setDevCode(resend.devVerificationCode);
          if (resend.devVerificationCode) setOtpCode(resend.devVerificationCode);
        } catch {}
        return;
      }
      setError(
        resp?.message ||
          resp?.error ||
          err?.message ||
          "Invalid email or password. Please try again."
      );
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyEmailAddr) return;
    setError("");
    try {
      await verifyEmail({ email: verifyEmailAddr, code: otpCode.trim() });
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid verification code.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">AI</span>
          </div>
        </div>

        <Card className="p-8 border border-border/50 shadow-lg">
          {verifyEmailAddr ? (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <Mail className="w-8 h-8 text-primary mx-auto mb-2" />
                <h1 className="text-2xl font-bold">Email Verification Required</h1>
                <p className="text-xs text-muted-foreground">
                  Verify <strong>{verifyEmailAddr}</strong> to unlock your session.
                </p>
              </div>
              {devCode && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-center">
                  Demo Code: <code className="font-mono font-bold text-sm">{devCode}</code>
                </div>
              )}
              {error && (
                <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
                  {error}
                </div>
              )}
              <form onSubmit={handleVerify} className="space-y-4">
                <Input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="text-center font-mono text-lg tracking-widest"
                  required
                />
                <Button type="submit" disabled={isLoading} className="w-full rounded-full">
                  {isLoading ? "Verifying..." : "Verify & Sign In"}
                </Button>
              </form>
              <button
                type="button"
                onClick={() => setVerifyEmailAddr(null)}
                className="text-xs text-muted-foreground hover:text-foreground block mx-auto"
              >
                ← Back to Login
              </button>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <h1 className="text-3xl font-bold text-foreground mb-1 text-center">
                  Welcome Back
                </h1>
                <p className="text-center text-sm text-muted-foreground">
                  Sign in to continue your interview preparation
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20 flex items-start gap-2">
                  <Lock className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold mb-1.5">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="you@example.com"
                    required
                    className="rounded-lg"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="password" className="text-xs font-semibold">
                      Password
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs text-primary hover:underline font-medium"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    type="password"
                    id="password"
                    name="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="••••••••"
                    required
                    className="rounded-lg"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold rounded-full py-2 mt-2"
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">Don&apos;t have an account? </span>
                <Link href="/register" className="text-primary font-semibold hover:underline">
                  Sign up
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
