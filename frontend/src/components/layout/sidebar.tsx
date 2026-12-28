"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Shield,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "@/config/navigation";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D1424] border-r border-white/[0.08]">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.08]">
        <Link
          href="/"
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={onCloseMobile}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#35D6F2] to-[#8875FF] text-[#080D18] shadow-[0_0_16px_rgba(53,214,242,0.25)]">
            <Shield className="h-4 w-4 stroke-[2.5]" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-wider text-[#F1F5FC]">
                TRUSTFLOW <span className="text-[#35D6F2]">X</span>
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest text-[#94A3B8]">
                Intelligence
              </span>
            </div>
          )}
        </Link>

        {/* Desktop collapse button */}
        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC] transition-colors cursor-pointer"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        {/* Mobile close button */}
        <button
          onClick={onCloseMobile}
          className="lg:hidden flex h-7 w-7 items-center justify-center rounded-md text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={collapsed ? item.title : undefined}
              className={cn(
                "group flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150",
                isActive
                  ? "bg-[#35D6F2]/10 text-[#35D6F2] border border-[#35D6F2]/20"
                  : "text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F1F5FC] border border-transparent"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-[#35D6F2]"
                      : "text-[#94A3B8] group-hover:text-[#F1F5FC]"
                  )}
                />
                {!collapsed && (
                  <span className="truncate">{item.title}</span>
                )}
              </div>
              {!collapsed && item.badge && (
                <span className="ml-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500/20 px-1.5 text-[10px] font-semibold text-rose-400">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Profile Area */}
      <div className="border-t border-white/[0.08] p-3">
        <Link
          href="/settings"
          onClick={onCloseMobile}
          className={cn(
            "flex items-center gap-3 rounded-lg p-2 hover:bg-white/[0.04] transition-colors",
            collapsed && "justify-center"
          )}
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111C30] border border-white/10 text-xs font-semibold text-[#35D6F2]">
            AM
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0D1424]" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#F1F5FC]">
                Alex Mercer
              </p>
              <p className="truncate text-[11px] text-[#94A3B8]">
                Demo Workspace
              </p>
            </div>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#080D18]/80 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
