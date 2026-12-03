import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useMemo } from "react"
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
import { orderColumns } from "@/components/common/order-columns"
import { CURRENCY } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { changeRatio, formatMoney, formatNumber, formatPercentChange } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { commerceOverviewQuery } from "@/services/commerce"
import { RevenueChart } from "./RevenueChart"
import { StorePanel } from "./StorePanel"

import type { LucideIcon } from "lucide-react"

interface Stat {
  key: string
  label: string
  value: string | undefined
  icon: LucideIcon
  hint: string
  /** Change against the previous 30 days, as a ratio. */
  change?: number | null
}

export function OverviewPage() {
  const t = useT()
  const columns = useMemo(() => orderColumns(t), [t])
  const navigate = useNavigate()
  const { data, isPending, isError, error, refetch, isFetching } = useQuery(commerceOverviewQuery)
  const totals = data?.totals

  const stats: Stat[] = [
    {
      key: "revenue",
      label: t.home.revenue,
      value: totals && formatMoney(totals.revenue_30d, CURRENCY),
      icon: WalletIcon,
      hint: t.home.vsPrevious,
      change: totals && changeRatio(totals.revenue_30d, totals.revenue_prev_30d),
    },
    {
      key: "orders",
      label: t.home.orders,
      value: totals && formatNumber(totals.orders_30d),
      icon: ShoppingCartIcon,
      hint: t.home.vsPrevious,
      change: totals && changeRatio(totals.orders_30d, totals.orders_prev_30d),
    },
    {
      key: "aov",
      label: t.home.avgOrderValue,
      value: totals && formatMoney(totals.avg_order_value_30d, CURRENCY),
      icon: ReceiptIcon,
      hint: t.home.excludesCancelled,
    },
    {
      key: "customers",
      label: t.home.customers,
      value: totals && formatNumber(totals.customers_total),
      icon: UsersIcon,
      hint: totals ? t.home.newCustomers(formatNumber(totals.new_customers_30d)) : t.home.newCustomersEmpty,
    },
  ]

  return (
    <Page title={t.nav.home} icon={HomeIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={[{ id: "overview", label: t.home.overview, icon: LayoutGridIcon }]} activeId="overview" />

        {isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">{t.home.loadError(errorMessage(error))}</p>
            <Button variant="outline" onClick={() => void refetch()}>
              {t.common.tryAgain}
            </Button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {stats.map((stat) => (
                <section key={stat.key} className="rounded-xl border bg-card p-4">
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
                <h2 className="font-semibold">{t.home.revenue}</h2>
                <span className="text-sm text-muted-foreground">{t.home.last30Days}</span>
              </div>
              <div className="mt-4 h-60">
                {data ? <RevenueChart data={data.daily} /> : <Skeleton className="h-full w-full" />}
              </div>
            </section>

            <DataSheet
              icon={ShoppingCartIcon}
              title={t.home.recentOrders}
              status={isPending ? t.common.loading : undefined}
              actions={
                <Button variant="ghost" onClick={() => void navigate({ to: "/orders" })}>
                  {t.common.viewAll}
                </Button>
              }
              columns={columns}
              rows={data?.recent_orders ?? []}
              getRowId={(o) => o.id}
              onRowClick={(o) => void navigate({ to: "/orders", search: { order: o.id } })}
              loading={isPending}
              emptyText={t.home.noOrders}
            />
          </div>
        )}
      </div>

      <StorePanel data={data} onRefresh={() => void refetch()} refreshing={isFetching} />
    </Page>
  )
}
