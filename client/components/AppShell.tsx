"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";

const SIDEBAR_ROUTES = [
  "/dashboard",
  "/practice",
  "/recruiter",
  "/arena",
  "/resume",
  "/skill-assessment",
  "/readiness",
  "/progress-history",
  "/reports",
  "/history",
  "/mentor",
  "/admin",
  "/security",
];

function shouldShowSidebar(pathname: string | null): boolean {
  if (!pathname) return false;
  return SIDEBAR_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const showSidebar = shouldShowSidebar(pathname);

  if (!showSidebar) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-background text-foreground">
      <Suspense
        fallback={
          <aside className="hidden md:block w-64 flex-shrink-0 bg-zinc-950/90 border-r border-zinc-800/80" />
        }
      >
        <Sidebar className="hidden md:flex sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto" />
      </Suspense>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
