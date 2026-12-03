import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { ActivityIcon, HomeIcon, LayoutGridIcon, TrendingUpIcon, UserCheckIcon, UserPlusIcon, UsersIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Page } from "@/components/layout/Page"
import { DataSheet } from "@/components/sheet/DataSheet"
import { PanelTabs } from "@/components/sheet/PanelTabs"
import { USER_COLUMNS } from "@/components/common/user-columns"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { overviewQuery } from "@/services/overview"
import { SetupPanel } from "./SetupPanel"
import { SignupsChart } from "./SignupsChart"

import type { LucideIcon } from "lucide-react"

export function OverviewPage() {
  const navigate = useNavigate()
  const { data, isPending, isError, error, refetch, isFetching } = useQuery(overviewQuery)

  const stats: { label: string; value: number | undefined; icon: LucideIcon; hint: string }[] = [
    { label: "Total users", value: data?.totals.total_users, icon: UsersIcon, hint: "All accounts" },
    { label: "Active users", value: data?.totals.active_users, icon: UserCheckIcon, hint: "Status active" },
    { label: "New this month", value: data?.totals.new_users_30d, icon: UserPlusIcon, hint: "Last 30 days" },
    { label: "Active sessions", value: data?.totals.active_sessions, icon: ActivityIcon, hint: "Signed in now" },
  ]

  return (
    <Page title="Home" icon={HomeIcon}>
      <SetupPanel data={data} onRefresh={() => void refetch()} refreshing={isFetching} />

      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={[{ id: "overview", label: "Overview", icon: LayoutGridIcon }]} activeId="overview" />

        {isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">Could not load the overview: {errorMessage(error)}</p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {stats.map((stat) => (
                <section key={stat.label} className="rounded-xl border bg-card p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <stat.icon className="size-4" />
                    {stat.label}
                  </div>
                  {stat.value === undefined ? (
                    <Skeleton className="mt-3 h-7 w-16" />
                  ) : (
                    <p className="mt-2 text-2xl font-semibold tabular-nums">{formatNumber(stat.value)}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>
                </section>
              ))}
            </div>

            <section className="rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2">
                <TrendingUpIcon className="size-4 text-muted-foreground" />
                <h2 className="font-semibold">Sign-ups</h2>
                <span className="text-sm text-muted-foreground">Last 30 days</span>
              </div>
              <div className="mt-4 h-60">
                {data ? <SignupsChart data={data.signups} /> : <Skeleton className="h-full w-full" />}
              </div>
            </section>

            <DataSheet
              icon={UsersIcon}
              title="Recently joined"
              status={isPending ? "Loading…" : undefined}
              actions={
                <Button variant="ghost" onClick={() => void navigate({ to: "/users" })}>
                  View all
                </Button>
              }
              columns={USER_COLUMNS}
              rows={data?.recent_users ?? []}
              getRowId={(u) => u.id}
              loading={isPending}
              emptyText="No users yet"
            />
          </div>
        )}
      </div>
    </Page>
  )
}
