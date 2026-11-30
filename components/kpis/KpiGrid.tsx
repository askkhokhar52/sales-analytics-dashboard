"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { DollarSign, ShoppingBag, CreditCard, Users } from "lucide-react";
import { KpiCard } from "./KpiCard";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { KpiSummaryData } from "@/lib/queries";

export function KpiGrid() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<KpiSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchKpis = useCallback(() => {
    setLoading(true);
    setError(null);
    const queryString = searchParams.toString();
    fetch(`/api/kpis?${queryString}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success && json.data) {
          setData(json.data);
        } else {
          throw new Error(json.error || "Failed to load KPIs");
        }
      })
      .catch((err) => {
        console.error("Error loading KPI summary:", err);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchKpis();
  }, [fetchKpis]);

  if (error) {
    return (
      <div className="col-span-full">
        <ErrorState
          title="Could not load KPI summary"
          message={error}
          onRetry={fetchKpis}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Total Revenue"
        value={data ? formatCurrency(data.totalRevenue.value) : "$0.00"}
        changePercent={data ? data.totalRevenue.changePercent : 0}
        icon={<DollarSign className="h-5 w-5" />}
        loading={loading}
      />
      <KpiCard
        title="Total Orders"
        value={data ? formatNumber(data.totalOrders.value) : "0"}
        changePercent={data ? data.totalOrders.changePercent : 0}
        icon={<ShoppingBag className="h-5 w-5" />}
        loading={loading}
      />
      <KpiCard
        title="Average Order Value"
        value={data ? formatCurrency(data.avgOrderValue.value) : "$0.00"}
        changePercent={data ? data.avgOrderValue.changePercent : 0}
        icon={<CreditCard className="h-5 w-5" />}
        loading={loading}
      />
      <KpiCard
        title="Active Customers"
        value={data ? formatNumber(data.activeCustomers.value) : "0"}
        changePercent={data ? data.activeCustomers.changePercent : 0}
        icon={<Users className="h-5 w-5" />}
        loading={loading}
      />
    </div>
  );
}
