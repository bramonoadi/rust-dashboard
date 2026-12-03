import { ShieldIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { ROLE_COLOR_CLASS } from "@/services/roles"

import type { RoleColor } from "@/types/api"

/** The role's coloured shield, used in the list, the header and dialogs. */
export function RoleIcon({ color, size = "md" }: { color: RoleColor; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        ROLE_COLOR_CLASS[color].soft,
        size === "sm" && "size-7",
        size === "md" && "size-8",
        size === "lg" && "size-11 rounded-xl",
      )}
    >
      <ShieldIcon className={size === "lg" ? "size-5" : "size-4"} />
    </span>
  )
}
