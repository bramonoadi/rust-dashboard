import { z } from "zod"

/** The Roles page keeps the open role, its tab and the list search in the URL. */
export const rolesSearchSchema = z.object({
  role: z.string().min(1).optional().catch(undefined),
  tab: z.enum(["permissions", "members", "compare"]).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  /** Opens the "New role" dialog. */
  new: z.boolean().optional().catch(undefined),
})

export type RolesSearch = z.infer<typeof rolesSearchSchema>
