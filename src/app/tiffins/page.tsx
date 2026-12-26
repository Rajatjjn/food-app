"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Filter,
  X,
  ChefHat,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { ProviderCard, ProviderCardData } from "@/components/provider-card";
import { useCity } from "@/lib/city-context";

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { selectedCity } = useCity();

  // Filter States (city always comes from top navbar CityContext!)
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [locality, setLocality] = useState(searchParams.get("locality") || "");
  const [mealType, setMealType] = useState(searchParams.get("mealType") || "");
  const [dietary, setDietary] = useState(searchParams.get("dietary") || "");
  const [planType, setPlanType] = useState(searchParams.get("planType") || "");
  const [minRating, setMinRating] = useState(searchParams.get("minRating") || "");
  const [trialOnly, setTrialOnly] = useState(searchParams.get("trialOnly") === "true");
  const [updatedToday, setUpdatedToday] = useState(searchParams.get("updatedToday") === "true");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "relevance");

  const [providers, setProviders] = useState<ProviderCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Dynamic localities by city loaded from API
  const [citiesData, setCitiesData] = useState<Record<string, string[]>>({});

  useEffect(() => {
    fetch("/api/locations")
      .then((res) => res.json())
      .then((data) => {
        if (data.cities && data.cityNames) {
          const mapped: Record<string, string[]> = {};
          for (const c of data.cityNames) {
            mapped[c] = (data.cities[c] || []).map((a: any) => a.locality);
          }
          setCitiesData(mapped);
        }
      })
      .catch((e) => console.error(e));
  }, []);

  // Reset locality whenever the top-bar city changes
  useEffect(() => {
    setLocality("");
  }, [selectedCity]);

  // Keep filter state aligned with URL query changes (excluding city — city comes strictly from top bar)
  useEffect(() => {
    setQuery(searchParams.get("q") || "");
    setLocality(searchParams.get("locality") || "");
    setMealType(searchParams.get("mealType") || "");
    setDietary(searchParams.get("dietary") || "");
    setPlanType(searchParams.get("planType") || "");
    setMinRating(searchParams.get("minRating") || "");
    setTrialOnly(searchParams.get("trialOnly") === "true");
    setUpdatedToday(searchParams.get("updatedToday") === "true");
    setSortBy(searchParams.get("sortBy") || "relevance");
  }, [searchParams]);

  // Fetch providers strictly for the active top-bar selectedCity
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setProviders([]);

    const params = new URLSearchParams(searchParams.toString());
    params.set("city", selectedCity);

    fetch(`/api/tiffins?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch");
        return res.json();
      })
      .then((data) => {
        if (!ignore) {
          setProviders(data.providers || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          console.error(err);
          setProviders([]);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [searchParams, selectedCity]);

  const activeFilterCount = [
    query,
    locality,
    mealType,
    dietary,
    planType,
    minRating,
    trialOnly ? "1" : "",
    updatedToday ? "1" : "",
  ].filter(Boolean).length;

  const applyFilters = () => {
    const params = new URLSearchParams();
    params.set("city", selectedCity);
    if (query) params.set("q", query);
    if (locality) params.set("locality", locality);
    if (mealType) params.set("mealType", mealType);
    if (dietary) params.set("dietary", dietary);
    if (planType) params.set("planType", planType);
    if (minRating) params.set("minRating", minRating);
    if (trialOnly) params.set("trialOnly", "true");
    if (updatedToday) params.set("updatedToday", "true");
    if (sortBy && sortBy !== "relevance") params.set("sortBy", sortBy);

    router.push(`/tiffins?${params.toString()}`);
    setIsMobileFiltersOpen(false);
  };

  const resetFilters = () => {
    setQuery("");
    setLocality("");
    setMealType("");
    setDietary("");
    setPlanType("");
    setMinRating("");
    setTrialOnly(false);
    setUpdatedToday(false);
    setSortBy("relevance");
    router.push(`/tiffins?city=${encodeURIComponent(selectedCity)}`);
    setIsMobileFiltersOpen(false);
  };

  const cityLocalities = citiesData[selectedCity] || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* City Header Banner (read-only — city is controlled strictly from top bar) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200/80">
        <div>
          <div className="inline-flex items-center gap-2 mb-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/90 text-xs">
            <MapPin className="w-3.5 h-3.5 text-brand-600" />
            <span className="text-stone-600 font-medium">Showing kitchens in</span>
            <strong className="text-stone-900 font-extrabold">{selectedCity}</strong>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            Home Tiffins in <span className="text-brand-600">{selectedCity}</span>
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Compare daily thali rates, today&apos;s live menus, hygiene ratings, and customize your meals.
          </p>
        </div>

        <p className="text-[11px] font-medium text-stone-400">
          Switch city anytime from the top bar
        </p>
      </div>

      {/* Top Search & Sort Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200/90 shadow-subtle flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex-1 w-full flex items-center gap-3 px-3.5 py-2.5 bg-stone-50 rounded-xl border border-stone-200 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-500/15 transition-all">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder={`Search kitchen, dish, or locality in ${selectedCity}...`}
            className="w-full bg-transparent border-none outline-none text-xs sm:text-sm placeholder:text-stone-400 font-medium"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-stone-400 hover:text-stone-600" aria-label="Clear search">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
            <ArrowUpDown className="w-4 h-4 text-stone-400 hidden sm:block" />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                const params = new URLSearchParams(searchParams.toString());
                params.set("city", selectedCity);
                params.set("sortBy", e.target.value);
                router.push(`/tiffins?${params.toString()}`);
              }}
              className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-800 font-bold focus:outline-none focus:border-brand-400"
            >
              <option value="relevance">Sort: Most Relevant</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="updated">Menu Updated Today</option>
            </select>
          </div>

          <button
            onClick={applyFilters}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            Apply
          </button>

          <button
            onClick={() => setIsMobileFiltersOpen(true)}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-stone-100 rounded-xl text-xs font-semibold text-stone-700"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden md:block space-y-6 bg-white p-5 rounded-3xl border border-stone-200/90 shadow-subtle h-fit sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-brand-600" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[10px] font-extrabold">
                  {activeFilterCount}
                </span>
              )}
            </h3>
            <button
              onClick={resetFilters}
              className="text-xs text-brand-600 hover:text-brand-700 font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Locality inside active city */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1.5">
              Locality in {selectedCity}
            </label>
            <select
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-800 font-medium focus:outline-none focus:border-brand-400"
            >
              <option value="">All Localities in {selectedCity}</option>
              {cityLocalities.map((loc: string) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Meal Timing */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Meal Timing</label>
            <div className="space-y-1.5 text-xs">
              {[
                { value: "", label: "Both Lunch & Dinner" },
                { value: "LUNCH", label: "Lunch Only" },
                { value: "DINNER", label: "Dinner Only" },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-stone-700 cursor-pointer hover:text-stone-900">
                  <input
                    type="radio"
                    name="mealType"
                    checked={mealType === opt.value}
                    onChange={() => setMealType(opt.value)}
                    className="accent-brand-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Dietary Preference */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Dietary Preferences</label>
            <div className="space-y-1.5 text-xs">
              {[
                { value: "", label: "All Kitchens" },
                { value: "VEG", label: "Pure Vegetarian Only" },
                { value: "JAIN", label: "Jain Shakahari (No Root Veg)" },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-stone-700 cursor-pointer hover:text-stone-900">
                  <input
                    type="radio"
                    name="dietary"
                    checked={dietary === opt.value}
                    onChange={() => setDietary(opt.value)}
                    className="accent-brand-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Minimum Rating */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Minimum Rating</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-800"
            >
              <option value="">Any Rating</option>
              <option value="4.5">4.5+ Stars (Top Rated)</option>
              <option value="4.0">4.0+ Stars</option>
              <option value="3.5">3.5+ Stars</option>
            </select>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-3 border-t border-stone-100">
            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={trialOnly}
                onChange={(e) => setTrialOnly(e.target.checked)}
                className="w-4 h-4 accent-brand-600 rounded"
              />
              <span className="font-semibold">Trial Meal Available</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={updatedToday}
                onChange={(e) => setUpdatedToday(e.target.checked)}
                className="w-4 h-4 accent-brand-600 rounded"
              />
              <span className="font-semibold">Menu Updated Today</span>
            </label>
          </div>

          <button
            onClick={applyFilters}
            className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            Apply Filters
          </button>
        </aside>

        {/* Results Area */}
        <main className="md:col-span-3">
          <div className="mb-4 flex items-center justify-between text-xs text-stone-500">
            <span>
              Showing <strong className="text-stone-900">{providers.length}</strong> verified tiffin service
              {providers.length === 1 ? "" : "s"}{" "}
              {locality ? `in ${locality}, ${selectedCity}` : `in ${selectedCity}`}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 rounded-2xl bg-stone-100 animate-pulse" />
              ))}
            </div>
          ) : providers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {providers.map((provider: ProviderCardData) => (
                <ProviderCard key={provider.id} provider={provider} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-4 shadow-subtle">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
                <ChefHat className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-lg text-stone-900">
                No Tiffin Services Found in {selectedCity}
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
                Try clearing your search filters, or pick another city from the selector in the top bar.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={resetFilters}
                  className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filters Drawer (no city selector — city comes strictly from top bar) */}
      {isMobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-sm h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <h3 className="font-bold text-base text-stone-900">Filters — {selectedCity}</h3>
              <button onClick={() => setIsMobileFiltersOpen(false)} aria-label="Close filters">
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Locality in {selectedCity}</label>
                <select
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full p-2.5 border border-stone-200 rounded-xl bg-white"
                >
                  <option value="">All Localities in {selectedCity}</option>
                  {cityLocalities.map((loc: string) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Meal Timing</label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                  className="w-full p-2.5 border border-stone-200 rounded-xl bg-white"
                >
                  <option value="">Both Lunch & Dinner</option>
                  <option value="LUNCH">Lunch Only</option>
                  <option value="DINNER">Dinner Only</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Dietary</label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                  className="w-full p-2.5 border border-stone-200 rounded-xl bg-white"
                >
                  <option value="">All</option>
                  <option value="VEG">Pure Vegetarian Only</option>
                  <option value="JAIN">Jain Shakahari</option>
                </select>
              </div>

              <div className="space-y-2.5 pt-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={trialOnly}
                    onChange={(e) => setTrialOnly(e.target.checked)}
                    className="w-4 h-4 accent-brand-600"
                  />
                  <span className="font-semibold">Trial Meal Available</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={updatedToday}
                    onChange={(e) => setUpdatedToday(e.target.checked)}
                    className="w-4 h-4 accent-brand-600"
                  />
                  <span className="font-semibold">Menu Updated Today</span>
                </label>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  onClick={resetFilters}
                  className="flex-1 py-2.5 border border-stone-200 rounded-xl font-semibold text-stone-700"
                >
                  Reset
                </button>
                <button
                  onClick={applyFilters}
                  className="flex-1 py-2.5 bg-brand-600 text-white rounded-xl font-bold"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TiffinsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-stone-500">Loading Tiffin Services...</div>}>
      <SearchContent />
    </Suspense>
  );
}
