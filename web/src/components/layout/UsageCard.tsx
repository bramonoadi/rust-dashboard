import { cn } from "@/lib/utils"

import type { LucideIcon } from "lucide-react"

interface UsageCardProps {
  icon: LucideIcon
  title: string
  badge?: string
  /** The big figure, already formatted. */
  value: string
  /** Text after the figure, e.g. "of IDR 150M". */
  caption: string
  /** How full the meter is, 0–1. */
  progress: number
  /** Read out with the meter, e.g. "71% of the sales target". */
  meterLabel: string
  footnote?: string
  actionLabel?: string
  onAction?: () => void
}

const SEGMENTS = 24

/** The progress card at the bottom of the sidebar: figure, segmented meter, footnote and action. */
export function UsageCard({
  icon: Icon,
  title,
  badge,
  value,
  caption,
  progress,
  meterLabel,
  footnote,
  actionLabel,
  onAction,
}: UsageCardProps) {
  const ratio = Math.min(Math.max(progress, 0), 1)
  const filled = Math.round(ratio * SEGMENTS)

  return (
    <section className="rounded-xl border border-sidebar-border bg-background/60 p-3">
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-md border border-sidebar-border">
          <Icon className="size-3.5" />
        </span>
        <h2 className="text-sm font-medium">{title}</h2>
        {badge && (
          <span className="ml-auto rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{badge}</span>
        )}
      </div>
      <p className="mt-3 truncate text-sm text-muted-foreground">
        <span className="text-lg font-semibold text-foreground tabular-nums">{value}</span> {caption}
      </p>
      <div
        className="mt-2 flex gap-0.5"
        role="meter"
        aria-label={meterLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className={cn("h-2 flex-1 rounded-[2px]", i < filled ? "bg-primary" : "bg-muted")} />
        ))}
      </div>
      {(footnote || actionLabel) && (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{footnote}</span>
          {actionLabel && (
            <button type="button" onClick={onAction} className="font-medium text-primary hover:underline">
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
