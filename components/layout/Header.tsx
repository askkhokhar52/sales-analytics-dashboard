"use client";

import React from "react";
import { BarChart3, Database, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/badge";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/80 backdrop-blur-md transition-colors">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Sales Analytics
              </h1>
              <Badge variant="outline" className="hidden text-[10px] font-semibold text-primary border-primary/30 sm:inline-flex">
                <Sparkles className="mr-1 h-3 w-3 text-primary" /> Live PostgreSQL
              </Badge>
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Interactive revenue, order velocity & regional performance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 md:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
            </span>
            <Database className="h-3.5 w-3.5" />
            <span>Database Online</span>
          </div>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
