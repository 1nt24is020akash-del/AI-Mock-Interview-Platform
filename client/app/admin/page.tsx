"use client";

import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Activity, Settings, Shield, Unlock, Users } from "lucide-react";

export default function AdminConsolePage() {
  const [tab, setTab] = useState<"users" | "activity" | "settings">("users");
  const [users, setUsers] = useState<any[]>([]);
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [activity, setActivity] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = async () => {
    try {
      const [uRes, aRes, sRes] = await Promise.all([
        axiosInstance.get("/api/rbac/admin/users"),
        axiosInstance.get("/api/rbac/admin/activity"),
        axiosInstance.get("/api/rbac/admin/settings"),
      ]);
      setUsers(uRes.data.users || []);
      setAllPermissions(uRes.data.availablePermissions || []);
      setActivity(aRes.data);
      setSettings(sRes.data.settings);
    } catch (err) {
      console.error("Admin load error:", err);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRoleChange = async (userId: string, role: string) => {
    await axiosInstance.patch(`/api/rbac/admin/users/${userId}/role`, { role });
    loadAll();
  };

  const handleToggleDisable = async (userId: string, currentDisabled: boolean) => {
    await axiosInstance.patch(`/api/rbac/admin/users/${userId}/status`, {
      accountDisabled: !currentDisabled,
    });
    loadAll();
  };

  const handleUnlock = async (userId: string) => {
    await axiosInstance.patch(`/api/rbac/admin/users/${userId}/status`, { unlock: true });
    loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      await axiosInstance.put("/api/rbac/admin/settings", settings);
      await loadAll();
      alert("System settings & RBAC policies saved.");
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleRolePermission = (role: string, perm: string) => {
    if (!settings) return;
    const current = settings.rolePermissions?.[role] || [];
    const updated = current.includes(perm)
      ? current.filter((p: string) => p !== perm)
      : [...current, perm];
    setSettings({
      ...settings,
      rolePermissions: {
        ...settings.rolePermissions,
        [role]: updated,
      },
    });
  };

  return (
    <RoleGuard allowedRoles={["admin"]} requiredPermission="admin:manage_users">
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-2">
              <Shield className="w-3.5 h-3.5" /> Administrator RBAC Console
            </div>
            <h1 className="text-3xl font-black text-foreground">Platform Administration</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage user roles &amp; custom permissions, monitor live security activity, and
              configure enterprise platform policies.
            </p>
          </div>

          {activity?.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4 border border-border/60">
                <span className="text-xs text-muted-foreground">Total Users</span>
                <p className="text-2xl font-black mt-1">{activity.summary.totalUsers}</p>
              </Card>
              <Card className="p-4 border border-border/60">
                <span className="text-xs text-muted-foreground">Active Sessions</span>
                <p className="text-2xl font-black mt-1">{activity.summary.activeSessionsCount}</p>
              </Card>
              <Card className="p-4 border border-border/60">
                <span className="text-xs text-muted-foreground">Completed Interviews</span>
                <p className="text-2xl font-black mt-1">
                  {activity.summary.completedInterviewsCount}
                </p>
              </Card>
              <Card className="p-4 border border-border/60">
                <span className="text-xs text-muted-foreground">Unauthorized Alerts</span>
                <p className="text-2xl font-black mt-1 text-rose-600">
                  {activity.summary.unauthorizedCount}
                </p>
              </Card>
            </div>
          )}

          <div className="flex gap-2 border-b border-border/60">
            {(
              [
                { id: "users", label: "User & Role Management", icon: Users },
                { id: "activity", label: "Platform Activity & Audit", icon: Activity },
                { id: "settings", label: "System & RBAC Settings", icon: Settings },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 ${
                    tab === t.id
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              );
            })}
          </div>

          {tab === "users" && (
            <Card className="p-6 border border-border/60 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Verified</th>
                    <th className="py-2.5 px-3">Security State</th>
                    <th className="py-2.5 px-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className="border-b border-border/40">
                      <td className="py-3 px-3">
                        <strong className="block">{u.name}</strong>
                        <span className="text-muted-foreground">{u.email}</span>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={u.role || "student"}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                        >
                          <option value="student">student</option>
                          <option value="mentor">mentor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        {u.isEmailVerified !== false ? "Verified" : "Pending"}
                      </td>
                      <td className="py-3 px-3">
                        {u.accountDisabled ? (
                          <span className="text-rose-600 font-bold">Disabled</span>
                        ) : u.isLocked ? (
                          <span className="text-amber-600 font-bold">Locked</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Active</span>
                        )}
                      </td>
                      <td className="py-3 px-3 flex gap-2">
                        {u.isLocked && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUnlock(u._id)}
                            className="h-7 text-[11px] gap-1"
                          >
                            <Unlock className="w-3 h-3" /> Unlock
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleDisable(u._id, !!u.accountDisabled)}
                          className="h-7 text-[11px]"
                        >
                          {u.accountDisabled ? "Enable" : "Disable"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {tab === "activity" && activity && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-5 border border-border/60 space-y-3">
                <h3 className="text-sm font-bold">Security &amp; RBAC Audit Log</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {activity.securityEvents.map((ev: any) => (
                    <div key={ev._id} className="p-3 rounded-xl border border-border/50 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{ev.type}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-muted-foreground mt-1">{ev.message}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 border border-border/60 space-y-3">
                <h3 className="text-sm font-bold">Recent Platform Interviews</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {activity.recentInterviews.map((iv: any) => (
                    <div
                      key={iv._id}
                      className="p-3 rounded-xl border border-border/50 text-xs flex justify-between"
                    >
                      <div>
                        <strong>{iv.userId?.name || "Candidate"}</strong>
                        <p className="text-muted-foreground">
                          {iv.domain} • {iv.simulationMode || "standard"}
                        </p>
                      </div>
                      <span className="font-bold text-primary">{iv.score}%</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === "settings" && settings && (
            <Card className="p-6 border border-border/60 space-y-5">
              <form onSubmit={handleSaveSettings} className="space-y-5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={!!settings.enforceSingleSession}
                      onChange={(e) =>
                        setSettings({ ...settings, enforceSingleSession: e.target.checked })
                      }
                    />
                    Enforce Single Session (Prevent Duplicate Logins)
                  </label>
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={!!settings.requireEmailVerification}
                      onChange={(e) =>
                        setSettings({ ...settings, requireEmailVerification: e.target.checked })
                      }
                    />
                    Require Email Verification
                  </label>
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={!!settings.allowSelfRegistration}
                      onChange={(e) =>
                        setSettings({ ...settings, allowSelfRegistration: e.target.checked })
                      }
                    />
                    Allow Self Registration
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold mb-1">Max Failed Logins</label>
                    <Input
                      type="number"
                      value={settings.maxFailedLoginAttempts}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          maxFailedLoginAttempts: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Lockout Duration (min)</label>
                    <Input
                      type="number"
                      value={settings.lockoutDurationMinutes}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          lockoutDurationMinutes: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Password Expiry (days)</label>
                    <Input
                      type="number"
                      value={settings.passwordExpiryDays}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          passwordExpiryDays: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Default Difficulty</label>
                    <select
                      value={settings.defaultDifficulty}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultDifficulty: e.target.value })
                      }
                      className="w-full h-9 rounded-md border border-border bg-background px-3"
                    >
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                  </div>
                </div>

                {/* Dynamic Role-Permission Matrix */}
                <div className="space-y-3 pt-2 border-t border-border/60">
                  <h3 className="text-sm font-bold">Scalable Role-Permission Matrix</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-border/60 text-left">
                          <th className="py-2 pr-4">Permission</th>
                          <th className="py-2 px-3">student</th>
                          <th className="py-2 px-3">mentor</th>
                          <th className="py-2 px-3">admin</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allPermissions.map((perm) => (
                          <tr key={perm} className="border-b border-border/30">
                            <td className="py-1.5 pr-4 font-mono">{perm}</td>
                            {(["student", "mentor", "admin"] as const).map((r) => (
                              <td key={r} className="py-1.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={Boolean(settings.rolePermissions?.[r]?.includes(perm))}
                                  onChange={() => toggleRolePermission(r, perm)}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <Button type="submit" disabled={savingSettings} className="rounded-full">
                  {savingSettings ? "Saving..." : "Save System & RBAC Settings"}
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </RoleGuard>
  );
}
