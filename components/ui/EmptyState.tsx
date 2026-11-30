"use client";

import React from "react";
import { Inbox, RotateCcw } from "lucide-react";
import { Button } from "./button";

interface EmptyStateProps {
  title?: string;
  message?: string;
  onResetFilters?: () => void;
}

export function EmptyState({
  title = "No data found",
  message = "No orders or records match your current filter selection.",
  onResetFilters,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground mb-3">
        <Inbox className="h-6 w-6" />
      </div>
      <h4 className="text-base font-semibold text-foreground">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{message}</p>
      {onResetFilters && (
        <Button
          variant="outline"
          size="sm"
          onClick={onResetFilters}
          className="mt-4 gap-2"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset all filters
        </Button>
      )}
    </div>
  );
}
