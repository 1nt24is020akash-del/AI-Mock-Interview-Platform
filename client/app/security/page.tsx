"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShieldCheck,
  Laptop,
  AlertTriangle,
  KeyRound,
  History,
  CheckCircle2,
  Trash2,
  Check,
  X,
} from "lucide-react";

export default function SecurityCenterPage() {
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "" });
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [updatingPw, setUpdatingPw] = useState(false);

  const loadSecurity = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get("/api/auth/security-overview");
      setOverview(data);
    } catch (err) {
      console.error("Security overview error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSecurity();
  }, []);

  const checks = useMemo(
    () => [
      { label: "8+ chars", ok: pwForm.newPassword.length >= 8 },
      { label: "Uppercase", ok: /[A-Z]/.test(pwForm.newPassword) },
      { label: "Lowercase", ok: /[a-z]/.test(pwForm.newPassword) },
      { label: "Number", ok: /[0-9]/.test(pwForm.newPassword) },
      { label: "Special", ok: /[^A-Za-z0-9]/.test(pwForm.newPassword) },
    ],
    [pwForm.newPassword]
  );

  const handleToggleSingleSession = async () => {
    if (!overview?.user) return;
    await axiosInstance.patch("/api/auth/security-preferences", {
      enforceSingleSession: !overview.user.enforceSingleSession,
    });
    loadSecurity();
  };

  const handleRevokeSession = async (sessionId: string) => {
    await axiosInstance.delete(`/api/auth/sessions/${sessionId}`);
    loadSecurity();
  };

  const handleRevokeOthers = async () => {
    await axiosInstance.post("/api/auth/sessions/revoke-others");
    loadSecurity();
  };

  const handleAckAlerts = async () => {
    await axiosInstance.post("/api/auth/alerts/acknowledge");
    loadSecurity();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setUpdatingPw(true);
    try {
      const { data } = await axiosInstance.post("/api/auth/change-password", pwForm);
      setPwMsg({ type: "ok", text: data.message });
      setPwForm({ currentPassword: "", newPassword: "" });
      loadSecurity();
    } catch (err: any) {
      setPwMsg({
        type: "err",
        text: err?.response?.data?.message || "Failed to update password.",
      });
    } finally {
      setUpdatingPw(false);
    }
  };

  return (
    <RoleGuard>
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
                <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Account Security
              </div>
              <h1 className="text-3xl font-black text-foreground">Security &amp; Sessions</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Manage active device sessions, prevent duplicate logins, inspect security alerts,
                and enforce password update policies.
              </p>
            </div>
            <Link href="/dashboard">
              <Button variant="outline" className="rounded-full text-xs">
                ← Back to Dashboard
              </Button>
            </Link>
          </div>

          {loading || !overview ? (
            <Card className="p-12 text-center text-sm text-muted-foreground">
              Loading security telemetry...
            </Card>
          ) : (
            <>
              {/* Summary Policy Row */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Email Status</span>
                  <p className="text-base font-bold mt-1 flex items-center gap-1.5 text-emerald-600">
                    <CheckCircle2 className="w-4 h-4" />
                    {overview.user.isEmailVerified ? "Verified" : "Unverified"}
                  </p>
                </Card>
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Active Sessions</span>
                  <p className="text-xl font-black mt-1">{overview.activeSessions.length}</p>
                </Card>
                <Card className="p-4 border border-border/60">
                  <span className="text-xs text-muted-foreground">Password Age</span>
                  <p className="text-xl font-black mt-1">
                    {overview.user.daysSincePasswordUpdate}d / {overview.passwordPolicy.expiryDays}d
                  </p>
                </Card>
                <Card className="p-4 border border-border/60 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground">Single-Session Lock</span>
                    <p className="text-sm font-bold mt-1">
                      {overview.user.enforceSingleSession ? "Enabled" : "Multi-device"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleToggleSingleSession}
                    className="rounded-full text-xs"
                  >
                    {overview.user.enforceSingleSession ? "Disable" : "Enable"}
                  </Button>
                </Card>
              </div>

              {/* Active Sessions & Password Policy */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 border border-border/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-primary" /> Active Sessions
                    </h2>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRevokeOthers}
                      className="rounded-full text-xs"
                    >
                      Revoke Other Devices
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {overview.activeSessions.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No active tracked sessions.</p>
                    ) : (
                      overview.activeSessions.map((s: any) => (
                        <div
                          key={s.sessionId}
                          className="p-3.5 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <strong>{s.deviceName}</strong>
                              {s.isCurrentSession && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[10px] font-bold">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className="text-muted-foreground mt-0.5">
                              IP: {s.ipAddress} • Last active:{" "}
                              {new Date(s.lastActiveAt).toLocaleString()}
                            </p>
                          </div>
                          {!s.isCurrentSession && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRevokeSession(s.sessionId)}
                              className="text-rose-600 hover:bg-rose-500/10 rounded-full"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card className="p-6 border border-border/60 space-y-4">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-primary" /> Update Password Policy
                  </h2>
                  {pwMsg && (
                    <div
                      className={`p-3 rounded-lg text-xs border ${
                        pwMsg.type === "ok"
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : "bg-destructive/10 text-destructive border-destructive/20"
                      }`}
                    >
                      {pwMsg.text}
                    </div>
                  )}
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Current Password</label>
                      <Input
                        type="password"
                        value={pwForm.currentPassword}
                        onChange={(e) =>
                          setPwForm({ ...pwForm, currentPassword: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">New Password</label>
                      <Input
                        type="password"
                        value={pwForm.newPassword}
                        onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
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
                    <Button type="submit" disabled={updatingPw} className="rounded-full text-xs">
                      {updatingPw ? "Updating..." : "Update Password"}
                    </Button>
                  </form>
                </Card>
              </div>

              {/* Security Alerts & Login History */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 border border-border/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" /> Security Alerts
                    </h2>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleAckAlerts}
                      className="rounded-full text-xs"
                    >
                      Acknowledge All
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {overview.securityAlerts.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No security alerts triggered.</p>
                    ) : (
                      overview.securityAlerts.map((a: any) => (
                        <div
                          key={a._id}
                          className={`p-3 rounded-xl border text-xs ${
                            a.severity === "CRITICAL"
                              ? "border-rose-500/30 bg-rose-500/5"
                              : "border-amber-500/30 bg-amber-500/5"
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>{a.type}</span>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(a.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-muted-foreground mt-1">{a.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card className="p-6 border border-border/60 space-y-4">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" /> Login Activity History
                  </h2>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {overview.loginHistory.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No login events recorded yet.</p>
                    ) : (
                      overview.loginHistory.map((ev: any) => (
                        <div
                          key={ev._id}
                          className="p-3 rounded-xl border border-border/50 bg-muted/20 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <strong className="text-foreground">{ev.type}</strong>
                            <p className="text-muted-foreground">
                              {ev.deviceName} • {ev.ipAddress}
                            </p>
                          </div>
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                            {new Date(ev.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </RoleGuard>
  );
}
