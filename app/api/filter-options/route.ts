import { NextResponse } from "next/server";
import { getFilterOptions } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getFilterOptions();
    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    console.error("[API /api/filter-options error]:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: "Failed to fetch filter options", message },
      { status: 500 }
    );
  }
}
