"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Star,
  Clock,
  Filter,
  X,
  Sparkles,
  ChefHat,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { ProviderCard, ProviderCardData } from "@/components/provider-card";
import { useCity } from "@/lib/city-context";

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { selectedCity, setSelectedCity, availableCities } = useCity();

  // Filter States
  const urlCity = searchParams.get("city");
  const [city, setCity] = useState(urlCity || selectedCity || "Pune");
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
  const [cityNames, setCityNames] = useState<string[]>(availableCities);

  // Sync with global city context when URL or context changes
  useEffect(() => {
    if (urlCity && urlCity !== city) {
      setCity(urlCity);
    } else if (!urlCity && selectedCity && selectedCity !== city) {
      setCity(selectedCity);
    }
  }, [urlCity, selectedCity]);

  useEffect(() => {
    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    try {
      const res = await fetch("/api/locations");
      const data = await res.json();
      if (data.cities && data.cityNames) {
        const mapped: Record<string, string[]> = {};
        for (const c of data.cityNames) {
          mapped[c] = (data.cities[c] || []).map((a: any) => a.locality);
        }
        setCitiesData(mapped);
        setCityNames(data.cityNames);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setProviders([]);

    const params = new URLSearchParams(searchParams.toString());
    if (city && city !== "All") {
      params.set("city", city);
    } else {
      params.delete("city");
    }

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
  }, [searchParams, city]);

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    setLocality("");
    if (newCity && newCity !== "All") {
      setSelectedCity(newCity);
    }
    const params = new URLSearchParams(searchParams.toString());
    if (newCity && newCity !== "All") {
      params.set("city", newCity);
    } else {
      params.delete("city");
    }
    params.delete("locality");
    router.push(`/tiffins?${params.toString()}`);
  };

  const applyFilters = () => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (city && city !== "All") params.set("city", city);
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
    router.push(`/tiffins?city=${city}`);
    setIsMobileFiltersOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* City Breadcrumb Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1 rounded-lg bg-brand-50 text-brand-600">
              <MapPin className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Exploring Meals in
            </span>
            <span className="text-xs font-extrabold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-200">
              {city || "All India"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Discover Home Tiffins {city ? `in ${city}` : "Across India"}
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Compare daily thali rates, today's live menus, hygiene ratings, and customize your meals.
          </p>
        </div>

        {/* Global City Switcher for Instant Exploration */}
        <div className="flex items-center gap-2 self-start sm:self-auto bg-stone-100 p-1.5 rounded-2xl border border-stone-200">
          <span className="text-xs font-bold text-stone-500 pl-2">City:</span>
          <select
            value={city}
            onChange={(e) => handleCityChange(e.target.value)}
            className="bg-white border border-stone-300 rounded-xl px-3 py-1.5 text-xs font-bold text-stone-900 shadow-xs cursor-pointer focus:outline-none"
          >
            <option value="All">All India</option>
            {cityNames.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Search & Sort Bar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex-1 w-full flex items-center gap-3 px-3.5 py-2.5 bg-stone-50 rounded-xl border border-stone-200">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            placeholder={`Search by kitchen name, dish, or area in ${city}...`}
            className="w-full bg-transparent border-none outline-none text-xs sm:text-sm placeholder:text-stone-400 font-medium"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-stone-400 hover:text-stone-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          {/* Sort Selector */}
          <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
            <ArrowUpDown className="w-4 h-4 text-stone-400" />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                const params = new URLSearchParams(searchParams.toString());
                params.set("sortBy", e.target.value);
                router.push(`/tiffins?${params.toString()}`);
              }}
              className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 text-xs text-stone-800 font-bold focus:outline-none"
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

          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFiltersOpen(true)}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-stone-100 rounded-xl text-xs font-semibold text-stone-700"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden md:block space-y-6 bg-white p-5 rounded-3xl border border-stone-200 shadow-xs h-fit sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-brand-600" />
              <span>Search Filters</span>
            </h3>
            <button
              onClick={resetFilters}
              className="text-xs text-brand-600 hover:text-brand-700 font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* City & Locality */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-stone-500 block mb-1">
                City Selection
              </label>
              <select
                value={city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-900 font-bold"
              >
                <option value="All">All India</option>
                {cityNames.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-stone-500 block mb-1">
                Locality / Area {city && city !== "All" ? `(${city})` : ""}
              </label>
              <select
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-800 font-medium"
              >
                <option value="">
                  {city && city !== "All" ? `All Localities in ${city}` : "All Localities"}
                </option>
                {city && city !== "All"
                  ? (citiesData[city] || []).map((loc: string) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))
                  : Object.values(citiesData)
                      .flat()
                      .filter((val, idx, arr) => arr.indexOf(val) === idx)
                      .map((loc: string) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
              </select>
            </div>
          </div>

          {/* Meal Timing */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-500">Meal Timing</label>
            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="mealType"
                  checked={mealType === ""}
                  onChange={() => setMealType("")}
                  className="accent-brand-600"
                />
                <span>Both Lunch & Dinner</span>
              </label>
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="mealType"
                  checked={mealType === "LUNCH"}
                  onChange={() => setMealType("LUNCH")}
                  className="accent-brand-600"
                />
                <span>☀️ Lunch Only</span>
              </label>
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="mealType"
                  checked={mealType === "DINNER"}
                  onChange={() => setMealType("DINNER")}
                  className="accent-brand-600"
                />
                <span>🌙 Dinner Only</span>
              </label>
            </div>
          </div>

          {/* Dietary Preference */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-500">Dietary Preferences</label>
            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="dietary"
                  checked={dietary === ""}
                  onChange={() => setDietary("")}
                  className="accent-brand-600"
                />
                <span>All Kitchens</span>
              </label>
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="dietary"
                  checked={dietary === "VEG"}
                  onChange={() => setDietary("VEG")}
                  className="accent-brand-600"
                />
                <span>🌱 Pure Vegetarian Only</span>
              </label>
              <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                <input
                  type="radio"
                  name="dietary"
                  checked={dietary === "JAIN"}
                  onChange={() => setDietary("JAIN")}
                  className="accent-brand-600"
                />
                <span>🪷 Jain Shakahari (No Root Veg)</span>
              </label>
            </div>
          </div>

          {/* Minimum Rating */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-500">Minimum Rating</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-800"
            >
              <option value="">Any Rating</option>
              <option value="4.5">★ 4.5+ Stars (Top Rated)</option>
              <option value="4.0">★ 4.0+ Stars</option>
              <option value="3.5">★ 3.5+ Stars</option>
            </select>
          </div>

          {/* Checkbox Toggles */}
          <div className="space-y-2 pt-2 border-t border-stone-100">
            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={trialOnly}
                onChange={(e) => setTrialOnly(e.target.checked)}
                className="w-4 h-4 accent-brand-600 rounded"
              />
              <span className="font-semibold">Sample Trial Meal Available</span>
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
              Showing <strong className="text-stone-900">{providers.length}</strong> verified tiffin services{" "}
              {locality ? `in ${locality}, ${city}` : city && city !== "All" ? `in ${city}` : "across India"}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 rounded-3xl bg-stone-100 animate-pulse" />
              ))}
            </div>
          ) : providers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {providers.map((provider: ProviderCardData) => (
                <ProviderCard key={provider.id} provider={provider} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
                <ChefHat className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-lg text-stone-900">
                No Tiffin Services Match in {city || "this Area"}
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
                Try widening your search area, choosing "All India", or removing specific dietary restrictions.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={resetFilters}
                  className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
                >
                  Clear All Filters
                </button>
                <button
                  onClick={() => handleCityChange("All")}
                  className="px-5 py-2.5 rounded-xl bg-brand-50 text-brand-700 text-xs font-semibold hover:bg-brand-100 border border-brand-200"
                >
                  View All India Kitchens
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filters Drawer */}
      {isMobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-sm h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <h3 className="font-bold text-base text-stone-900">Search Filters</h3>
              <button onClick={() => setIsMobileFiltersOpen(false)}>
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full p-2.5 border rounded-xl bg-white font-bold"
                >
                  <option value="All">All India</option>
                  {cityNames.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Locality {city ? `(${city})` : ""}</label>
                <select
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full p-2.5 border rounded-xl bg-white"
                >
                  <option value="">{city ? `All Localities in ${city}` : "All Localities"}</option>
                  {city
                    ? (citiesData[city] || []).map((loc: string) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))
                    : Object.values(citiesData)
                        .flat()
                        .filter((val, idx, arr) => arr.indexOf(val) === idx)
                        .map((loc: string) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Dietary</label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                  className="w-full p-2.5 border rounded-xl"
                >
                  <option value="">All</option>
                  <option value="VEG">Pure Vegetarian Only</option>
                  <option value="JAIN">Jain Shakahari</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={trialOnly}
                    onChange={(e) => setTrialOnly(e.target.checked)}
                    className="w-4 h-4 accent-brand-600"
                  />
                  <span className="font-semibold">Sample Trial Meal Available</span>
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
                  className="flex-1 py-2.5 border rounded-xl font-semibold text-stone-700"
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
