"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { UserRole } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface RoleGuardProps {
  allowedRoles?: UserRole[];
  requiredPermission?: string;
  children: React.ReactNode;
}

export function RoleGuard({
  allowedRoles,
  requiredPermission,
  children,
}: RoleGuardProps) {
  const router = useRouter();
  const { isLoading, isLoggedIn, user, hasRole, hasPermission } = useAuth();

  useEffect(() => {
    const hasLocalToken =
      typeof window !== "undefined" && !!localStorage.getItem("token");
    if (!isLoading && !isLoggedIn && !hasLocalToken) {
      router.push("/login");
    }
  }, [isLoading, isLoggedIn, router]);

  if (isLoading || (!isLoggedIn && typeof window !== "undefined" && !!localStorage.getItem("token"))) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-9 h-9 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) return null;

  const roleOk = !allowedRoles || allowedRoles.length === 0 || hasRole(...allowedRoles);
  const permOk = !requiredPermission || hasPermission(requiredPermission);

  if (!roleOk || !permOk) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="max-w-md w-full p-8 text-center border border-rose-500/30 bg-rose-500/5 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black text-foreground">
            Unauthorized Access (403)
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your current role (
            <span className="font-bold uppercase text-foreground">
              {user?.role || "student"}
            </span>
            ) does not have permission to view this resource.
          </p>
          <div className="pt-2">
            <Link href="/dashboard">
              <Button className="rounded-full gap-2">
                <ArrowLeft className="w-4 h-4" /> Return to Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
