import { z } from "zod";

export const RangePresetSchema = z.enum(["30d", "90d", "12m", "custom"]);
export type RangePreset = z.infer<typeof RangePresetSchema>;

export const FilterParamsSchema = z.object({
  range: RangePresetSchema.default("30d"),
  from: z.string().optional(),
  to: z.string().optional(),
  regions: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(",").map((s) => s.trim()).filter(Boolean) : [])),
  categories: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(",").map((s) => s.trim()).filter(Boolean) : [])),
});

export type FilterParams = z.infer<typeof FilterParamsSchema>;

export const OrdersQuerySchema = FilterParamsSchema.extend({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sort: z.enum(["order_id", "customer", "region", "status", "total_amount", "order_date"]).default("order_date"),
  order: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().optional().default(""),
});

export type OrdersQueryParams = z.infer<typeof OrdersQuerySchema>;

export interface DateWindow {
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
}

export function computeDateWindows(
  range: RangePreset,
  customFrom?: string,
  customTo?: string,
  referenceDate: Date = new Date()
): DateWindow {
  let currentStart: Date;
  let currentEnd: Date = new Date(referenceDate);

  if (range === "custom" && customFrom && customTo) {
    currentStart = new Date(customFrom);
    currentEnd = new Date(customTo);
    // Include the full ending day
    currentEnd.setHours(23, 59, 59, 999);
  } else if (range === "90d") {
    currentStart = new Date(currentEnd.getTime() - 90 * 24 * 60 * 60 * 1000);
  } else if (range === "12m") {
    currentStart = new Date(currentEnd.getTime() - 365 * 24 * 60 * 60 * 1000);
  } else {
    // 30d default
    currentStart = new Date(currentEnd.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  const durationMs = currentEnd.getTime() - currentStart.getTime();
  const previousEnd = new Date(currentStart.getTime());
  const previousStart = new Date(previousEnd.getTime() - durationMs);

  return {
    currentStart,
    currentEnd,
    previousStart,
    previousEnd,
  };
}
