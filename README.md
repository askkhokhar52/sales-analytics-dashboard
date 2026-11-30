# Sales Analytics Dashboard

A production-quality, interactive Sales Analytics Dashboard built with **Next.js 15 (App Router)**, **TypeScript (strict)**, **Tailwind CSS**, **Recharts**, **Zod**, and **PostgreSQL (`pg`)**.

## Features

- **Sticky Header & Filter Bar**:
  - Date range picker with presets (`Last 30 days`, `Last 90 days`, `Last 12 months`, `Custom`)
  - Multi-select Region & Category filters populated from PostgreSQL
  - URL search param synchronization for shareable, refresh-persistent views
  - One-click active filter chips & "Reset filters" button
- **4 KPI Cards**:
  - Total Revenue, Total Orders, Average Order Value, Active Customers
  - Percentage change vs. the previous period of equal length with trend indicators
- **Interactive Charts (Recharts) with Cross-Filtering**:
  - **Revenue & Orders Over Time**: Dual-axis Area/Line chart (daily or monthly granularity based on range)
  - **Revenue by Category**: Donut chart (click a slice or legend item to cross-filter)
  - **Revenue by Region**: Horizontal bar chart (click a bar to cross-filter)
  - **Top 5 Products by Revenue**: Bar chart with profit and unit volume tooltips
- **Server-Driven Orders Table**:
  - Server-side pagination, column sorting, and debounced customer name search
  - Color-coded status badges (`completed`, `shipped`, `pending`, `cancelled`, `refunded`)
- **CSV Export**:
  - Exports all orders matching the current active filters
- **UX & Polish**:
  - Light/Dark mode toggle (`next-themes`)
  - Responsive layout (mobile to desktop)
  - Loading skeletons, empty states, and retryable error states

## Tech Stack

- **Framework**: Next.js 15 (App Router) + TypeScript
- **Styling**: Tailwind CSS + Lucide Icons
- **Charts**: Recharts
- **Database**: PostgreSQL via `pg` (`node-postgres` pooled client in `lib/db.ts`) with `@electric-sql/pglite` fallback when `DATABASE_URL` is not configured
- **Validation**: Zod (`lib/filters.ts`)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create `.env.local` in the project root:
   ```env
   DATABASE_URL=postgresql://postgres:[YOUR_PASSWORD]@db.your-project.supabase.co:5432/postgres
   ```
   *(If `DATABASE_URL` is omitted, the app automatically initializes an embedded PostgreSQL engine using `dashboard_schema.sql` for local development.)*

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Lint & Production Build**:
   ```bash
   npm run lint
   npm run build
   ```
