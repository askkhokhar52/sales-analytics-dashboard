import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatPercent } from "@/lib/utils";

interface KpiCardProps {
  title: string;
  value: string;
  changePercent: number;
  icon: React.ReactNode;
  loading?: boolean;
}

export function KpiCard({
  title,
  value,
  changePercent,
  icon,
  loading = false,
}: KpiCardProps) {
  if (loading) {
    return (
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <div className="mt-3">
            <Skeleton className="h-8 w-36" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const isPositive = changePercent > 0;
  const isNeutral = changePercent === 0;

  return (
    <Card className="hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
        </div>

        <div className="mt-2">
          <h3 className="text-2xl font-bold tracking-tight text-foreground">
            {value}
          </h3>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs">
          <div
            className={cn(
              "flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium",
              isNeutral
                ? "bg-muted text-muted-foreground"
                : isPositive
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            )}
          >
            {isNeutral ? (
              <Minus className="h-3 w-3" />
            ) : isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>{formatPercent(changePercent)}</span>
          </div>
          <span className="text-muted-foreground">vs. previous period</span>
        </div>
      </CardContent>
    </Card>
  );
}
