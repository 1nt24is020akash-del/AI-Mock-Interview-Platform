"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";

export function Navbar() {
  const pathname = usePathname();
  const { isLoggedIn, user, logout, hasRole, hasPermission } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const isActive = (path: string) =>
    pathname === path || (path !== "/" && pathname?.startsWith(path));

  const initial = user?.name?.charAt(0).toUpperCase() ?? "U";
  const firstName = user?.name?.split(" ")[0] ?? "there";
  const roleLabel = (user?.role || "student").toUpperCase();

  const navLinks = isLoggedIn
    ? [
        { href: "/dashboard", label: "Dashboard", icon: "⚡", show: true },
        {
          href: "/practice",
          label: "Interview",
          icon: "🎯",
          show: hasPermission("interview:create") || !user?.permissions,
        },
        {
          href: "/recruiter",
          label: "Recruiter Sim",
          icon: "🏢",
          show: hasPermission("recruiter:simulate") || !user?.permissions,
        },
        {
          href: "/arena",
          label: "Peer Arena",
          icon: "⚔️",
          show: hasPermission("arena:compete") || !user?.permissions,
        },
        {
          href: "/readiness",
          label: "Readiness",
          icon: "📈",
          show: hasPermission("readiness:read") || !user?.permissions,
        },
        {
          href: "/mentor",
          label: "Mentor Hub",
          icon: "🎓",
          show: hasRole("mentor", "admin") || hasPermission("mentor:review_students"),
        },
        {
          href: "/admin",
          label: "Admin",
          icon: "🛡️",
          show: hasRole("admin") || hasPermission("admin:manage_users"),
        },
        { href: "/security", label: "Security", icon: "🔐", show: true },
      ].filter((l) => l.show)
    : [
        { href: "/#features", label: "Features", icon: "✨" },
        { href: "/#how-it-works", label: "How It Works", icon: "🔍" },
        { href: "/#domains", label: "Domains", icon: "🧩" },
      ];

  const mobileLinks = isLoggedIn
    ? [
        ...navLinks,
        { href: "/dashboard?tab=resume", label: "Resume", icon: "📄", show: true },
        { href: "/readiness#skills", label: "Skill Assessment", icon: "💻", show: true },
        { href: "/progress-history", label: "Progress History", icon: "📈", show: true },
        { href: "/history", label: "Reports", icon: "📊", show: true },
      ]
    : navLinks;

  return (
    <nav
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? "bg-background/85 backdrop-blur-xl border-b border-border/60 shadow-sm"
          : "bg-background/70 backdrop-blur-md border-b border-border/40"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-2">
          <Link href="/" className="flex items-center gap-2.5 group flex-shrink-0">
            <div className="relative w-9 h-9">
              <div className="absolute inset-0 bg-gradient-to-br from-primary to-accent rounded-xl rotate-6 opacity-40 group-hover:rotate-12 transition-transform duration-300" />
              <div className="relative w-9 h-9 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center shadow-md">
                <span className="text-white font-black text-sm tracking-tight">AI</span>
              </div>
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-base font-black bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent tracking-tight">
                MockInterview
              </span>
              <span className="text-[10px] text-muted-foreground font-medium tracking-widest uppercase">
                AI Powered
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-0.5 overflow-x-auto">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href}>
                <button
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 whitespace-nowrap ${
                    isActive(link.href)
                      ? "text-primary bg-primary/10 font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span>{link.icon}</span>
                    {link.label}
                  </span>
                </button>
              </Link>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 flex-shrink-0">
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-2 bg-muted/50 border border-border/60 rounded-full pl-1.5 pr-3 py-1">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-[10px] font-black">{initial}</span>
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">
                    Hi, <span className="text-foreground font-semibold">{firstName}</span>
                  </span>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
                    {roleLabel}
                  </span>
                </div>

                <Button
                  onClick={logout}
                  variant="outline"
                  size="sm"
                  className="rounded-full text-xs border-border/60 hover:border-destructive/50 hover:text-destructive hover:bg-destructive/5"
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="rounded-full text-xs">
                    Login
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    className="rounded-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white shadow-md font-semibold text-xs"
                  >
                    Get Started →
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden relative w-9 h-9 flex flex-col items-center justify-center gap-1.5 rounded-xl hover:bg-muted/50"
            aria-label="Toggle menu"
          >
            <span
              className={`block h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 origin-center ${mobileOpen ? "rotate-45 translate-y-2" : ""}`}
            />
            <span
              className={`block h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 ${mobileOpen ? "opacity-0 scale-x-0" : ""}`}
            />
            <span
              className={`block h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 origin-center ${mobileOpen ? "-rotate-45 -translate-y-2" : ""}`}
            />
          </button>
        </div>
      </div>

      <div
        className={`lg:hidden overflow-hidden transition-all duration-300 ease-in-out ${
          mobileOpen ? "max-h-screen opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-background/95 backdrop-blur-xl border-t border-border/50 px-4 py-4 space-y-1">
          {mobileLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              <div
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors ${
                  isActive(link.href)
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <span>{link.icon}</span>
                <span className="text-sm">{link.label}</span>
              </div>
            </Link>
          ))}

          <div className="h-px bg-border/50 my-3" />

          {isLoggedIn ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-3 py-1">
                <span className="text-xs font-semibold text-foreground">
                  {user?.name} ({roleLabel})
                </span>
              </div>
              <Button
                onClick={logout}
                variant="outline"
                className="w-full rounded-xl border-border/60 hover:text-destructive"
              >
                Logout
              </Button>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <Link href="/login" className="block">
                <Button variant="outline" className="w-full rounded-xl">
                  Login
                </Button>
              </Link>
              <Link href="/register" className="block">
                <Button className="w-full rounded-xl bg-gradient-to-r from-primary to-accent text-white font-semibold">
                  Get Started Free →
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
