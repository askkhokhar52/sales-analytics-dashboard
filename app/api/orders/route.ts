import { NextRequest, NextResponse } from "next/server";
import { OrdersQuerySchema } from "@/lib/filters";
import { getOrders } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parseResult = OrdersQuerySchema.safeParse(searchParams);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: "Invalid query parameters", details: parseResult.error.format() },
        { status: 400 }
      );
    }

    const result = await getOrders(parseResult.data);
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    console.error("[API /api/orders error]:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: "Failed to fetch orders list", message },
      { status: 500 }
    );
  }
}
