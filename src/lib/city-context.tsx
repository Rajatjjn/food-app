"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useSearchParams, useRouter } from "next/navigation";

interface CityContextType {
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  availableCities: string[];
  setAvailableCities: (cities: string[]) => void;
  isLoading: boolean;
}

const CityContext = createContext<CityContextType | undefined>(undefined);

const DEFAULT_CITY = "Pune";

export function CityProvider({
  children,
  initialCity = DEFAULT_CITY,
}: {
  children: ReactNode;
  initialCity?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Read cookie helper
  const getCookie = (name: string): string | null => {
    if (typeof document === "undefined") return null;
    const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
    return match ? decodeURIComponent(match[2]) : null;
  };

  // Set cookie helper with 1 year expiration
  const setCookie = (name: string, value: string) => {
    if (typeof document === "undefined") return;
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
  };

  // Lazily initialize synchronously so there is zero flash of Pune and zero race condition on refresh
  const [selectedCity, setSelectedCityState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const urlCity = new URLSearchParams(window.location.search).get("city");
      if (urlCity && urlCity.trim() && urlCity !== "All") {
        return urlCity.trim();
      }
      const stored = localStorage.getItem("tf_selected_city");
      if (stored && stored.trim()) {
        return stored.trim();
      }
      const match = document.cookie.match(/(^| )tf_city=([^;]+)/);
      if (match && match[2]) {
        return decodeURIComponent(match[2]).trim();
      }
    }
    return initialCity || DEFAULT_CITY;
  });

  const [availableCities, setAvailableCities] = useState<string[]>([
    "Pune",
    "Surat",
    "Noida",
    "Delhi",
    "Mumbai",
    "Bengaluru",
    "Ahmedabad",
    "Jaipur",
    "Hyderabad",
    "Indore",
    "Lucknow",
    "Kolkata",
    "Chennai",
  ]);
  const [isLoading, setIsLoading] = useState(true);

  // Synchronize on mount and load dynamic locations
  useEffect(() => {
    const urlCity = searchParams?.get("city");
    const storedCity = typeof window !== "undefined" ? localStorage.getItem("tf_selected_city") : null;
    const cookieCity = getCookie("tf_city");

    let effectiveCity = selectedCity;
    if (urlCity && urlCity.trim() && urlCity !== "All") {
      effectiveCity = urlCity.trim();
    } else if (storedCity && storedCity.trim()) {
      effectiveCity = storedCity.trim();
    } else if (cookieCity && cookieCity.trim()) {
      effectiveCity = cookieCity.trim();
    }

    if (effectiveCity !== selectedCity) {
      setSelectedCityState(effectiveCity);
    }

    if (typeof window !== "undefined") {
      localStorage.setItem("tf_selected_city", effectiveCity);
    }
    setCookie("tf_city", effectiveCity);

    // Fetch dynamic cities from location API
    fetch("/api/locations")
      .then((res) => res.json())
      .then((data) => {
        if (data.cityNames && data.cityNames.length > 0) {
          setAvailableCities(data.cityNames);
        }
      })
      .catch((err) => console.error("Error loading cities in CityContext:", err))
      .finally(() => setIsLoading(false));
  }, []);

  // Listen for searchParams changes (e.g. user clicks a city link or back/forward)
  useEffect(() => {
    const urlCity = searchParams?.get("city");
    if (urlCity && urlCity.trim() && urlCity !== "All" && urlCity.trim() !== selectedCity) {
      const cleanCity = urlCity.trim();
      setSelectedCityState(cleanCity);
      if (typeof window !== "undefined") {
        localStorage.setItem("tf_selected_city", cleanCity);
      }
      setCookie("tf_city", cleanCity);
    }
  }, [searchParams]);

  const setSelectedCity = (city: string) => {
    if (!city) return;
    const cleanCity = city.trim();
    setSelectedCityState(cleanCity);

    if (typeof window !== "undefined") {
      localStorage.setItem("tf_selected_city", cleanCity);
      window.dispatchEvent(new CustomEvent("cityChange", { detail: cleanCity }));
    }
    setCookie("tf_city", cleanCity);
  };

  return (
    <CityContext.Provider
      value={{
        selectedCity,
        setSelectedCity,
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
