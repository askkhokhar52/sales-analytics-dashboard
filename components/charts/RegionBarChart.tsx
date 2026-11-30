"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatCurrency, formatCompactCurrency, formatNumber } from "@/lib/utils";
import type { RegionRevenue } from "@/lib/queries";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: RegionRevenue;
  }>;
}

function RegionTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-popover p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{item.region}</p>
      <p className="text-muted-foreground mt-0.5">
        Revenue: <span className="font-medium text-foreground">{formatCurrency(item.revenue)}</span>
      </p>
      <p className="text-muted-foreground">
        Orders: <span className="font-medium text-foreground">{formatNumber(item.orders)}</span>
      </p>
      <p className="text-[10px] text-primary mt-1">Click bar to filter</p>
    </div>
  );
}

export function RegionBarChart() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [data, setData] = useState<RegionRevenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedRegions = searchParams.get("regions")
    ? searchParams.get("regions")!.split(",").filter(Boolean)
    : [];

  const fetchData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/regions?${searchParams.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setData(json.data);
        } else {
          throw new Error(json.error || "Failed to load region breakdown");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRegionClick = (region: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    const next = selectedRegions.includes(region)
      ? selectedRegions.filter((r) => r !== region)
      : [...selectedRegions, region];

    if (next.length > 0) {
      params.set("regions", next.join(","));
    } else {
      params.delete("regions");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Revenue by Region</CardTitle>
        <CardDescription>Click a bar to cross-filter dashboard</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-[280px] w-full rounded-lg" />
        ) : error ? (
          <ErrorState title="Chart unavailable" message={error} onRetry={fetchData} />
        ) : data.length === 0 ? (
          <EmptyState title="No region data" message="No matching sales in this filter." />
        ) : (
          <div className="h-[280px] w-full" aria-label="Revenue by region horizontal bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  width={98}
                  tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<RegionTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
                <Bar
                  dataKey="revenue"
                  radius={[0, 6, 6, 0]}
                  barSize={26}
                  onClick={(entry) => {
                    if (entry && entry.region) {
                      handleRegionClick(String(entry.region));
                    }
                  }}
                  className="cursor-pointer"
                >
                  {data.map((entry) => {
                    const isSelected =
                      selectedRegions.length === 0 || selectedRegions.includes(entry.region);
                    return (
                      <Cell
                        key={entry.region}
                        fill="hsl(var(--primary))"
                        opacity={isSelected ? 0.9 : 0.3}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
