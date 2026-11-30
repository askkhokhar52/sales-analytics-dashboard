"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  RotateCcw,
  MapPin,
  Tag,
  X,
  Check,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RangePreset } from "@/lib/filters";

interface FilterOptions {
  categories: string[];
  regions: string[];
  minDate: string | null;
  maxDate: string | null;
}

export function FilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL state
  const currentRange = (searchParams.get("range") as RangePreset) || "30d";
  const customFrom = searchParams.get("from") || "";
  const customTo = searchParams.get("to") || "";
  const selectedRegions = searchParams.get("regions")
    ? searchParams.get("regions")!.split(",").filter(Boolean)
    : [];
  const selectedCategories = searchParams.get("categories")
    ? searchParams.get("categories")!.split(",").filter(Boolean)
    : [];

  // Dropdown open states
  const [rangeOpen, setRangeOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  // Custom date picker temporary inputs
  const [tempFrom, setTempFrom] = useState(customFrom);
  const [tempTo, setTempTo] = useState(customTo);

  // Dynamic filter options from DB
  const [options, setOptions] = useState<FilterOptions>({
    categories: [],
    regions: [],
    minDate: null,
    maxDate: null,
  });

  const rangeRef = useRef<HTMLDivElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (rangeRef.current && !rangeRef.current.contains(event.target as Node)) {
        setRangeOpen(false);
      }
      if (regionRef.current && !regionRef.current.contains(event.target as Node)) {
        setRegionOpen(false);
      }
      if (categoryRef.current && !categoryRef.current.contains(event.target as Node)) {
        setCategoryOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch filter options on mount
  useEffect(() => {
    fetch("/api/filter-options")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setOptions(json.data);
        }
      })
      .catch((err) => console.error("Error fetching filter options:", err));
  }, []);

  // Helper to push URL params
  const updateQuery = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    // Reset table page to 1 on any filter change
    params.set("page", "1");

    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === "" || val === undefined) {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleSelectPreset = (preset: RangePreset) => {
    if (preset === "custom") {
      updateQuery({ range: "custom", from: tempFrom || "2023-01-01", to: tempTo || new Date().toISOString().slice(0, 10) });
    } else {
      updateQuery({ range: preset, from: null, to: null });
    }
    setRangeOpen(false);
  };

  const applyCustomDates = () => {
    if (tempFrom && tempTo) {
      updateQuery({ range: "custom", from: tempFrom, to: tempTo });
      setRangeOpen(false);
    }
  };

  const toggleRegion = (region: string) => {
    const next = selectedRegions.includes(region)
      ? selectedRegions.filter((r) => r !== region)
      : [...selectedRegions, region];
    updateQuery({ regions: next.length > 0 ? next.join(",") : null });
  };

  const toggleCategory = (category: string) => {
    const next = selectedCategories.includes(category)
      ? selectedCategories.filter((c) => c !== category)
      : [...selectedCategories, category];
    updateQuery({ categories: next.length > 0 ? next.join(",") : null });
  };

  const resetAllFilters = () => {
    router.replace(pathname, { scroll: false });
    setTempFrom("");
    setTempTo("");
  };

  const hasActiveFilters =
    currentRange !== "30d" ||
    selectedRegions.length > 0 ||
    selectedCategories.length > 0 ||
    Boolean(customFrom) ||
    Boolean(customTo);

  const getRangeLabel = () => {
    switch (currentRange) {
      case "30d":
        return "Last 30 days";
      case "90d":
        return "Last 90 days";
      case "12m":
        return "Last 12 months";
      case "custom":
        return customFrom && customTo ? `${customFrom} → ${customTo}` : "Custom range";
      default:
        return "Last 30 days";
    }
  };

  return (
    <div className="sticky top-16 z-30 w-full border-b border-border bg-background/95 backdrop-blur shadow-xs">
      <div className="container mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left filters: Date, Region, Category */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center text-xs font-medium text-muted-foreground mr-1">
              <Filter className="mr-1.5 h-3.5 w-3.5" />
              <span>Filters:</span>
            </div>

            {/* Date Range Selector */}
            <div className="relative" ref={rangeRef}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRangeOpen(!rangeOpen)}
                className="h-8 gap-1.5 text-xs font-normal"
              >
                <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                <span>{getRangeLabel()}</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>

              {rangeOpen && (
                <div className="absolute left-0 mt-1.5 w-64 rounded-xl border border-border bg-popover p-2 shadow-lg z-50 animate-in fade-in-50 zoom-in-95">
                  <div className="space-y-1">
                    {[
                      { id: "30d", label: "Last 30 days" },
                      { id: "90d", label: "Last 90 days" },
                      { id: "12m", label: "Last 12 months" },
                      { id: "custom", label: "Custom Range" },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.id as RangePreset)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                          currentRange === p.id
                            ? "bg-primary text-primary-foreground font-medium"
                            : "hover:bg-muted text-foreground"
                        }`}
                      >
                        <span>{p.label}</span>
                        {currentRange === p.id && <Check className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>

                  {currentRange === "custom" && (
                    <div className="mt-3 border-t border-border pt-3 space-y-2">
                      <div>
                        <label className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">
                          Start Date
                        </label>
                        <input
                          type="date"
                          value={tempFrom}
                          onChange={(e) => setTempFrom(e.target.value)}
                          className="w-full rounded-md border border-input bg-card px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">
                          End Date
                        </label>
                        <input
                          type="date"
                          value={tempTo}
                          onChange={(e) => setTempTo(e.target.value)}
                          className="w-full rounded-md border border-input bg-card px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <Button
                        size="sm"
                        className="w-full h-7 text-xs mt-2"
                        onClick={applyCustomDates}
                      >
                        Apply Dates
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Region Multi-Select */}
            <div className="relative" ref={regionRef}>
              <Button
                variant={selectedRegions.length > 0 ? "default" : "outline"}
                size="sm"
                onClick={() => setRegionOpen(!regionOpen)}
                className="h-8 gap-1.5 text-xs font-normal"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>
                  {selectedRegions.length === 0
                    ? "All Regions"
                    : `${selectedRegions.length} Region${selectedRegions.length > 1 ? "s" : ""}`}
                </span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>

              {regionOpen && (
                <div className="absolute left-0 mt-1.5 w-56 rounded-xl border border-border bg-popover p-2 shadow-lg z-50 animate-in fade-in-50 zoom-in-95">
                  <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Select Regions
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {(options.regions.length > 0
                      ? options.regions
                      : ["North America", "Europe", "Asia", "Middle East", "South America"]
                    ).map((region) => {
                      const isSelected = selectedRegions.includes(region);
                      return (
                        <button
                          key={region}
                          type="button"
                          onClick={() => toggleRegion(region)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                            isSelected
                              ? "bg-primary/10 text-primary font-medium"
                              : "hover:bg-muted text-foreground"
                          }`}
                        >
                          <span>{region}</span>
                          {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Category Multi-Select */}
            <div className="relative" ref={categoryRef}>
              <Button
                variant={selectedCategories.length > 0 ? "default" : "outline"}
                size="sm"
                onClick={() => setCategoryOpen(!categoryOpen)}
                className="h-8 gap-1.5 text-xs font-normal"
              >
                <Tag className="h-3.5 w-3.5" />
                <span>
                  {selectedCategories.length === 0
                    ? "All Categories"
                    : `${selectedCategories.length} Categor${selectedCategories.length > 1 ? "ies" : "y"}`}
                </span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>

              {categoryOpen && (
                <div className="absolute left-0 mt-1.5 w-56 rounded-xl border border-border bg-popover p-2 shadow-lg z-50 animate-in fade-in-50 zoom-in-95">
                  <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Select Categories
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {(options.categories.length > 0
                      ? options.categories
                      : ["Electronics", "Clothing", "Home & Kitchen", "Sports", "Books"]
                    ).map((cat) => {
                      const isSelected = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                            isSelected
                              ? "bg-primary/10 text-primary font-medium"
                              : "hover:bg-muted text-foreground"
                          }`}
                        >
                          <span>{cat}</span>
                          {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right actions: Reset Filters Button */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetAllFilters}
              className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </Button>
          )}
        </div>

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/50">
            <span className="text-[11px] text-muted-foreground mr-1">Active:</span>

            {currentRange !== "30d" && (
              <Badge variant="secondary" className="gap-1 text-[11px] py-0.5">
                <span>{getRangeLabel()}</span>
                <button
                  type="button"
                  onClick={() => handleSelectPreset("30d")}
                  className="rounded-full hover:bg-muted p-0.5"
                  aria-label="Remove date filter"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}

            {selectedRegions.map((region) => (
              <Badge key={region} variant="secondary" className="gap-1 text-[11px] py-0.5">
                <span>{region}</span>
                <button
                  type="button"
                  onClick={() => toggleRegion(region)}
                  className="rounded-full hover:bg-muted p-0.5"
                  aria-label={`Remove ${region} filter`}
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            ))}

            {selectedCategories.map((cat) => (
              <Badge key={cat} variant="secondary" className="gap-1 text-[11px] py-0.5">
                <span>{cat}</span>
                <button
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className="rounded-full hover:bg-muted p-0.5"
                  aria-label={`Remove ${cat} filter`}
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
