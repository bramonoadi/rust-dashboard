import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

interface PillProps {
  children: ReactNode
  /** A coloured dot before the label, e.g. for a status. */
  dot?: "success" | "warning" | "destructive" | "primary" | "muted"
  className?: string
}

const DOT = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  primary: "bg-primary",
  muted: "bg-muted-foreground",
} as const

/** The rounded grey tag used in the data sheet (Type column in the design). */
export function Pill({ children, dot, className }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md bg-muted px-2 text-xs font-medium text-foreground/90",
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", DOT[dot])} />}
      {children}
    </span>
  )
}
