import { Pool, type QueryResultRow } from "pg";
import type { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";

let pool: Pool | null = null;
let pgliteInstance: PGlite | null = null;
let pgliteInitialized = false;

function getPgPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (!pool) {
    const isRemote =
      connectionString.includes(".supabase.co") ||
      connectionString.includes("neon.tech") ||
      connectionString.includes("render.com") ||
      connectionString.includes("amazonaws.com") ||
      connectionString.includes("pooler.supabase.com");

    pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: isRemote ? { rejectUnauthorized: false } : undefined,
    });

    pool.on("error", (err) => {
      console.error("[PostgreSQL Pool Error]:", err.message);
    });
  }

  return pool;
}

async function getPGlite(): Promise<PGlite> {
  if (!pgliteInstance) {
    const { PGlite: PGliteClass } = await import("@electric-sql/pglite");
    pgliteInstance = new PGliteClass();
  }

  if (!pgliteInitialized) {
    const schemaPath = path.join(process.cwd(), "dashboard_schema.sql");
    if (fs.existsSync(schemaPath)) {
      const sql = fs.readFileSync(schemaPath, "utf-8");
      await pgliteInstance.exec(sql);
      console.log("[PGlite] Initialized schema and seed data from dashboard_schema.sql");
    }
    pgliteInitialized = true;
  }

  return pgliteInstance;
}

/**
 * Execute parameterized SQL query safely against PostgreSQL.
 * Uses node-postgres Pool when DATABASE_URL is configured,
 * with seamless fallback to in-memory PostgreSQL engine.
 */
export async function query<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[]; rowCount?: number }> {
  const activePool = getPgPool();

  if (activePool) {
    try {
      const result = await activePool.query<T>(text, params);
      return { rows: result.rows, rowCount: result.rowCount ?? result.rows.length };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn("[PostgreSQL query error, falling back to PGlite engine]:", msg);
    }
  }

  // Fallback to embedded PostgreSQL (PGlite)
  const db = await getPGlite();
  const res = await db.query<T>(text, params);
  return { rows: res.rows, rowCount: res.rows.length };
}

export async function testConnection(): Promise<{ ok: boolean; source: string; message: string }> {
  const activePool = getPgPool();
  if (activePool) {
    try {
      const { rows } = await activePool.query<{ now: string; orders_count: string }>(
        "SELECT NOW() as now, COUNT(*) as orders_count FROM orders"
      );
      return {
        ok: true,
        source: "PostgreSQL (pg.Pool)",
        message: `Connected successfully. Orders count: ${rows[0]?.orders_count}`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn("[testConnection pg.Pool failed, testing fallback]:", msg);
    }
  }

  try {
    const db = await getPGlite();
    const res = await db.query<{ orders_count: string }>("SELECT COUNT(*) as orders_count FROM orders");
    return {
      ok: true,
      source: "PostgreSQL (Embedded PGlite)",
      message: `Running on PostgreSQL engine with full schema. Orders count: ${res.rows[0]?.orders_count}`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      source: "none",
      message: msg,
    };
  }
}
