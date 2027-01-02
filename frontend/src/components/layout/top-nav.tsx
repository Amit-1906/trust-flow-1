"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  Menu,
  Search,
  Settings,
  User,
} from "lucide-react";
import { NAV_ITEMS } from "@/config/navigation";
import { DEMO_NOTIFICATIONS, DEMO_PROJECTS } from "@/data/demo-data";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface SearchProjectRow {
  id: string;
  title: string;
  status: string;
}

export function TopNav({ onOpenMobileMenu }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Live notifications (signed-in users) with a labeled demo fallback only
  // when Supabase itself is not configured in this build.
  const supabaseReady = isSupabaseConfigured();
  const [liveNotifications, setLiveNotifications] = useState<
    NotificationRow[] | null
  >(null);

  useEffect(() => {
    if (!supabaseReady) {
      setLiveNotifications(null);
      return;
    }
    if (!user) {
      setLiveNotifications([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      if (!supabase) return;
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, is_read, created_at")
        .eq("user_id", profile?.id ?? "")
        .order("created_at", { ascending: false })
        .limit(10);
      if (cancelled) return;
      if (error) {
        console.error("[top-nav] notifications query failed:", error);
        setLiveNotifications([]);
        return;
      }
      setLiveNotifications((data as NotificationRow[]) || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabaseReady, user, profile?.id]);

  // Real project search across the live database (loaded lazily on first open).
  const [liveProjects, setLiveProjects] = useState<SearchProjectRow[] | null>(
    null
  );
  const loadSearchProjects = useCallback(async () => {
    if (!supabaseReady || liveProjects !== null) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("projects")
      .select("id, title, status")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      console.error("[top-nav] project search failed:", error);
      setLiveProjects([]);
      return;
    }
    setLiveProjects((data as SearchProjectRow[]) || []);
  }, [supabaseReady, liveProjects]);

  const currentNav =
    NAV_ITEMS.find(
      (item) =>
        pathname === item.href ||
        (item.href !== "/dashboard" && pathname.startsWith(item.href))
    ) || NAV_ITEMS[0];

  const notifications: NotificationRow[] = supabaseReady
    ? liveNotifications || []
    : DEMO_NOTIFICATIONS.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        is_read: n.read,
        created_at: n.timestamp,
      }));
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const searchProjects: SearchProjectRow[] = supabaseReady
    ? liveProjects || []
    : DEMO_PROJECTS.map((p) => ({
        id: p.id,
        title: p.name,
        status: p.riskLevel,
      }));
  const filteredProjects = searchProjects.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredRoutes = NAV_ITEMS.filter((n) =>
    n.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const initials = profile?.full_name
    ? profile.full_name
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase())
        .slice(0, 2)
        .join("")
    : user?.email
    ? user.email.charAt(0).toUpperCase()
    : "GT";
  const displayName = profile?.full_name || user?.email || "Guest Tester";
  const sessionLabel = profile
    ? `${profile.role} session`
    : "Public test session (anonymous)";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#080D18]/85 px-4 lg:px-6 backdrop-blur-md">
        {/* Left: Mobile Menu + Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden rounded-lg p-2 text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC] cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex flex-col min-w-0">
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
              <Link href="/dashboard" className="hover:text-[#F1F5FC]">
                TRUSTFLOW X
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-[#35D6F2] truncate">{currentNav.title}</span>
            </div>
            <h1 className="text-sm sm:text-base font-semibold text-[#F1F5FC] truncate">
              {currentNav.title}
            </h1>
          </div>
        </div>

        {/* Right: Search, Notifications, Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              setSearchOpen(true);
              loadSearchProjects();
            }}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111C30]/80 px-3 py-1.5 text-xs text-[#94A3B8] hover:border-[#35D6F2]/40 hover:text-[#F1F5FC] transition-colors cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Search projects or modules...</span>
            <kbd className="hidden lg:inline rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-[#94A3B8]">
              ⌘K
            </kbd>
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                setProfileOpen(false);
              }}
              className="relative rounded-lg border border-white/10 bg-[#111C30]/80 p-2 text-[#94A3B8] hover:border-[#35D6F2]/40 hover:text-[#F1F5FC] transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#35D6F2]" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl border border-white/10 bg-[#0D1424] p-3 shadow-2xl z-40">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#F1F5FC]">
                    Notifications
                    {!supabaseReady && (
                      <span className="ml-1 text-[10px] text-[#94A3B8]">(demo)</span>
                    )}
                  </span>
                  <Badge variant="cyan">{unreadCount} unread</Badge>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-1 py-3 text-xs text-[#94A3B8]">
                      {user
                        ? "No notifications yet — project updates, approvals, and risk alerts will appear here."
                        : "Sign in to receive project notifications (anonymous public-test sessions have no inbox)."}
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "rounded-lg p-2.5 text-xs border transition-colors",
                          n.is_read
                            ? "border-transparent bg-white/[0.02] text-[#94A3B8]"
                            : "border-white/10 bg-[#111C30] text-[#F1F5FC]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{n.title}</span>
                          {!supabaseReady && n.created_at && (
                            <span className="text-[10px] text-[#94A3B8] shrink-0">
                              {n.created_at}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-[#94A3B8]">
                          {n.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative">
            <button
              onClick={() => {
                setProfileOpen(!profileOpen);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111C30]/80 px-2.5 py-1.5 text-xs text-[#F1F5FC] hover:border-[#35D6F2]/40 transition-colors cursor-pointer"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#35D6F2]/15 text-[11px] font-semibold text-[#35D6F2]">
                {initials}
              </div>
              <span className="hidden sm:inline font-medium">{displayName}</span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-white/10 bg-[#0D1424] p-2 shadow-2xl z-40">
                <div className="px-2.5 py-2 border-b border-white/[0.08] mb-1">
                  <p className="text-xs font-medium text-[#F1F5FC] truncate">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">{sessionLabel}</p>
                </div>
                {user ? (
                  <>
                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC]"
                    >
                      <User className="h-3.5 w-3.5" />
                      Profile & Workspace
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC]"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Account Settings
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC]"
                  >
                    <User className="h-3.5 w-3.5" />
                    Sign in to your workspace
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Intelligence Search"
        description="Search across your live projects and TRUSTFLOW X modules."
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type a project name or module..."
              className="w-full rounded-lg border border-white/10 bg-[#111C30] py-2 pl-9 pr-3 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8] focus:border-[#35D6F2]/50 focus:outline-none"
            />
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Modules
              </p>
              <div className="space-y-1">
                {filteredRoutes.slice(0, 5).map((route) => {
                  const Icon = route.icon;
                  return (
                    <button
                      key={route.href}
                      onClick={() => {
                        router.push(route.href);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#F1F5FC] hover:bg-white/5 cursor-pointer"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#35D6F2]" />
                      <span>{route.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Projects{!supabaseReady && " (demo)"}
              </p>
              <div className="space-y-1">
                {filteredProjects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => {
                      router.push("/projects");
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-[#F1F5FC] hover:bg-white/5 cursor-pointer"
                  >
                    <p className="font-medium">{project.title}</p>
                    <Badge variant={project.status === "Active" ? "healthy" : "cyan"}>
                      {project.status}
                    </Badge>
                  </button>
                ))}
                {filteredProjects.length === 0 && (
                  <p className="px-3 py-2 text-xs text-[#94A3B8]">
                    {supabaseReady
                      ? "No matching projects in the live database."
                      : "No matching demo projects found."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
