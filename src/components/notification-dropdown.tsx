"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ShoppingBag,
  ShieldCheck,
  MessageSquare,
  Calendar,
  Info,
  Loader2,
} from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationDropdownProps {
  unreadCount: number;
  onUnreadCountChange: (count: number) => void;
  fallbackHref: string;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function getTypeStyle(type: string) {
  switch (type) {
    case "ORDER":
      return { Icon: ShoppingBag, bg: "bg-brand-50 text-brand-600" };
    case "VERIFICATION":
      return { Icon: ShieldCheck, bg: "bg-emerald-50 text-emerald-600" };
    case "ENQUIRY":
      return { Icon: MessageSquare, bg: "bg-blue-50 text-blue-600" };
    case "TRIAL_REQUEST":
      return { Icon: Calendar, bg: "bg-amber-50 text-amber-600" };
    default:
      return { Icon: Info, bg: "bg-stone-100 text-stone-600" };
  }
}

export function NotificationDropdown({
  unreadCount,
  onUnreadCountChange,
  fallbackHref,
}: NotificationDropdownProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
      onUnreadCountChange(typeof data.unreadCount === "number" ? data.unreadCount : 0);
    } catch {
      // Keep UI calm on transient errors
    } finally {
      setLoading(false);
    }
  }, [onUnreadCountChange]);

  useEffect(() => {
    if (!isOpen) return;
    fetchNotifications();

    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, fetchNotifications]);

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
        onUnreadCountChange(0);
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      onUnreadCountChange(Math.max(0, unreadCount - 1));
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      }).catch(() => {});
    }

    setIsOpen(false);
    if (item.link && item.link.startsWith("/") && !item.link.startsWith("//")) {
      router.push(item.link);
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        className={`relative p-2 rounded-xl transition-colors ${
          isOpen
            ? "bg-amber-50 text-brand-700"
            : "text-stone-500 hover:text-stone-800 hover:bg-stone-100"
        }`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-stone-200/90 shadow-floating overflow-hidden z-50 dropdown-enter"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-stone-100 bg-gradient-to-b from-amber-50/60 to-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700 disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {markingAll ? "Updating..." : "Mark all read"}
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
            {loading && items.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <Bell className="w-6 h-6 text-stone-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-stone-600">You&apos;re all caught up</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Order, trial, and kitchen updates will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const { Icon, bg } = getTypeStyle(item.type);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-amber-50/60 ${
                      !item.isRead ? "bg-brand-50/30" : "bg-white"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${bg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug truncate ${
                            !item.isRead ? "font-bold text-stone-900" : "font-semibold text-stone-700"
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="text-[10px] text-stone-400 shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0 mt-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-stone-50/80 border-t border-stone-100 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push(fallbackHref);
              }}
              className="text-[11px] font-semibold text-stone-600 hover:text-brand-600 transition-colors"
            >
              Open dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
