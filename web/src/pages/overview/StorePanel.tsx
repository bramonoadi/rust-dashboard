import { Link } from "@tanstack/react-router"
import { Clock3Icon, LayoutListIcon, PackageIcon, RotateCcwIcon, ShoppingBagIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Pill } from "@/components/common/Pill"
import { CURRENCY } from "@/config/app"
import { formatMoney, formatNumber } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import type { CommerceOverview, OrderStatus } from "@/types/api"

interface StorePanelProps {
  data: CommerceOverview | undefined
  onRefresh: () => void
  refreshing: boolean
}

/** Stages an order moves through, in order; cancelled is shown in the footer. */
const PIPELINE: { status: OrderStatus; bar: string }[] = [
  { status: "pending", bar: "bg-warning" },
  { status: "processing", bar: "bg-primary" },
  { status: "shipped", bar: "bg-chart-3" },
  { status: "delivered", bar: "bg-success" },
]

/**
 * The side panel of the design (the thread with the progress card), shown on
 * the right of Home for the store: order pipeline, low stock and best sellers.
 */
export function StorePanel({ data, onRefresh, refreshing }: StorePanelProps) {
  const t = useT()
  const countOf = (status: OrderStatus) => data?.statuses.find((s) => s.status === status)?.count ?? 0
  const total = data?.totals.orders_30d ?? 0
  const open = countOf("pending") + countOf("processing") + countOf("shipped")

  return (
    <aside className="hidden w-[400px] shrink-0 flex-col border-l xl:flex">
      <div className="flex h-12 items-center gap-2 px-4">
        <LayoutListIcon className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium">{t.home.store}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground"
          aria-label={t.common.refresh}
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
              <ShoppingBagIcon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold">{t.home.orderPipeline}</h3>
              <p className="text-sm text-muted-foreground">{t.home.openOrders(formatNumber(open))}</p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs">
              <Clock3Icon className="size-3.5 text-muted-foreground" /> {t.common.days30}
            </span>
          </div>

          <div className="space-y-3 border-t px-4 py-4">
            {data
              ? PIPELINE.map(({ status, bar }) => {
                  const count = countOf(status)
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0
                  return (
                    <div key={status} className="flex items-center gap-3 text-sm">
                      <span className={cn("size-2 rounded-full", bar)} />
                      <span className="w-20 truncate">{t.orderStatus[status]}</span>
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className={cn("h-full rounded-full", bar)} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{count}</span>
                    </div>
                  )
                })
              : <Skeleton className="h-24 w-full" />}
          </div>

          <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
            <span>{t.home.ordersCount(formatNumber(total))}</span>
            <span>{t.home.cancelledCount(formatNumber(countOf("cancelled")))}</span>
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-medium text-muted-foreground">{t.home.lowStock}</h3>
            <Link to="/products" search={{ sort: "stock", dir: "asc" }} className="text-xs font-medium text-primary hover:underline">
              {t.common.viewAll}
            </Link>
          </div>
          {data && data.low_stock.length === 0 && (
            <p className="px-2 py-2 text-sm text-muted-foreground">{t.home.wellStocked}</p>
          )}
          <ul className="space-y-1">
            {(data?.low_stock ?? []).map((product) => (
              <li key={product.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/40">
                <span className="flex size-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <PackageIcon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{product.name}</span>
                  <span className="block text-xs text-muted-foreground">{product.sku}</span>
                </span>
                {product.stock === 0 ? (
                  <Pill dot="destructive">{t.stockLevel.out}</Pill>
                ) : (
                  <Pill dot="warning">{t.home.left(product.stock)}</Pill>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">{t.home.bestSellers}</h3>
          <ol className="space-y-1">
            {(data?.top_products ?? []).map((product, index) => (
              <li key={product.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/40">
                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{product.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.home.sold(formatNumber(product.quantity))}</span>
                </span>
                <span className="text-sm tabular-nums">{formatMoney(product.revenue, CURRENCY)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </aside>
  )
}
