"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Utensils,
  Calendar,
  ShieldCheck,
  Clock,
  Sparkles,
  ArrowRight,
  ChefHat,
  ShoppingBag,
  Eye,
} from "lucide-react";
import { useCity } from "@/lib/city-context";
import { getLocalitiesForCity } from "@/lib/india-locations";
import { ProviderCard, ProviderCardData } from "@/components/provider-card";
import { getBusinessDateString } from "@/lib/time";

interface HomeContentProps {
  isPreview?: boolean;
  userRole?: string;
}

export function HomeContent({ isPreview = false, userRole }: HomeContentProps) {
  const router = useRouter();
  const { selectedCity, availableCities } = useCity();

  const [loading, setLoading] = useState(true);
  const [cityProviders, setCityProviders] = useState<ProviderCardData[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const todayDate = getBusinessDateString(0);

  // Fetch providers whenever selectedCity changes with race-condition protection
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    // Clear old city providers immediately so stale city data NEVER displays
    setCityProviders([]);

    fetch(`/api/tiffins?city=${encodeURIComponent(selectedCity)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch");
        return res.json();
      })
      .then((data) => {
        if (!ignore) {
          setCityProviders(data.providers || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          console.error("Error fetching home data for city:", selectedCity, err);
          setCityProviders([]);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [selectedCity]);

  // Filter providers strictly for active city
  const todayUpdated = cityProviders.filter((p) => p.hasTodayMenu).slice(0, 4);
  const featuredProviders = cityProviders.slice(0, 3);

  // Localities for selected city
  const localities = getLocalitiesForCity(selectedCity).slice(0, 6);
  const sampleAreasText = localities.slice(0, 3).map((l) => l.locality).join(", ") || "Main Market, Civil Lines";

  return (
    <div className="space-y-16 pb-16">
      {/* Super Admin / Provider Preview Mode Banner */}
      {isPreview && (
        <div className="bg-gradient-to-r from-purple-700 to-indigo-800 text-white px-4 py-2.5 shadow-md">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-purple-200" />
              <span>
                <strong>Preview Mode:</strong> You are viewing the live customer portal as <strong>{userRole === "ADMIN" ? "Super Admin" : "Provider"}</strong>.
              </span>
            </div>
            <Link
              href={userRole === "ADMIN" ? "/admin" : "/provider"}
              className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold transition-all"
            >
              Back to {userRole === "ADMIN" ? "Super Admin Console" : "Provider Dashboard"} →
            </Link>
          </div>
        </div>
      )}

      {/* Hero Section with Immediate Global City Reactivity */}
      <section className="relative overflow-hidden bg-gradient-to-b from-amber-50/90 via-orange-50/30 to-transparent pt-14 pb-20 border-b border-stone-200/50">
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-gradient-to-r from-brand-200/35 via-amber-200/30 to-orange-200/30 blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            {/* Location Pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 backdrop-blur-xs border border-amber-200 shadow-xs text-amber-900 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              <span>
                Verified Home Kitchens in <strong className="text-stone-900 font-extrabold">{selectedCity}</strong>
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-stone-900 tracking-tight leading-[1.08]">
              Home-Cooked Tiffins in{" "}
              <span className="bg-gradient-to-r from-brand-600 to-amber-500 bg-clip-text text-transparent">
                {selectedCity}
              </span>
              .
            </h1>

            {/* Supporting Copy */}
            <p className="text-base sm:text-lg text-stone-600 max-w-2xl mx-auto leading-relaxed">
              Find hygienic daily tiffins, check today&apos;s live menu, customize spice & dietary preferences, and connect directly with verified home cooks in {selectedCity}.
            </p>

            {/* Prominent Search Card Synchronized with Top-Bar City */}
            <div className="mt-8 p-3 sm:p-4 rounded-3xl bg-white/95 backdrop-blur-xs shadow-floating border border-stone-200/90">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const params = new URLSearchParams();
                  params.set("city", selectedCity);
                  if (searchQuery.trim()) params.set("q", searchQuery.trim());
                  router.push(`/tiffins?${params.toString()}`);
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="flex-1 flex items-center gap-3 px-4 py-3 rounded-2xl bg-stone-50 border border-stone-200 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-500/15 transition-all text-stone-800">
                  <MapPin className="w-5 h-5 text-brand-600 shrink-0" />
                  <input
                    type="text"
                    name="q"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search area or dish in ${selectedCity} (e.g. ${sampleAreasText})`}
                    className="w-full bg-transparent border-none outline-none text-sm placeholder:text-stone-400 font-medium"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-orange-500 hover:from-brand-700 hover:to-orange-600 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Find Tiffins in {selectedCity}</span>
                </button>
              </form>

              {/* Quick Filter Badges with Selected City */}
              <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-stone-400 font-medium">Quick Filters in {selectedCity}:</span>
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}&mealType=LUNCH`}
                  className="px-3 py-1 rounded-full bg-stone-100 hover:bg-brand-50 hover:text-brand-700 font-medium transition-colors"
                >
                  ☀️ Lunch Tiffins
                </Link>
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}&mealType=DINNER`}
                  className="px-3 py-1 rounded-full bg-stone-100 hover:bg-brand-50 hover:text-brand-700 font-medium transition-colors"
                >
                  🌙 Dinner Tiffins
                </Link>
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}&dietary=VEG`}
                  className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-medium border border-emerald-200 transition-colors"
                >
                  🌱 Pure Vegetarian
                </Link>
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}&dietary=JAIN`}
                  className="px-3 py-1 rounded-full bg-teal-50 text-teal-800 hover:bg-teal-100 font-medium border border-teal-200 transition-colors"
                >
                  🪷 Jain Shakahari
                </Link>
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}&trialOnly=true`}
                  className="px-3 py-1 rounded-full bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium border border-amber-200 transition-colors"
                >
                  ✨ Trial Available
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-Step Guidance Section for First-Time Users */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 rounded-3xl bg-amber-50/60 border border-amber-200/80 shadow-xs space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Simple & Transparent Platform
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              How Tiffin Finder Works For You
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              Connecting Tiffin Providers & Tiffin Receivers across Indian cities with zero middlemen.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* For Receivers */}
            <div className="p-6 rounded-2xl bg-white border border-stone-200 space-y-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-brand-50 text-brand-600 font-bold text-xs">
                  <ShoppingBag className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-base text-stone-900">For Tiffin Receivers (Customers)</h3>
              </div>
              <ol className="space-y-2 text-xs text-stone-600 list-decimal list-inside leading-relaxed">
                <li><strong className="text-stone-800">Select your city:</strong> Choose your city from the top bar to view nearby kitchens.</li>
                <li><strong className="text-stone-800">Explore today&apos;s menu:</strong> See actual dishes prepared fresh today for Lunch and Dinner.</li>
                <li><strong className="text-stone-800">Customize meal preferences:</strong> Choose mild spice, Jain, no onion/garlic, or extra roti.</li>
                <li><strong className="text-stone-800">Order or Subscribe:</strong> Place a one-time trial order or subscribe to flexible weekly/monthly plans.</li>
              </ol>
              <div className="pt-2">
                <Link
                  href={`/tiffins?city=${encodeURIComponent(selectedCity)}`}
                  className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
                >
                  <span>Explore Kitchens in {selectedCity}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* For Providers */}
            <div className="p-6 rounded-2xl bg-white border border-stone-200 space-y-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-50 text-amber-700 font-bold text-xs">
                  <ChefHat className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-base text-stone-900">For Tiffin Providers (Kitchen Owners)</h3>
              </div>
              <ol className="space-y-2 text-xs text-stone-600 list-decimal list-inside leading-relaxed">
                <li><strong className="text-stone-800">Register in 2 minutes:</strong> Add your kitchen name, city, and delivery coverage localities.</li>
                <li><strong className="text-stone-800">Publish daily menus:</strong> Post today&apos;s dishes with one click or copy yesterday&apos;s menu in 30 seconds.</li>
                <li><strong className="text-stone-800">Receive orders:</strong> Review customer item selections and custom meal preferences.</li>
                <li><strong className="text-stone-800">Grow loyal subscriptions:</strong> Direct contact with students, bachelors, and working professionals.</li>
              </ol>
              <div className="pt-2">
                <Link
                  href="/provider/onboarding"
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1"
                >
                  <span>Register Your Kitchen Free</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Menus Updated Today Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-brand-600 font-bold text-xs uppercase tracking-wider mb-1">
              <Clock className="w-4 h-4" />
              <span>Menu Freshness Verified</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Live Menus in {selectedCity}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Home kitchens in {selectedCity} that have published actual dishes for today.
            </p>
          </div>
          <Link
            href={`/tiffins?city=${encodeURIComponent(selectedCity)}&updatedToday=true`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700"
          >
            <span>View all live menus in {selectedCity}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-stone-100 animate-pulse" />
            ))}
          </div>
        ) : todayUpdated.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {todayUpdated.map((provider: ProviderCardData) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500 space-y-2">
            <p>No menus published yet for today in {selectedCity}. Kitchens update daily between 8:00 AM – 10:30 AM.</p>
            <Link
              href={`/tiffins?city=${encodeURIComponent(selectedCity)}`}
              className="text-brand-600 font-semibold hover:underline"
            >
              Browse all {selectedCity} kitchens →
            </Link>
          </div>
        )}
      </section>

      {/* Top-Rated Verified Providers Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Verified Home Kitchens</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Top Kitchens in {selectedCity}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Kitchens verified for hygiene, authentic recipes, and consistent punctual delivery in {selectedCity}.
            </p>
          </div>
          <Link
            href={`/tiffins?city=${encodeURIComponent(selectedCity)}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700"
          >
            <span>Explore all services in {selectedCity}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-2xl bg-stone-100 animate-pulse" />
            ))}
          </div>
        ) : featuredProviders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredProviders.map((provider: ProviderCardData) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        ) : (
          <div className="p-8 sm:p-12 rounded-3xl bg-amber-50/40 border border-amber-200/60 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-brand-600 flex items-center justify-center mx-auto">
              <ChefHat className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-base font-bold text-stone-900">
                No Tiffin Kitchens in {selectedCity} Yet
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                We are actively onboarding verified home cooks and daily tiffin services in {selectedCity} ({sampleAreasText}).
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/provider/onboarding"
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs shadow-xs transition-all"
              >
                List Your Kitchen in {selectedCity}
              </Link>
              <Link
                href="/contact"
                className="px-4 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-700 font-semibold text-xs border border-stone-200 transition-all"
              >
                Request Service in {selectedCity}
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Popular Localities in Active City */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900">
            Popular Localities in {selectedCity}
          </h2>
          <p className="text-xs text-stone-500">
            Discover verified home kitchens delivering to your neighbourhood in {selectedCity}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {localities.map((loc, idx) => (
            <Link
              key={idx}
              href={`/tiffins?city=${encodeURIComponent(selectedCity)}&locality=${encodeURIComponent(loc.locality)}`}
              className="p-4 rounded-xl bg-white border border-stone-200 hover:border-brand-400 hover:shadow-subtle transition-all group"
            >
              <div className="font-bold text-stone-800 text-xs sm:text-sm group-hover:text-brand-600 transition-colors">
                {loc.locality}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5">{selectedCity} • {loc.pincode}</div>
              <div className="text-[10px] text-brand-600 font-semibold mt-2">View Kitchens →</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Provider CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-stone-900 via-stone-800 to-amber-950 p-8 sm:p-12 text-white relative overflow-hidden shadow-card">
          <div className="max-w-2xl space-y-4 relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/20 text-brand-300 text-xs font-semibold border border-brand-500/30">
              <ChefHat className="w-4 h-4" />
              <span>For Home Cooks & Tiffin Services in {selectedCity}</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Run a Tiffin Service in {selectedCity}? Attract Loyal Daily Customers.
            </h2>
            <p className="text-sm text-stone-300 leading-relaxed">
              Stop typing today&apos;s menu in 10 different WhatsApp groups. Publish your daily menu once, receive customized orders with spice & dietary preferences, and manage all your subscribers in one place.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                href="/provider/onboarding"
                className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs shadow-md transition-all"
              >
                Register Your Kitchen — Free
              </Link>
              <Link
                href="/provider-guidelines"
                className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 transition-all"
              >
                Read Guidelines
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10 space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-stone-500">
            Everything you need to know about discovering and ordering tiffins on Tiffin Finder.
          </p>
        </div>

        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <h3 className="font-bold text-sm text-stone-900">How do I select my preferred dishes from today&apos;s menu?</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              When viewing any kitchen&apos;s profile, click &ldquo;Customize & Order Today&apos;s Meal&rdquo;. You can check or uncheck individual items (like Dal, Rice, 4 Roti, Paneer Sabzi), select your spice level, and mention dietary preferences like Jain food or no garlic.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <h3 className="font-bold text-sm text-stone-900">How do I know the menu shown is actually today&apos;s menu?</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Tiffin Finder enforces a strict freshness engine. Menus are tagged with their specific date and server time in Asia/Kolkata. Old menus automatically expire and are never presented as today&apos;s food.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <h3 className="font-bold text-sm text-stone-900">Can I request a 1-day trial meal before subscribing?</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Yes! Most providers offer a sample trial meal. You can submit a trial request directly from their profile page or chat on WhatsApp to verify taste, portion size, and delivery punctuality.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <h3 className="font-bold text-sm text-stone-900">How do pause days work for monthly subscriptions?</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Providers allow 3 to 5 pause days per monthly subscription when you travel or don&apos;t need food, provided you give 12 to 24 hours advance notice. You can manage your pauses directly from your customer dashboard.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
