import { CheckIcon, Clock3Icon, LayoutListIcon, RotateCcwIcon, UsersIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { NameAvatar } from "@/components/common/NameAvatar"
import { ROLE_LABEL } from "@/config/app"
import { formatShortDate } from "@/lib/format"
import { cn } from "@/lib/utils"

import type { Overview } from "@/types/api"

interface SetupPanelProps {
  data: Overview | undefined
  onRefresh: () => void
  refreshing: boolean
}

type StepState = "done" | "current" | "todo"

const ROLE_BAR = {
  admin: "bg-chart-3",
  editor: "bg-chart-2",
  viewer: "bg-chart-1",
} as const

/**
 * The left panel of the design (the thread with the progress card),
 * used here as a workspace activity panel.
 */
export function SetupPanel({ data, onRefresh, refreshing }: SetupPanelProps) {
  const total = data?.totals.total_users ?? 0
  const steps: { label: string; meta?: string; state: StepState }[] = [
    { label: "Create the first admin", meta: "Done", state: "done" },
    { label: "Add your team", meta: `${total} users`, state: total > 1 ? "done" : "current" },
    { label: "Assign roles", meta: `${data?.roles.length ?? 0} of 3`, state: total > 1 ? "current" : "todo" },
    { label: "Invite people to sign in", state: "todo" },
  ]

  return (
    <aside className="hidden w-[400px] shrink-0 flex-col border-r xl:flex">
      <div className="flex h-12 items-center gap-2 px-4">
        <LayoutListIcon className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium">Activity</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground"
          aria-label="Refresh"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RotateCcwIcon className={cn(refreshing && "animate-spin")} />
        </Button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-6">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-start gap-3 p-4">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <UsersIcon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold">Setting up your workspace</h3>
              <p className="text-sm text-muted-foreground">
                Step {steps.findIndex((s) => s.state !== "done") + 1 || steps.length} of {steps.length}
              </p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs">
              <Clock3Icon className="size-3.5 text-muted-foreground" /> Today
            </span>
          </div>

          <ol className="space-y-1 border-t px-4 py-3">
            {steps.map((step) => (
              <li key={step.label}>
                <div className="flex items-center gap-3 py-1.5">
                  <StepIcon state={step.state} />
                  <span className={cn("flex-1 text-sm", step.state === "todo" && "text-muted-foreground")}>
                    {step.label}
                  </span>
                  {step.meta && (
                    <span className={cn("text-xs", step.state === "current" ? "text-primary" : "text-muted-foreground")}>
                      {step.meta}
                    </span>
                  )}
                </div>

                {step.label === "Assign roles" && (
                  <div className="my-2 ml-8 space-y-3 rounded-lg bg-sidebar p-3">
                    {data ? (
                      (["admin", "editor", "viewer"] as const).map((role) => {
                        const count = data.roles.find((r) => r.role === role)?.count ?? 0
                        const pct = total > 0 ? Math.round((count / total) * 100) : 0
                        return (
                          <div key={role} className="flex items-center gap-3 text-sm">
                            <span className={cn("size-2 rounded-full", ROLE_BAR[role])} />
                            <span className="w-16">{ROLE_LABEL[role]}s</span>
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className={cn("h-full rounded-full", ROLE_BAR[role])} style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                              {count}/{total}
                            </span>
                          </div>
                        )
                      })
                    ) : (
                      <Skeleton className="h-16 w-full" />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>

          <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
            <span>{data?.totals.active_sessions ?? 0} active sessions</span>
            <span>{data?.totals.active_users ?? 0} active users</span>
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Recently joined</h3>
          <ul className="space-y-1">
            {(data?.recent_users ?? []).map((user) => (
              <li key={user.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/40">
                <NameAvatar name={user.name} size="sm" />
                <span className="flex-1 truncate text-sm">{user.name}</span>
                <span className="text-xs text-muted-foreground">{formatShortDate(user.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  )
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <span className="flex size-5 items-center justify-center rounded-full bg-success text-background">
        <CheckIcon className="size-3" strokeWidth={3} />
      </span>
    )
  }
  if (state === "current") {
    return (
      <span className="flex size-5 items-center justify-center rounded-full border-2 border-primary">
        <span className="size-2 rounded-full bg-primary" />
      </span>
    )
  }
  return <span className="size-5 rounded-full border border-muted-foreground/40" />
}
