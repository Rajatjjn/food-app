"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

interface CityContextType {
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  resetCity: () => void;
  availableCities: string[];
  setAvailableCities: (cities: string[]) => void;
  isLoading: boolean;
}

const CityContext = createContext<CityContextType | undefined>(undefined);

const DEFAULT_CITY = process.env.NEXT_PUBLIC_DEFAULT_CITY || "Surat";
const STORAGE_KEY = "tf_selected_city";
const COOKIE_KEY = "tf_city";

const FALLBACK_CITIES = [
  "Ahmedabad",
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Indore",
  "Jaipur",
  "Kolkata",
  "Lucknow",
  "Mumbai",
  "Noida",
  "Pune",
  "Surat",
];

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return null;
  }
}

function writeCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

function normalizeCityValue(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const clean = raw.trim();
  if (!clean || clean.toLowerCase() === "all") return null;
  return clean;
}

function matchCanonicalCity(candidate: string, list: string[]): string {
  const lower = candidate.toLowerCase();
  const matched = list.find((c) => c.toLowerCase() === lower);
  return matched || candidate;
}

export function CityProvider({
  children,
  initialCity = DEFAULT_CITY,
}: {
  children: ReactNode;
  initialCity?: string;
}) {
  const safeInitial = normalizeCityValue(initialCity) || DEFAULT_CITY;

  // Deterministic initial state from server cookie prevents hydration mismatches
  const [selectedCity, setSelectedCityState] = useState<string>(safeInitial);
  const [availableCities, setAvailableCities] = useState<string[]>(() =>
    FALLBACK_CITIES.some((c) => c.toLowerCase() === safeInitial.toLowerCase())
      ? FALLBACK_CITIES
      : [safeInitial, ...FALLBACK_CITIES].sort()
  );
  const [isLoading, setIsLoading] = useState(true);

  const persistCity = useCallback((city: string) => {
    const normalized = normalizeCityValue(city);
    if (!normalized) return;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, normalized);
      } catch {
        // Ignore storage quota/privacy-mode errors
      }
    }
    writeCookie(COOKIE_KEY, normalized);
  }, []);

  // On mount, reconcile persisted client storage with server cookie (never clear/wipe city)
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = normalizeCityValue(localStorage.getItem(STORAGE_KEY));
    } catch {
      stored = null;
    }
    const cookieVal = normalizeCityValue(readCookie(COOKIE_KEY));
    const effective = cookieVal || stored || safeInitial;

    setSelectedCityState(effective);
    persistCity(effective);

    let active = true;
    fetch("/api/locations")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const incoming: string[] = Array.isArray(data?.cityNames) ? data.cityNames : [];
        if (incoming.length === 0) return;

        // Always guarantee the currently selected city stays in the dropdown list
        setSelectedCityState((current) => {
          const canonical = matchCanonicalCity(current, incoming);
          const merged = incoming.some((c) => c.toLowerCase() === canonical.toLowerCase())
            ? incoming
            : [canonical, ...incoming].sort();
          setAvailableCities(merged);
          persistCity(canonical);
          return canonical;
        });
      })
      .catch((err) => console.error("Error loading cities in CityContext:", err))
      .finally(() => {
        if (active) setIsLoading(false);
      });

    // Keep multiple browser tabs in sync when user changes city from top bar
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const next = normalizeCityValue(e.newValue);
      if (next) {
        setSelectedCityState(next);
        writeCookie(COOKIE_KEY, next);
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, [safeInitial, persistCity]);

  const setSelectedCity = useCallback(
    (city: string) => {
      const normalized = normalizeCityValue(city);
      if (!normalized) return;
      const canonical = matchCanonicalCity(normalized, availableCities);
      setSelectedCityState(canonical);
      setAvailableCities((prev) =>
        prev.some((c) => c.toLowerCase() === canonical.toLowerCase())
          ? prev
          : [canonical, ...prev].sort()
      );
      persistCity(canonical);
    },
    [availableCities, persistCity]
  );

  const resetCity = useCallback(() => {
    setSelectedCityState(DEFAULT_CITY);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      document.cookie = `${COOKIE_KEY}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
    }
  }, []);

  return (
    <CityContext.Provider
      value={{
        selectedCity,
        setSelectedCity,
        resetCity,
        availableCities,
        setAvailableCities,
        isLoading,
      }}
    >
      {children}
    </CityContext.Provider>
  );
}

export function useCity() {
  const context = useContext(CityContext);
  if (!context) {
    throw new Error("useCity must be used within a CityProvider");
  }
  return context;
}
