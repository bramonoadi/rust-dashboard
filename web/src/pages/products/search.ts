import { z } from "zod"

/** The Products page keeps its filters in the URL, so views can be linked and saved. */
export const productsSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  stock: z.enum(["out", "low", "in"]).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  sort: z.enum(["name", "sku", "price", "stock", "sold_30d", "created_at"]).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  /** Opens the "New product" dialog. */
  new: z.boolean().optional().catch(undefined),
})

export type ProductsSearch = z.infer<typeof productsSearchSchema>
