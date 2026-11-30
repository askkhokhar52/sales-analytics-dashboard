import React, { Suspense } from "react";
import { Header } from "@/components/layout/Header";
import { FilterBar } from "@/components/filters/FilterBar";
import { KpiGrid } from "@/components/kpis/KpiGrid";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { CategoryDonutChart } from "@/components/charts/CategoryDonutChart";
import { RegionBarChart } from "@/components/charts/RegionBarChart";
import { TopProductsChart } from "@/components/charts/TopProductsChart";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { Skeleton } from "@/components/ui/skeleton";

function DashboardSkeleton() {
  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-[360px] w-full rounded-xl lg:col-span-2" />
        <Skeleton className="h-[360px] w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-[340px] w-full rounded-xl" />
        <Skeleton className="h-[340px] w-full rounded-xl lg:col-span-2" />
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />

      <Suspense fallback={<div className="h-14 border-b border-border bg-background" />}>
        <FilterBar />
      </Suspense>

      <main className="flex-1">
        <Suspense fallback={<DashboardSkeleton />}>
          <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            {/* 4 KPI Cards */}
            <section aria-label="Key Performance Indicators">
              <KpiGrid />
            </section>

            {/* Primary Charts Row */}
            <section
              aria-label="Revenue Trends and Category Breakdown"
              className="grid grid-cols-1 gap-6 lg:grid-cols-3"
            >
              <RevenueChart />
              <CategoryDonutChart />
            </section>

            {/* Secondary Charts Row */}
            <section
              aria-label="Regional Performance and Top Products"
              className="grid grid-cols-1 gap-6 lg:grid-cols-3"
            >
              <RegionBarChart />
              <TopProductsChart />
            </section>

            {/* Orders Data Table */}
            <section aria-label="Recent Orders">
              <OrdersTable />
            </section>
          </div>
        </Suspense>
      </main>
    </div>
  );
}
