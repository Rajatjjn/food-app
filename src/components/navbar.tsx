"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  UtensilsCrossed,
  MapPin,
  Search,
  User as UserIcon,
  Menu as MenuIcon,
  X,
  LogOut,
  Shield,
  ChefHat,
  Heart,
  ShoppingBag,
  HelpCircle,
} from "lucide-react";
import { useCity } from "@/lib/city-context";
import { CitySelector } from "@/components/city-selector";
import { NotificationDropdown } from "@/components/notification-dropdown";
import { useUIFeedback } from "@/components/ui-feedback";

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { selectedCity, setSelectedCity, resetCity, availableCities } = useCity();
  const { toast, confirm } = useUIFeedback();

  const [user, setUser] = useState<any>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch session & unread notification count in parallel on route change
  useEffect(() => {
    let active = true;

    const loadSessionAndNotifications = async () => {
      try {
        const [meRes, notifRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/notifications", { cache: "no-store" }),
        ]);

        if (!active) return;

        const data = meRes.ok ? await meRes.json() : { user: null };
        if (!active) return;

        if (data.user) {
          setUser(data.user);
          if (notifRes.ok) {
            const notifData = await notifRes.json();
            if (active) setUnreadCount(notifData.unreadCount || 0);
          }
        } else {
          setUser(null);
          setUnreadCount(0);
        }
      } catch {
        if (active) {
          setUser(null);
          setUnreadCount(0);
        }
      }
    };

    loadSessionAndNotifications();
    return () => {
      active = false;
    };
  }, [pathname]);

  const clearAllClientData = () => {
    if (typeof window === "undefined") return;

    try {
      localStorage.clear();
    } catch {
      // Ignore storage errors
    }

    try {
      sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }

    // Expire all non-HttpOnly cookies accessible to JS
    if (typeof document !== "undefined" && document.cookie) {
      document.cookie.split(";").forEach((entry) => {
        const eqIdx = entry.indexOf("=");
        const name = (eqIdx >= 0 ? entry.slice(0, eqIdx) : entry).trim();
        if (!name) return;
        document.cookie = `${name}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
        document.cookie = `${name}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; domain=${window.location.hostname}; SameSite=Lax`;
      });
    }

    resetCity();
  };

  const handleLogout = async () => {
    const confirmed = await confirm({
      title: "Sign out of Tiffin Finder?",
      message: "You will need to sign in again to access your orders, subscriptions, and saved kitchens.",
      confirmLabel: "Logout",
      cancelLabel: "Stay signed in",
      tone: "warning",
    });
    if (!confirmed) return;

    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
      if (!res.ok) {
        toast.error("Failed to sign out. Please try again.");
        return;
      }
      setUser(null);
      setUnreadCount(0);
      clearAllClientData();
      window.location.assign("/");
    } catch (e) {
      console.error(e);
      toast.error("Network error while signing out");
    }
  };

  const handleCityChange = (newCity: string) => {
    if (!newCity || newCity.toLowerCase() === "all") return;
    setSelectedCity(newCity);

    if (pathname.startsWith("/tiffins")) {
      const params = new URLSearchParams(window.location.search);
      params.set("city", newCity);
      params.delete("locality");
      router.replace(`/tiffins?${params.toString()}`, { scroll: false });
    }
  };

  const getDashboardLink = () => {
    if (!user) return "/login";
    if (user.role === "ADMIN") return "/admin";
    if (user.role === "PROVIDER") return "/provider";
    return "/customer";
  };

  const isProviderRoute = pathname.startsWith("/provider") && !pathname.startsWith("/provider/onboarding");
  const isAdminRoute = pathname.startsWith("/admin");
  const isPublicBrowseRoute = pathname === "/" || pathname.startsWith("/tiffins");
  const isProvider = isProviderRoute || (user?.role === "PROVIDER" && !isPublicBrowseRoute);
  const isAdmin = isAdminRoute || (user?.role === "ADMIN" && !isPublicBrowseRoute);
  const showCitySelector = !isProviderRoute && !isAdminRoute;

  const homeLogoLink = user?.role === "ADMIN" ? "/admin" : user?.role === "PROVIDER" ? "/provider" : "/";

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & City Selector / Role Badge */}
          <div className="flex items-center gap-6">
            <Link href={homeLogoLink} className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-amber-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-xl tracking-tight text-stone-900 group-hover:text-brand-600 transition-colors">
                  Tiffin<span className="text-brand-600">Finder</span>
                </span>
                <span className="text-[10px] uppercase font-semibold text-stone-400 tracking-wider">
                  India-Wide Meals
                </span>
              </div>
            </Link>

            {/* Single Global City Selector Pill (only place to choose city) */}
            {showCitySelector && (
              <div className="hidden md:block">
                <CitySelector
                  selectedCity={selectedCity}
                  availableCities={availableCities}
                  onSelectCity={handleCityChange}
                  align="left"
                />
              </div>
            )}

            {/* Role indicator badges */}
            {isProvider && (
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 shadow-xs">
                <ChefHat className="w-3.5 h-3.5 text-brand-600" />
                <span>Kitchen Provider Portal</span>
              </div>
            )}

            {isAdmin && (
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200 text-xs font-semibold text-purple-900 shadow-xs">
                <Shield className="w-3.5 h-3.5 text-purple-600" />
                <span>Super Admin Console</span>
              </div>
            )}
          </div>

          {/* Desktop Navigation Links */}
          {isProvider ? (
            <nav className="hidden lg:flex items-center gap-4 text-xs font-semibold text-stone-600">
              <Link
                href="/provider"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Overview
              </Link>
              <Link
                href="/provider/menus"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/menus" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Daily Menus
              </Link>
              <Link
                href="/provider/orders"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/orders" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Customer Orders
              </Link>
              <Link
                href="/provider/plans"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/plans" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Meal Plans
              </Link>
              <Link
                href="/provider/subscriptions"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/subscriptions" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Subscriptions
              </Link>
              <Link
                href="/provider/trials"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/trials" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Trials
              </Link>
              <Link
                href="/provider/enquiries"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/provider/enquiries" ? "bg-amber-50 text-brand-700 font-bold" : ""
                }`}
              >
                Enquiries
              </Link>
            </nav>
          ) : isAdmin ? (
            <nav className="hidden lg:flex items-center gap-4 text-xs font-semibold text-stone-600">
              <Link
                href="/admin"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/admin" ? "bg-purple-50 text-purple-700 font-bold" : ""
                }`}
              >
                Dashboard & Verifications
              </Link>
              <Link
                href="/tiffins"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/tiffins" ? "bg-purple-50 text-purple-700 font-bold" : ""
                }`}
              >
                All Kitchens
              </Link>
              <Link
                href="/?preview=true"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors flex items-center gap-1 ${
                  pathname === "/" ? "bg-purple-50 text-purple-700 font-bold" : ""
                }`}
                title="Preview what customers see on the public site"
              >
                <span>Preview Public Site</span>
              </Link>
              <Link
                href="/how-it-works"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/how-it-works" ? "bg-purple-50 text-purple-700 font-bold" : ""
                }`}
              >
                Platform Guide
              </Link>
              <Link
                href="/contact"
                className={`px-2.5 py-1.5 rounded-lg hover:text-brand-600 transition-colors ${
                  pathname === "/contact" ? "bg-purple-50 text-purple-700 font-bold" : ""
                }`}
              >
                Support Center
              </Link>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-stone-600">
              <Link
                href={`/tiffins?city=${encodeURIComponent(selectedCity)}`}
                className={`hover:text-brand-600 transition-colors flex items-center gap-1.5 ${
                  pathname === "/tiffins" ? "text-brand-600 font-bold" : ""
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                Explore Tiffins
              </Link>
              <Link
                href="/how-it-works"
                className={`hover:text-brand-600 transition-colors ${
                  pathname === "/how-it-works" ? "text-brand-600 font-bold" : ""
                }`}
              >
                How It Works
              </Link>
              {user && (
                <>
                  <Link
                    href="/customer?tab=ORDERS"
                    className={`hover:text-brand-600 transition-colors flex items-center gap-1 ${
                      pathname === "/customer" ? "text-brand-600 font-bold" : ""
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    My Orders
                  </Link>
                  <Link
                    href="/customer?tab=FAVOURITES"
                    className="hover:text-brand-600 transition-colors flex items-center gap-1"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    Saved Kitchens
                  </Link>
                </>
              )}
              <Link
                href="/contact"
                className={`hover:text-brand-600 transition-colors flex items-center gap-1 ${
                  pathname === "/contact" ? "text-brand-600 font-bold" : ""
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Help & Support
              </Link>
            </nav>
          )}

          {/* User Auth & Actions */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                {/* Notification Dropdown */}
                <NotificationDropdown
                  unreadCount={unreadCount}
                  onUnreadCountChange={setUnreadCount}
                  fallbackHref={getDashboardLink()}
                />

                {/* Dashboard Button */}
                <Link
                  href={getDashboardLink()}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition-colors"
                >
                  {user.role === "ADMIN" ? (
                    <Shield className="w-4 h-4 text-purple-600" />
                  ) : user.role === "PROVIDER" ? (
                    <ChefHat className="w-4 h-4 text-brand-600" />
                  ) : (
                    <UserIcon className="w-4 h-4 text-emerald-600" />
                  )}
                  <span>{user.name.split(" ")[0]}</span>
                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-white text-stone-600 border border-stone-200">
                    {user.role}
                  </span>
                </Link>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-stone-700 hover:text-brand-600 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-xs transition-all"
                >
                  Register
                </Link>
                <Link
                  href="/provider/onboarding"
                  className="hidden lg:flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-200 rounded-lg transition-colors"
                >
                  <ChefHat className="w-3.5 h-3.5 text-brand-600" />
                  List Your Tiffin
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center md:hidden gap-2">
            {showCitySelector && (
              <CitySelector
                selectedCity={selectedCity}
                availableCities={availableCities}
                onSelectCity={handleCityChange}
                compact
                align="right"
              />
            )}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-lg text-stone-600 hover:bg-stone-100"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 pt-3 pb-6 space-y-3">
          {showCitySelector ? (
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 text-xs">
              <span className="font-semibold text-stone-500 uppercase tracking-wider">Active City</span>
              <span className="flex items-center gap-1.5 font-bold text-stone-900 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                <MapPin className="w-3.5 h-3.5 text-brand-600" />
                {selectedCity}
              </span>
            </div>
          ) : isProvider ? (
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 text-xs">
              <span className="font-semibold text-amber-900 flex items-center gap-1.5">
                <ChefHat className="w-4 h-4 text-brand-600" />
                Kitchen Provider Portal
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 text-xs">
              <span className="font-semibold text-purple-900 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-purple-600" />
                Admin Console
              </span>
            </div>
          )}

          {isProvider ? (
            <>
              <Link
                href="/provider"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Kitchen Overview
              </Link>
              <Link
                href="/provider/menus"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Daily Menus
              </Link>
              <Link
                href="/provider/orders"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Customer Orders
              </Link>
              <Link
                href="/provider/plans"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Meal Plans
              </Link>
              <Link
                href="/provider/subscriptions"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Subscriptions
              </Link>
              <Link
                href="/provider/trials"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Trial Requests
              </Link>
              <Link
                href="/provider/enquiries"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Enquiries
              </Link>
            </>
          ) : isAdmin ? (
            <>
              <Link
                href="/admin"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Dashboard & Verifications
              </Link>
              <Link
                href="/tiffins"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                All Kitchens
              </Link>
              <Link
                href="/?preview=true"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-purple-700 hover:text-brand-600 font-bold"
              >
                Preview Public Site
              </Link>
              <Link
                href="/how-it-works"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Platform Guide
              </Link>
              <Link
                href="/contact"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Support Center
              </Link>
            </>
          ) : (
            <>
              <Link
                href={`/tiffins?city=${encodeURIComponent(selectedCity)}`}
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Explore Tiffins in {selectedCity}
              </Link>
              <Link
                href="/how-it-works"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                How It Works
              </Link>
              {user && (
                <>
                  <Link
                    href="/customer?tab=ORDERS"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
                  >
                    My Orders
                  </Link>
                  <Link
                    href="/customer?tab=FAVOURITES"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
                  >
                    Saved Kitchens
                  </Link>
                </>
              )}
              <Link
                href="/contact"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-stone-700 hover:text-brand-600"
              >
                Help & Support
              </Link>
            </>
          )}

          <div className="pt-3 border-t border-stone-100 space-y-2">
            {user ? (
              <>
                <Link
                  href={getDashboardLink()}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-stone-100 font-semibold text-stone-800 text-xs"
                >
                  Go to {user.role === "ADMIN" ? "Admin" : user.role === "PROVIDER" ? "Provider" : "Customer"} Dashboard
                </Link>
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full py-2 text-center text-xs font-semibold text-red-600"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block w-full py-2 text-center font-semibold text-stone-700 border border-stone-200 rounded-lg text-xs"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block w-full py-2.5 text-center font-semibold text-white bg-brand-600 rounded-lg shadow-xs text-xs"
                >
                  Create Account
                </Link>
                <Link
                  href="/provider/onboarding"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block w-full py-2 text-center text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-lg"
                >
                  Partner With Us (List Tiffin)
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
