import { ZapIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatNumber } from "@/lib/format"

interface UsageCardProps {
  title: string
  badge?: string
  used: number
  limit: number
  unit: string
  footnote?: string
  actionLabel?: string
  onAction?: () => void
}

const SEGMENTS = 24

/** The "Credits" card at the bottom of the sidebar: value, segmented bar, footnote. */
export function UsageCard({ title, badge, used, limit, unit, footnote, actionLabel, onAction }: UsageCardProps) {
  const filled = limit > 0 ? Math.round((Math.min(used, limit) / limit) * SEGMENTS) : 0
  const left = Math.max(limit - used, 0)

  return (
    <section className="rounded-xl border border-sidebar-border bg-background/60 p-3">
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-md border border-sidebar-border">
          <ZapIcon className="size-3.5" />
        </span>
        <h2 className="text-sm font-medium">{title}</h2>
        {badge && (
          <span className="ml-auto rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{badge}</span>
        )}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        <span className="text-lg font-semibold text-foreground tabular-nums">{formatNumber(left)}</span> {unit} left
        of {formatNumber(limit)}
      </p>
      <div className="mt-2 flex gap-0.5" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={cn("h-2 flex-1 rounded-[2px]", i < SEGMENTS - filled ? "bg-primary" : "bg-muted")}
          />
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
