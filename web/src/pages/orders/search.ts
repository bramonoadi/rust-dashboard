import { z } from "zod"

/** The Orders page keeps its filters and the open order in the URL, so views can be linked. */
export const ordersSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: z.enum(["pending", "processing", "shipped", "delivered", "cancelled"]).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  sort: z.enum(["number", "customer", "status", "total", "created_at"]).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  /** Id of the order shown in the detail dialog. */
  order: z.string().optional().catch(undefined),
})

export type OrdersSearch = z.infer<typeof ordersSearchSchema>
