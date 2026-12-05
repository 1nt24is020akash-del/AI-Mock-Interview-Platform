"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { UserRole } from "@/lib/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { Check, Mail, ShieldCheck, X } from "lucide-react";

function evaluateStrength(password: string) {
  const checks = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Lowercase letter", ok: /[a-z]/.test(password) },
    { label: "Number (0-9)", ok: /[0-9]/.test(password) },
    { label: "Special character", ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const score = Math.round((passed / checks.length) * 100);
  return { checks, score, isValid: passed === checks.length };
}

export default function RegisterPage() {
  const router = useRouter();
  const { register, verifyEmail, resendVerification, isLoading, isLoggedIn } = useAuth();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "student" as UserRole,
  });
  const [error, setError] = useState("");

  // Email verification step state
  const [verificationPending, setVerificationPending] = useState<{
    email: string;
    devCode?: string;
  } | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [verifyMsg, setVerifyMsg] = useState("");

  const strength = useMemo(() => evaluateStrength(formData.password), [formData.password]);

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
    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setError("Please fill in all fields.");
      return;
    }
    if (!strength.isValid) {
      setError("Please meet all password strength requirements before continuing.");
      return;
    }

    try {
      const res = await register(
        formData.name.trim(),
        formData.email.trim(),
        formData.password,
        formData.role
      );
      if (res.requiresVerification && res.email) {
        setVerificationPending({
          email: res.email,
          devCode: res.devVerificationCode,
        });
        if (res.devVerificationCode) {
          setOtpCode(res.devVerificationCode);
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Failed to create account. Please try again."
      );
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationPending) return;
    setError("");
    setVerifyMsg("");
    try {
      await verifyEmail({ email: verificationPending.email, code: otpCode.trim() });
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid or expired verification code.");
    }
  };

  const handleResend = async () => {
    if (!verificationPending) return;
    setError("");
    try {
      const res = await resendVerification(verificationPending.email);
      setVerificationPending({
        email: verificationPending.email,
        devCode: res.devVerificationCode,
      });
      if (res.devVerificationCode) setOtpCode(res.devVerificationCode);
      setVerifyMsg("A fresh 6-digit verification code has been generated.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not resend code.");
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
          {verificationPending ? (
            <div className="space-y-5">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <Mail className="w-6 h-6" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Verify Your Email</h1>
                <p className="text-xs text-muted-foreground">
                  Enter the 6-digit verification code sent to{" "}
                  <strong className="text-foreground">{verificationPending.email}</strong>
                </p>
              </div>

              {verificationPending.devCode && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-center">
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    Demo Verification Code:
                  </span>{" "}
                  <code className="font-mono font-bold text-sm">{verificationPending.devCode}</code>
                </div>
              )}

              {error && (
                <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
                  {error}
                </div>
              )}
              {verifyMsg && (
                <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-lg text-xs border border-emerald-500/20">
                  {verifyMsg}
                </div>
              )}

              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    6-Digit Verification Code
                  </label>
                  <Input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    required
                    className="text-center font-mono text-lg tracking-widest"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold"
                >
                  {isLoading ? "Verifying..." : "Verify & Continue →"}
                </Button>
              </form>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={handleResend}
                  className="text-primary hover:underline font-medium"
                >
                  Resend Code
                </button>
                <button
                  type="button"
                  onClick={() => setVerificationPending(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Back to Register
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-3xl font-bold text-foreground mb-1 text-center">
                  Get Started
                </h1>
                <p className="text-center text-sm text-muted-foreground">
                  Create your enterprise-secured account
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="name" className="block text-xs font-semibold mb-1.5">
                    Full Name
                  </label>
                  <Input
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Akash Sharma"
                    required
                    className="rounded-lg"
                  />
                </div>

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
                  <label className="block text-xs font-semibold mb-1.5">
                    Account Role (RBAC)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "student", label: "Student" },
                        { id: "mentor", label: "Mentor" },
                        { id: "admin", label: "Admin" },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, role: r.id })}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                          formData.role === r.id
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/40"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold mb-1.5">
                    Password
                  </label>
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

                  {formData.password.length > 0 && (
                    <div className="mt-2.5 p-3 rounded-xl bg-muted/40 border border-border/60 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-primary" /> Password Strength
                        </span>
                        <span
                          className={`font-bold ${
                            strength.score === 100
                              ? "text-emerald-600"
                              : strength.score >= 60
                                ? "text-amber-600"
                                : "text-rose-600"
                          }`}
                        >
                          {strength.score}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            strength.score === 100
                              ? "bg-emerald-500"
                              : strength.score >= 60
                                ? "bg-amber-500"
                                : "bg-rose-500"
                          }`}
                          style={{ width: `${strength.score}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1 pt-0.5">
                        {strength.checks.map((c) => (
                          <span
                            key={c.label}
                            className={`text-[10px] flex items-center gap-1 ${
                              c.ok ? "text-emerald-600 font-medium" : "text-muted-foreground"
                            }`}
                          >
                            {c.ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            {c.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold rounded-full py-2 mt-2"
                >
                  {isLoading ? "Creating Account..." : "Sign Up & Verify Email"}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">Already have an account? </span>
                <Link href="/login" className="text-primary font-semibold hover:underline">
                  Sign in
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
