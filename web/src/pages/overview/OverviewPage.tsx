import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import {
  HomeIcon,
  LayoutGridIcon,
  ReceiptIcon,
  ShoppingCartIcon,
  TrendingUpIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Page } from "@/components/layout/Page"
import { DataSheet } from "@/components/sheet/DataSheet"
import { PanelTabs } from "@/components/sheet/PanelTabs"
import { ORDER_COLUMNS } from "@/components/common/order-columns"
import { CURRENCY } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { changeRatio, formatMoney, formatNumber, formatPercentChange } from "@/lib/format"
import { cn } from "@/lib/utils"
import { commerceOverviewQuery } from "@/services/commerce"
import { RevenueChart } from "./RevenueChart"
import { StorePanel } from "./StorePanel"

import type { LucideIcon } from "lucide-react"

interface Stat {
  label: string
  value: string | undefined
  icon: LucideIcon
  hint: string
  /** Change against the previous 30 days, as a ratio. */
  change?: number | null
}

export function OverviewPage() {
  const navigate = useNavigate()
  const { data, isPending, isError, error, refetch, isFetching } = useQuery(commerceOverviewQuery)
  const t = data?.totals

  const stats: Stat[] = [
    {
      label: "Revenue",
      value: t && formatMoney(t.revenue_30d, CURRENCY),
      icon: WalletIcon,
      hint: "vs. previous 30 days",
      change: t && changeRatio(t.revenue_30d, t.revenue_prev_30d),
    },
    {
      label: "Orders",
      value: t && formatNumber(t.orders_30d),
      icon: ShoppingCartIcon,
      hint: "vs. previous 30 days",
      change: t && changeRatio(t.orders_30d, t.orders_prev_30d),
    },
    {
      label: "Avg. order value",
      value: t && formatMoney(t.avg_order_value_30d, CURRENCY),
      icon: ReceiptIcon,
      hint: "Excludes cancelled orders",
    },
    {
      label: "Customers",
      value: t && formatNumber(t.customers_total),
      icon: UsersIcon,
      hint: t ? `${formatNumber(t.new_customers_30d)} new in the last 30 days` : "New in the last 30 days",
    },
  ]

  return (
    <Page title="Home" icon={HomeIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={[{ id: "overview", label: "Overview", icon: LayoutGridIcon }]} activeId="overview" />

        {isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">Could not load the store overview: {errorMessage(error)}</p>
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
                    <Skeleton className="mt-3 h-7 w-24" />
                  ) : (
                    <p className="mt-2 truncate text-2xl font-semibold tabular-nums">{stat.value}</p>
                  )}
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    {stat.change != null && (
                      <span
                        className={cn(
                          "rounded px-1 font-medium tabular-nums",
                          stat.change >= 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {formatPercentChange(stat.change)}
                      </span>
                    )}
                    {stat.hint}
                  </p>
                </section>
              ))}
            </div>

            <section className="rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2">
                <TrendingUpIcon className="size-4 text-muted-foreground" />
                <h2 className="font-semibold">Revenue</h2>
                <span className="text-sm text-muted-foreground">Last 30 days</span>
              </div>
              <div className="mt-4 h-60">
                {data ? <RevenueChart data={data.daily} /> : <Skeleton className="h-full w-full" />}
              </div>
            </section>

            <DataSheet
              icon={ShoppingCartIcon}
              title="Recent orders"
              status={isPending ? "Loading…" : undefined}
              actions={
                <Button variant="ghost" onClick={() => void navigate({ to: "/orders" })}>
                  View all
                </Button>
              }
              columns={ORDER_COLUMNS}
              rows={data?.recent_orders ?? []}
              getRowId={(o) => o.id}
              onRowClick={(o) => void navigate({ to: "/orders", search: { order: o.id } })}
              loading={isPending}
              emptyText="No orders yet"
            />
          </div>
        )}
      </div>

      <StorePanel data={data} onRefresh={() => void refetch()} refreshing={isFetching} />
    </Page>
  )
}
