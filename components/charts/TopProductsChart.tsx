"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatCurrency, formatCompactCurrency, formatNumber } from "@/lib/utils";
import type { TopProduct } from "@/lib/queries";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: TopProduct;
  }>;
}

function ProductTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-popover p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-foreground">{item.name}</p>
      <p className="text-[11px] text-muted-foreground mb-1">{item.category}</p>
      <p className="text-muted-foreground">
        Revenue: <span className="font-medium text-foreground">{formatCurrency(item.revenue)}</span>
      </p>
      <p className="text-muted-foreground">
        Profit: <span className="font-medium text-emerald-600 dark:text-emerald-400">{formatCurrency(item.profit)}</span>
      </p>
      <p className="text-muted-foreground">
        Units Sold: <span className="font-medium text-foreground">{formatNumber(item.unitsSold)}</span>
      </p>
    </div>
  );
}

export function TopProductsChart() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/top-products?${searchParams.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setData(json.data);
        } else {
          throw new Error(json.error || "Failed to load top products");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <Card className="col-span-1 lg:col-span-2">
      <CardHeader className="pb-2">
        <CardTitle>Top 5 Products by Revenue</CardTitle>
        <CardDescription>Best-performing SKUs with profit and unit volume</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-[280px] w-full rounded-lg" />
        ) : error ? (
          <ErrorState title="Chart unavailable" message={error} onRetry={fetchData} />
        ) : data.length === 0 ? (
          <EmptyState title="No product data" message="No matching product sales in this filter." />
        ) : (
          <div className="h-[280px] w-full" aria-label="Top 5 products by revenue bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip content={<ProductTooltip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="hsl(var(--primary))"
                  radius={[6, 6, 0, 0]}
                  barSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
