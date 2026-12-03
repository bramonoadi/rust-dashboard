import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"

import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

export interface PanelTab {
  id: string
  label: string
  icon: LucideIcon
  count?: number
  /** Shows an × that calls this. */
  onClose?: () => void
  onSelect?: () => void
}

interface PanelTabsProps {
  tabs: PanelTab[]
  activeId: string
  /** Extra content after the tabs (e.g. a + button). */
  trailing?: ReactNode
}

/** The tab strip above the sheet in the design ("All 1 | Competitor research ×"). */
export function PanelTabs({ tabs, activeId, trailing }: PanelTabsProps) {
  // A lone tab has nothing to stand out from, so it shows as a plain heading.
  const highlight = tabs.length > 1
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto" role="tablist">
      {tabs.map((tab, i) => {
        const active = tab.id === activeId
        return (
          <div key={tab.id} className="flex items-center">
            {i > 0 && <span className="mx-1 h-5 w-px bg-border" aria-hidden />}
            <div
              className={cn(
                "flex h-9 items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap",
                active ? cn("text-foreground", highlight && "bg-muted") : "text-muted-foreground hover:text-foreground",
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={tab.onSelect}
                className="flex items-center gap-2"
              >
                <tab.icon className={cn("size-4", active && tab.onClose ? "text-success" : "text-muted-foreground")} />
                {tab.label}
                {tab.count !== undefined && <span className="text-muted-foreground tabular-nums">{tab.count}</span>}
              </button>
              {tab.onClose && (
                <button
                  type="button"
                  onClick={tab.onClose}
                  className="-mr-1 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label={`Close ${tab.label}`}
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        )
      })}
      {trailing}
    </div>
  )
}
