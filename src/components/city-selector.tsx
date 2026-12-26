"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { MapPin, ChevronDown, Check, Search, X } from "lucide-react";

interface CitySelectorProps {
  selectedCity: string;
  availableCities: string[];
  onSelectCity: (city: string) => void;
  compact?: boolean;
  align?: "left" | "right";
}

export function CitySelector({
  selectedCity,
  availableCities,
  onSelectCity,
  compact = false,
  align = "left",
}: CitySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableCities;
    return availableCities.filter((city) => city.toLowerCase().includes(q));
  }, [availableCities, query]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Reset search and highlight when opening/closing
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      const activeIdx = availableCities.findIndex(
        (c) => c.toLowerCase() === selectedCity.toLowerCase()
      );
      setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0);

      // Focus search input only on desktop so mobile keyboard doesn't jump over the list
      if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) {
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  }, [isOpen, availableCities, selectedCity]);

  // Keep highlighted option visible when navigating with keyboard
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, isOpen]);

  const handleSelect = (city: string) => {
    onSelectCity(city);
    setIsOpen(false);
  };

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredCities.length === 0 ? -1 : (prev + 1) % filteredCities.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredCities.length === 0
          ? -1
          : (prev - 1 + filteredCities.length) % filteredCities.length
      );
    } else if (e.key === "Enter" && highlightedIndex >= 0 && filteredCities[highlightedIndex]) {
      e.preventDefault();
      handleSelect(filteredCities[highlightedIndex]);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Trigger Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select city, currently ${selectedCity}`}
        className={`flex items-center rounded-full border transition-all duration-150 focus:outline-none ${
          compact ? "gap-1 pl-2.5 pr-2 py-1 text-xs" : "gap-2 pl-3 pr-2.5 py-1.5 text-xs"
        } ${
          isOpen
            ? "bg-white border-brand-400 ring-2 ring-brand-500/20 shadow-sm text-stone-900"
            : "bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100/90 hover:to-orange-100/90 border-amber-200/90 hover:border-amber-300 shadow-xs text-stone-900"
        }`}
      >
        <MapPin
          className={`${compact ? "w-3 h-3" : "w-3.5 h-3.5"} text-brand-600 shrink-0`}
        />
        <span
          className={`font-bold tracking-tight ${
            compact ? "max-w-[92px] truncate" : "max-w-[140px] truncate"
          }`}
        >
          {selectedCity}
        </span>
        <ChevronDown
          className={`${
            compact ? "w-3 h-3" : "w-3.5 h-3.5"
          } text-amber-700 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-brand-600" : ""
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          onKeyDown={handleListKeyDown}
          className={`absolute top-full mt-2 w-64 sm:w-72 rounded-2xl bg-white border border-stone-200/90 shadow-floating overflow-hidden z-50 dropdown-enter ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {/* Header + Search */}
          <div className="p-2.5 border-b border-stone-100 bg-gradient-to-b from-amber-50/60 to-white">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Select City
              </span>
              <span className="text-[11px] font-medium text-stone-400">
                {availableCities.length} {availableCities.length === 1 ? "city" : "cities"}
              </span>
            </div>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                placeholder="Search city..."
                aria-label="Search city"
                className="w-full pl-8 pr-7 py-1.5 text-xs font-medium text-stone-800 placeholder:text-stone-400 bg-stone-50 border border-stone-200/80 rounded-xl focus:outline-none focus:bg-white focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15 transition-all"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setHighlightedIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 p-0.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <ul
            ref={listRef}
            role="listbox"
            aria-label="Available cities"
            className="max-h-64 overflow-y-auto p-1.5 space-y-0.5"
          >
            {filteredCities.length === 0 ? (
              <li className="px-3 py-6 text-center">
                <MapPin className="w-5 h-5 text-stone-300 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-stone-600">No cities found</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Try another search term
                </p>
              </li>
            ) : (
              filteredCities.map((city, idx) => {
                const isSelected = city.toLowerCase() === selectedCity.toLowerCase();
                const isHighlighted = idx === highlightedIndex;

                return (
                  <li
                    key={city}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(city)}
                    className={`group flex items-center justify-between px-3 py-2 rounded-xl text-sm cursor-pointer transition-all duration-100 ${
                      isSelected
                        ? "bg-gradient-to-r from-brand-50 to-amber-50 text-brand-700 font-bold border border-brand-200/70"
                        : isHighlighted
                        ? "bg-amber-50/70 text-stone-900 font-medium border border-transparent"
                        : "text-stone-700 font-medium hover:bg-amber-50/70 hover:text-brand-700 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? "bg-brand-600 text-white shadow-xs"
                            : "bg-stone-100 text-stone-400 group-hover:bg-amber-100 group-hover:text-brand-600"
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{city}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-4 h-4 text-brand-600 shrink-0 ml-2" strokeWidth={2.5} />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
