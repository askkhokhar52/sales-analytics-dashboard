import { query } from "./db";
import {
  type FilterParams,
  type OrdersQueryParams,
  computeDateWindows,
} from "./filters";

export interface KpiMetric {
  value: number;
  previousValue: number;
  changePercent: number;
}

export interface KpiSummaryData {
  totalRevenue: KpiMetric;
  totalOrders: KpiMetric;
  avgOrderValue: KpiMetric;
  activeCustomers: KpiMetric;
}

export interface RevenuePoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface CategoryRevenue {
  category: string;
  revenue: number;
  percentage: number;
}

export interface RegionRevenue {
  region: string;
  revenue: number;
  orders: number;
}

export interface TopProduct {
  productId: number;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
  profit: number;
}

export interface OrderRow {
  orderId: number;
  customerId: number;
  customer: string;
  email: string;
  region: string;
  status: string;
  totalAmount: number;
  orderDate: string;
}

export interface OrdersResult {
  orders: OrderRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Builds dynamic WHERE conditions and parameterized values for SQL queries.
 */
function buildFilterClauses(
  filters: FilterParams,
  dateColumn: string = "o.order_date",
  startDate?: Date,
  endDate?: Date,
  startParamIndex: number = 1
) {
  const conditions: string[] = [
    "o.status IN ('completed', 'shipped', 'pending')",
  ];
  const params: unknown[] = [];
  let paramIdx = startParamIndex;

  if (startDate) {
    conditions.push(`${dateColumn} >= $${paramIdx++}`);
    params.push(startDate.toISOString());
  }

  if (endDate) {
    conditions.push(`${dateColumn} <= $${paramIdx++}`);
    params.push(endDate.toISOString());
  }

  if (filters.regions && filters.regions.length > 0) {
    conditions.push(`cu.region = ANY($${paramIdx++})`);
    params.push(filters.regions);
  }

  if (filters.categories && filters.categories.length > 0) {
    conditions.push(`c.name = ANY($${paramIdx++})`);
    params.push(filters.categories);
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
    nextParamIdx: paramIdx,
  };
}

function calculateChange(current: number, previous: number): number {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

/**
 * Get 4 KPI cards: Total Revenue, Total Orders, Average Order Value, Active Customers
 * with % change vs previous period of equal length.
 */
export async function getKpis(filters: FilterParams): Promise<KpiSummaryData> {
  const { currentStart, currentEnd, previousStart, previousEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const hasCategoryFilter = filters.categories && filters.categories.length > 0;

  async function queryPeriod(start: Date, end: Date) {
    if (hasCategoryFilter) {
      const { whereClause, params } = buildFilterClauses(filters, "o.order_date", start, end, 1);
      const sql = `
        SELECT
          COALESCE(SUM(oi.quantity * oi.unit_price), 0)::numeric AS total_revenue,
          COUNT(DISTINCT o.order_id)::bigint                     AS total_orders,
          COUNT(DISTINCT o.customer_id)::bigint                  AS active_customers
        FROM orders o
        JOIN customers cu ON cu.customer_id = o.customer_id
        JOIN order_items oi ON oi.order_id = o.order_id
        JOIN products p ON p.product_id = oi.product_id
        JOIN categories c ON c.category_id = p.category_id
        ${whereClause};
      `;
      const { rows } = await query<{
        total_revenue: string;
        total_orders: string;
        active_customers: string;
      }>(sql, params);
      const rev = Number(rows[0]?.total_revenue || 0);
      const ord = Number(rows[0]?.total_orders || 0);
      const cust = Number(rows[0]?.active_customers || 0);
      const aov = ord > 0 ? Number((rev / ord).toFixed(2)) : 0;
      return { totalRevenue: rev, totalOrders: ord, avgOrderValue: aov, activeCustomers: cust };
    } else {
      const { whereClause, params } = buildFilterClauses(filters, "o.order_date", start, end, 1);
      const sql = `
        SELECT
          COALESCE(SUM(o.total_amount), 0)::numeric                 AS total_revenue,
          COUNT(o.order_id)::bigint                                 AS total_orders,
          COALESCE(ROUND(AVG(o.total_amount), 2), 0)::numeric       AS avg_order_value,
          COUNT(DISTINCT o.customer_id)::bigint                     AS active_customers
        FROM orders o
        JOIN customers cu ON cu.customer_id = o.customer_id
        ${whereClause};
      `;
      const { rows } = await query<{
        total_revenue: string;
        total_orders: string;
        avg_order_value: string;
        active_customers: string;
      }>(sql, params);
      return {
        totalRevenue: Number(rows[0]?.total_revenue || 0),
        totalOrders: Number(rows[0]?.total_orders || 0),
        avgOrderValue: Number(rows[0]?.avg_order_value || 0),
        activeCustomers: Number(rows[0]?.active_customers || 0),
      };
    }
  }

  const [current, previous] = await Promise.all([
    queryPeriod(currentStart, currentEnd),
    queryPeriod(previousStart, previousEnd),
  ]);

  return {
    totalRevenue: {
      value: current.totalRevenue,
      previousValue: previous.totalRevenue,
      changePercent: calculateChange(current.totalRevenue, previous.totalRevenue),
    },
    totalOrders: {
      value: current.totalOrders,
      previousValue: previous.totalOrders,
      changePercent: calculateChange(current.totalOrders, previous.totalOrders),
    },
    avgOrderValue: {
      value: current.avgOrderValue,
      previousValue: previous.avgOrderValue,
      changePercent: calculateChange(current.avgOrderValue, previous.avgOrderValue),
    },
    activeCustomers: {
      value: current.activeCustomers,
      previousValue: previous.activeCustomers,
      changePercent: calculateChange(current.activeCustomers, previous.activeCustomers),
    },
  };
}

/**
 * Revenue and orders over time (daily or monthly depending on range duration).
 */
export async function getRevenueOverTime(filters: FilterParams): Promise<RevenuePoint[]> {
  const { currentStart, currentEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const durationDays = (currentEnd.getTime() - currentStart.getTime()) / (1000 * 60 * 60 * 24);
  const truncUnit = durationDays <= 35 ? "day" : "month";
  const hasCategoryFilter = filters.categories && filters.categories.length > 0;

  const { whereClause, params } = buildFilterClauses(filters, "o.order_date", currentStart, currentEnd, 1);

  let sql: string;
  if (hasCategoryFilter) {
    sql = `
      SELECT
        DATE_TRUNC('${truncUnit}', o.order_date)::date::text AS date,
        COALESCE(SUM(oi.quantity * oi.unit_price), 0)::numeric AS revenue,
        COUNT(DISTINCT o.order_id)::bigint AS orders
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON p.product_id = oi.product_id
      JOIN categories c ON c.category_id = p.category_id
      ${whereClause}
      GROUP BY 1
      ORDER BY 1 ASC;
    `;
  } else {
    sql = `
      SELECT
        DATE_TRUNC('${truncUnit}', o.order_date)::date::text AS date,
        COALESCE(SUM(o.total_amount), 0)::numeric AS revenue,
        COUNT(o.order_id)::bigint AS orders
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      ${whereClause}
      GROUP BY 1
      ORDER BY 1 ASC;
    `;
  }

  const { rows } = await query<{ date: string; revenue: string; orders: string }>(sql, params);
  return rows.map((r) => ({
    date: r.date,
    revenue: Number(r.revenue || 0),
    orders: Number(r.orders || 0),
  }));
}

/**
 * Revenue by Category (donut chart).
 */
export async function getRevenueByCategory(filters: FilterParams): Promise<CategoryRevenue[]> {
  const { currentStart, currentEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const { whereClause, params } = buildFilterClauses(filters, "o.order_date", currentStart, currentEnd, 1);

  const sql = `
    SELECT
      c.name AS category,
      COALESCE(SUM(oi.quantity * oi.unit_price), 0)::numeric AS revenue
    FROM order_items oi
    JOIN orders o     ON o.order_id = oi.order_id
    JOIN customers cu ON cu.customer_id = o.customer_id
    JOIN products p   ON p.product_id = oi.product_id
    JOIN categories c ON c.category_id = p.category_id
    ${whereClause}
    GROUP BY c.name
    ORDER BY revenue DESC;
  `;

  const { rows } = await query<{ category: string; revenue: string }>(sql, params);
  const totalRev = rows.reduce((acc, r) => acc + Number(r.revenue || 0), 0);

  return rows.map((r) => {
    const rev = Number(r.revenue || 0);
    return {
      category: r.category,
      revenue: rev,
      percentage: totalRev > 0 ? Number(((rev / totalRev) * 100).toFixed(1)) : 0,
    };
  });
}

/**
 * Revenue by Region (horizontal bar chart).
 */
export async function getRevenueByRegion(filters: FilterParams): Promise<RegionRevenue[]> {
  const { currentStart, currentEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const hasCategoryFilter = filters.categories && filters.categories.length > 0;
  const { whereClause, params } = buildFilterClauses(filters, "o.order_date", currentStart, currentEnd, 1);

  let sql: string;
  if (hasCategoryFilter) {
    sql = `
      SELECT
        cu.region,
        COUNT(DISTINCT o.order_id)::bigint                     AS orders,
        COALESCE(SUM(oi.quantity * oi.unit_price), 0)::numeric AS revenue
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON p.product_id = oi.product_id
      JOIN categories c ON c.category_id = p.category_id
      ${whereClause}
      GROUP BY cu.region
      ORDER BY revenue DESC;
    `;
  } else {
    sql = `
      SELECT
        cu.region,
        COUNT(o.order_id)::bigint                 AS orders,
        COALESCE(SUM(o.total_amount), 0)::numeric AS revenue
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      ${whereClause}
      GROUP BY cu.region
      ORDER BY revenue DESC;
    `;
  }

  const { rows } = await query<{ region: string; orders: string; revenue: string }>(sql, params);
  return rows.map((r) => ({
    region: r.region,
    revenue: Number(r.revenue || 0),
    orders: Number(r.orders || 0),
  }));
}

/**
 * Top 5 Products by Revenue (bar chart).
 */
export async function getTopProducts(filters: FilterParams, limit: number = 5): Promise<TopProduct[]> {
  const { currentStart, currentEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const { whereClause, params, nextParamIdx } = buildFilterClauses(
    filters,
    "o.order_date",
    currentStart,
    currentEnd,
    1
  );

  params.push(limit);
  const sql = `
    SELECT
      p.product_id,
      p.name,
      c.name AS category,
      SUM(oi.quantity)::bigint                                  AS units_sold,
      COALESCE(SUM(oi.quantity * oi.unit_price), 0)::numeric    AS revenue,
      COALESCE(SUM(oi.quantity * (oi.unit_price - p.cost)), 0)::numeric AS profit
    FROM order_items oi
    JOIN orders o     ON o.order_id = oi.order_id
    JOIN customers cu ON cu.customer_id = o.customer_id
    JOIN products p   ON p.product_id = oi.product_id
    JOIN categories c ON c.category_id = p.category_id
    ${whereClause}
    GROUP BY p.product_id, p.name, c.name
    ORDER BY revenue DESC
    LIMIT $${nextParamIdx};
  `;

  const { rows } = await query<{
    product_id: string;
    name: string;
    category: string;
    units_sold: string;
    revenue: string;
    profit: string;
  }>(sql, params);
  return rows.map((r) => ({
    productId: Number(r.product_id),
    name: r.name,
    category: r.category,
    unitsSold: Number(r.units_sold || 0),
    revenue: Number(r.revenue || 0),
    profit: Number(r.profit || 0),
  }));
}

/**
 * Paginated, sortable, and searchable Orders table.
 */
export async function getOrders(params: OrdersQueryParams): Promise<OrdersResult> {
  const { currentStart, currentEnd } = computeDateWindows(
    params.range,
    params.from,
    params.to
  );

  const conditions: string[] = [];
  const queryParams: unknown[] = [];
  let paramIdx = 1;

  if (currentStart) {
    conditions.push(`o.order_date >= $${paramIdx++}`);
    queryParams.push(currentStart.toISOString());
  }
  if (currentEnd) {
    conditions.push(`o.order_date <= $${paramIdx++}`);
    queryParams.push(currentEnd.toISOString());
  }
  if (params.regions && params.regions.length > 0) {
    conditions.push(`cu.region = ANY($${paramIdx++})`);
    queryParams.push(params.regions);
  }
  if (params.categories && params.categories.length > 0) {
    conditions.push(`c.name = ANY($${paramIdx++})`);
    queryParams.push(params.categories);
  }
  if (params.search && params.search.trim()) {
    conditions.push(`cu.full_name ILIKE $${paramIdx++}`);
    queryParams.push(`%${params.search.trim()}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortMap: Record<string, string> = {
    order_id: "o.order_id",
    customer: "cu.full_name",
    region: "cu.region",
    status: "o.status",
    total_amount: "o.total_amount",
    order_date: "o.order_date",
  };

  const sortColumn = sortMap[params.sort] || "o.order_date";
  const sortOrder = params.order.toLowerCase() === "asc" ? "ASC" : "DESC";

  const hasCategoryFilter = params.categories && params.categories.length > 0;

  let countSql: string;
  if (hasCategoryFilter) {
    countSql = `
      SELECT COUNT(DISTINCT o.order_id)::bigint AS count
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON p.product_id = oi.product_id
      JOIN categories c ON c.category_id = p.category_id
      ${whereClause};
    `;
  } else {
    countSql = `
      SELECT COUNT(o.order_id)::bigint AS count
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      ${whereClause};
    `;
  }

  const { rows: countRows } = await query<{ count: string }>(countSql, queryParams);
  const total = Number(countRows[0]?.count || 0);

  const offset = (params.page - 1) * params.limit;
  queryParams.push(params.limit);
  const limitIdx = paramIdx++;
  queryParams.push(offset);
  const offsetIdx = paramIdx++;

  let dataSql: string;
  if (hasCategoryFilter) {
    dataSql = `
      SELECT DISTINCT
        o.order_id,
        o.customer_id,
        cu.full_name AS customer,
        cu.email,
        cu.region,
        o.status,
        o.total_amount::numeric AS total_amount,
        o.order_date::text AS order_date
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON p.product_id = oi.product_id
      JOIN categories c ON c.category_id = p.category_id
      ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}
      LIMIT $${limitIdx} OFFSET $${offsetIdx};
    `;
  } else {
    dataSql = `
      SELECT
        o.order_id,
        o.customer_id,
        cu.full_name AS customer,
        cu.email,
        cu.region,
        o.status,
        o.total_amount::numeric AS total_amount,
        o.order_date::text AS order_date
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}
      LIMIT $${limitIdx} OFFSET $${offsetIdx};
    `;
  }

  const { rows: dataRows } = await query<{
    order_id: string;
    customer_id: string;
    customer: string;
    email: string;
    region: string;
    status: string;
    total_amount: string;
    order_date: string;
  }>(dataSql, queryParams);

  return {
    orders: dataRows.map((r) => ({
      orderId: Number(r.order_id),
      customerId: Number(r.customer_id),
      customer: r.customer,
      email: r.email,
      region: r.region,
      status: r.status,
      totalAmount: Number(r.total_amount || 0),
      orderDate: r.order_date,
    })),
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(total / params.limit) || 1,
  };
}

/**
 * Fetch all matching orders for CSV export.
 */
export async function getExportOrders(filters: FilterParams, search?: string) {
  const { currentStart, currentEnd } = computeDateWindows(
    filters.range,
    filters.from,
    filters.to
  );

  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIdx = 1;

  if (currentStart) {
    conditions.push(`o.order_date >= $${paramIdx++}`);
    params.push(currentStart.toISOString());
  }
  if (currentEnd) {
    conditions.push(`o.order_date <= $${paramIdx++}`);
    params.push(currentEnd.toISOString());
  }
  if (filters.regions && filters.regions.length > 0) {
    conditions.push(`cu.region = ANY($${paramIdx++})`);
    params.push(filters.regions);
  }
  if (filters.categories && filters.categories.length > 0) {
    conditions.push(`c.name = ANY($${paramIdx++})`);
    params.push(filters.categories);
  }
  if (search && search.trim()) {
    conditions.push(`cu.full_name ILIKE $${paramIdx++}`);
    params.push(`%${search.trim()}%`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const hasCategoryFilter = filters.categories && filters.categories.length > 0;

  let sql: string;
  if (hasCategoryFilter) {
    sql = `
      SELECT DISTINCT
        o.order_id,
        cu.full_name AS customer,
        cu.email,
        cu.region,
        o.status,
        o.total_amount::numeric AS total_amount,
        o.order_date::text AS order_date
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON p.product_id = oi.product_id
      JOIN categories c ON c.category_id = p.category_id
      ${whereClause}
      ORDER BY o.order_date DESC;
    `;
  } else {
    sql = `
      SELECT
        o.order_id,
        cu.full_name AS customer,
        cu.email,
        cu.region,
        o.status,
        o.total_amount::numeric AS total_amount,
        o.order_date::text AS order_date
      FROM orders o
      JOIN customers cu ON cu.customer_id = o.customer_id
      ${whereClause}
      ORDER BY o.order_date DESC;
    `;
  }

  const { rows } = await query<{
    order_id: string;
    customer: string;
    email: string;
    region: string;
    status: string;
    total_amount: string;
    order_date: string;
  }>(sql, params);

  return rows.map((r) => ({
    order_id: Number(r.order_id),
    customer: r.customer,
    email: r.email,
    region: r.region,
    status: r.status,
    total_amount: Number(r.total_amount || 0),
    order_date: r.order_date,
  }));
}

/**
 * Filter options: dynamic categories, regions, and available date bounds.
 */
export async function getFilterOptions() {
  const [categoriesRes, regionsRes, boundsRes] = await Promise.all([
    query<{ name: string }>("SELECT name FROM categories ORDER BY name ASC"),
    query<{ region: string }>("SELECT DISTINCT region FROM customers ORDER BY region ASC"),
    query<{ min_date: string | null; max_date: string | null }>(
      "SELECT MIN(order_date)::text AS min_date, MAX(order_date)::text AS max_date FROM orders"
    ),
  ]);

  return {
    categories: categoriesRes.rows.map((r) => r.name),
    regions: regionsRes.rows.map((r) => r.region),
    minDate: boundsRes.rows[0]?.min_date || null,
    maxDate: boundsRes.rows[0]?.max_date || null,
  };
}
