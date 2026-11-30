"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatCurrency } from "@/lib/utils";
import type { CategoryRevenue } from "@/lib/queries";

const COLORS = ["#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: CategoryRevenue;
  }>;
}

function CategoryTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-popover p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{item.category}</p>
      <p className="text-muted-foreground mt-0.5">
        {formatCurrency(item.revenue)} ({item.percentage}%)
      </p>
      <p className="text-[10px] text-primary mt-1">Click slice to filter</p>
    </div>
  );
}

export function CategoryDonutChart() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [data, setData] = useState<CategoryRevenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedCategories = searchParams.get("categories")
    ? searchParams.get("categories")!.split(",").filter(Boolean)
    : [];

  const fetchData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/categories?${searchParams.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setData(json.data);
        } else {
          throw new Error(json.error || "Failed to load category breakdown");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCategoryClick = (category: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    const next = selectedCategories.includes(category)
      ? selectedCategories.filter((c) => c !== category)
      : [...selectedCategories, category];

    if (next.length > 0) {
      params.set("categories", next.join(","));
    } else {
      params.delete("categories");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Revenue by Category</CardTitle>
        <CardDescription>Click a slice to cross-filter dashboard</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-[300px] w-full rounded-lg" />
        ) : error ? (
          <ErrorState title="Chart unavailable" message={error} onRetry={fetchData} />
        ) : data.length === 0 ? (
          <EmptyState title="No category data" message="No matching sales in this filter." />
        ) : (
          <div className="h-[300px] w-full" aria-label="Revenue by category donut chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="revenue"
                  nameKey="category"
                  cx="50%"
                  cy="45%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  onClick={(entry) => handleCategoryClick(entry.category)}
                  className="cursor-pointer focus:outline-none"
                >
                  {data.map((entry, idx) => {
                    const isSelected =
                      selectedCategories.length === 0 ||
                      selectedCategories.includes(entry.category);
                    return (
                      <Cell
                        key={entry.category}
                        fill={COLORS[idx % COLORS.length]}
                        opacity={isSelected ? 1 : 0.35}
                        stroke="hsl(var(--card))"
                        strokeWidth={2}
                      />
                    );
                  })}
                </Pie>
                <Tooltip content={<CategoryTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  wrapperStyle={{ fontSize: "12px", cursor: "pointer" }}
                  onClick={(entry) => {
                    if (entry && entry.value) {
                      handleCategoryClick(String(entry.value));
                    }
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
