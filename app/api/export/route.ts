import { NextRequest, NextResponse } from "next/server";
import { FilterParamsSchema } from "@/lib/filters";
import { getExportOrders } from "@/lib/queries";

export const dynamic = "force-dynamic";

function escapeCsvField(field: string | number | null | undefined): string {
  if (field === null || field === undefined) return "";
  const str = String(field);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parseResult = FilterParamsSchema.safeParse(searchParams);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid filter parameters", details: parseResult.error.format() },
        { status: 400 }
      );
    }

    const search = request.nextUrl.searchParams.get("search") || undefined;
    const orders = await getExportOrders(parseResult.data, search);

    const headers = ["Order ID", "Customer Name", "Customer Email", "Region", "Status", "Total Amount (USD)", "Order Date"];
    const rows = orders.map((o) => [
      o.order_id,
      escapeCsvField(o.customer),
      escapeCsvField(o.email),
      escapeCsvField(o.region),
      escapeCsvField(o.status),
      o.total_amount.toFixed(2),
      escapeCsvField(new Date(o.order_date).toISOString()),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="orders-export-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error: unknown) {
    console.error("[API /api/export error]:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: "Failed to export CSV", message },
      { status: 500 }
    );
  }
}
