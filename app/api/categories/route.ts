import { NextRequest, NextResponse } from "next/server";
import { FilterParamsSchema } from "@/lib/filters";
import { getRevenueByCategory } from "@/lib/queries";

export const dynamic = "force-dynamic";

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

    const data = await getRevenueByCategory(parseResult.data);
    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    console.error("[API /api/categories error]:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: "Failed to fetch sales by category", message },
      { status: 500 }
    );
  }
}
