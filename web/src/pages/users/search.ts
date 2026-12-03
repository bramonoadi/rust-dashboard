import { z } from "zod"

/** The Users page keeps its filters in the URL, so views can be linked and saved. */
export const usersSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  /** A role key (slug); unknown keys simply match no users. */
  role: z.string().regex(/^[a-z0-9-]+$/).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  sort: z.enum(["name", "email", "role", "status", "created_at"]).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  /** Opens the "New user" dialog (used by the sidebar's New button). */
  new: z.boolean().optional().catch(undefined),
})

export type UsersSearch = z.infer<typeof usersSearchSchema>
