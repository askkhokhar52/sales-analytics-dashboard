"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExportButton } from "./ExportButton";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import type { OrderRow, OrdersResult } from "@/lib/queries";

type SortKey = "order_id" | "customer" | "region" | "status" | "total_amount" | "order_date";

function getStatusVariant(status: string) {
  switch (status.toLowerCase()) {
    case "completed":
      return "success";
    case "shipped":
      return "info";
    case "pending":
      return "warning";
    case "cancelled":
      return "destructive";
    case "refunded":
      return "purple";
    default:
      return "secondary";
  }
}

export function OrdersTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const page = Number(searchParams.get("page") || "1");
  const limit = Number(searchParams.get("limit") || "10");
  const sort = (searchParams.get("sort") as SortKey) || "order_date";
  const order = (searchParams.get("order") as "asc" | "desc") || "desc";
  const urlSearch = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [data, setData] = useState<OrdersResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  // Debounced search sync to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== urlSearch) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", "1");
        if (searchInput.trim()) {
          params.set("search", searchInput.trim());
        } else {
          params.delete("search");
        }
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, searchParams, pathname, router]);

  const fetchOrders = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/orders?${searchParams.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success) {
          setData({
            orders: json.orders,
            total: json.total,
            page: json.page,
            limit: json.limit,
            totalPages: json.totalPages,
          });
        } else {
          throw new Error(json.error || "Failed to load orders");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => params.set(k, v));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleSort = (column: SortKey) => {
    const nextOrder = sort === column && order === "desc" ? "asc" : "desc";
    updateParams({ sort: column, order: nextOrder, page: "1" });
  };

  const renderSortIcon = (column: SortKey) => {
    if (sort !== column) {
      return <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 opacity-40" />;
    }
    return order === "asc" ? (
      <ArrowUp className="ml-1.5 h-3.5 w-3.5 text-primary" />
    ) : (
      <ArrowDown className="ml-1.5 h-3.5 w-3.5 text-primary" />
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Recent Orders</CardTitle>
          <CardDescription>
            {data
              ? `Showing ${formatNumber(data.orders.length)} of ${formatNumber(data.total)} matching orders`
              : "Server-side paginated order history"}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search customer name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8"
              aria-label="Search orders by customer name"
            />
          </div>
          <ExportButton />
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <ErrorState title="Could not load orders" message={error} onRetry={fetchOrders} />
        ) : !data || data.orders.length === 0 ? (
          <EmptyState
            title="No orders found"
            message="No orders match your current search or filter criteria."
            onResetFilters={() => {
              setSearchInput("");
              router.replace(pathname, { scroll: false });
            }}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("order_id")}
                        className="inline-flex items-center hover:text-foreground"
                      >
                        Order ID {renderSortIcon("order_id")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("customer")}
                        className="inline-flex items-center hover:text-foreground"
                      >
                        Customer {renderSortIcon("customer")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("region")}
                        className="inline-flex items-center hover:text-foreground"
                      >
                        Region {renderSortIcon("region")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("status")}
                        className="inline-flex items-center hover:text-foreground"
                      >
                        Status {renderSortIcon("status")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("total_amount")}
                        className="inline-flex items-center justify-end hover:text-foreground"
                      >
                        Total {renderSortIcon("total_amount")}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort("order_date")}
                        className="inline-flex items-center justify-end hover:text-foreground"
                      >
                        Date {renderSortIcon("order_date")}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {data.orders.map((row: OrderRow) => (
                    <tr
                      key={row.orderId}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-foreground">
                        #{row.orderId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{row.customer}</div>
                        <div className="text-xs text-muted-foreground">{row.email}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {row.region}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={getStatusVariant(row.status)} className="capitalize">
                          {row.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-foreground">
                        {formatCurrency(row.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-muted-foreground">
                        {formatDate(row.orderDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-xs text-muted-foreground">
                Page <span className="font-medium text-foreground">{data.page}</span> of{" "}
                <span className="font-medium text-foreground">{data.totalPages}</span> ({formatNumber(data.total)} orders)
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ page: String(page - 1), limit: String(limit) })}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.totalPages}
                  onClick={() => updateParams({ page: String(page + 1), limit: String(limit) })}
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
