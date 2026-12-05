"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Award,
  FileText,
  Code2,
  Target,
  TrendingUp,
  BarChart3,
  Sparkles,
  Building2,
  Swords,
  Shield,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface SidebarProps {
  className?: string;
}

export default function Sidebar({ className = "" }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTabParam = searchParams.get("tab");
  const { user, hasRole, hasPermission } = useAuth();

  const items = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      badge: null,
      show: true,
      isActive: pathname === "/dashboard" && activeTabParam !== "resume",
    },
    { name: "Interview", href: "/practice", icon: Award, badge: "AI", show: true },
    { name: "Recruiter Simulator", href: "/recruiter", icon: Building2, badge: "Co.", show: true },
    { name: "Peer Arena", href: "/arena", icon: Swords, badge: "Live", show: true },
    {
      name: "Resume",
      href: "/dashboard?tab=resume",
      icon: FileText,
      badge: null,
      show: true,
      isActive: pathname === "/resume" || (pathname === "/dashboard" && activeTabParam === "resume"),
    },
    {
      name: "Skill Assessment",
      href: "/readiness#skills",
      icon: Code2,
      badge: null,
      show: true,
      isActive: pathname === "/skill-assessment",
    },
    { name: "Placement Readiness", href: "/readiness", icon: Target, badge: "Core", show: true },
    { name: "Progress History", href: "/progress-history", icon: TrendingUp, badge: null, show: true },
    {
      name: "Reports",
      href: "/history",
      icon: BarChart3,
      badge: null,
      show: true,
      isActive: pathname === "/history" || pathname === "/reports",
    },
    {
      name: "Mentor Hub",
      href: "/mentor",
      icon: GraduationCap,
      badge: "Mentor",
      show: hasRole("mentor", "admin") || hasPermission("mentor:review_students"),
    },
    {
      name: "Admin Console",
      href: "/admin",
      icon: Shield,
      badge: "Admin",
      show: hasRole("admin") || hasPermission("admin:manage_users"),
    },
    { name: "Security Center", href: "/security", icon: ShieldCheck, badge: null, show: true },
  ].filter((i) => i.show);

  return (
    <aside
      className={`w-64 flex-shrink-0 bg-zinc-950/90 border-r border-zinc-800/80 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between ${className}`}
    >
      <div className="space-y-6">
        <div className="px-3 pt-2 flex items-center justify-between">
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
            Navigation Menu
          </p>
          <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-primary/20 text-primary uppercase">
            {user?.role || "student"}
          </span>
        </div>

        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive =
              typeof item.isActive === "boolean"
                ? item.isActive
                : pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? "bg-primary/15 text-primary border border-primary/30 shadow-sm shadow-primary/10 font-bold"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? "text-primary" : "text-zinc-500"}`} />
                  <span>{item.name}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? "bg-primary text-black"
                        : "bg-zinc-800 text-zinc-400 border border-zinc-700/60"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-primary/10 via-zinc-900 to-zinc-950 border border-primary/20 text-xs space-y-2 mt-6">
        <div className="flex items-center gap-1.5 text-primary font-bold text-[11px]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Placement Engine</span>
        </div>
        <p className="text-[11px] text-zinc-400 leading-snug">
          Adaptive interviews, company simulations, peer arena, and enterprise RBAC security.
        </p>
      </div>
    </aside>
  );
}
