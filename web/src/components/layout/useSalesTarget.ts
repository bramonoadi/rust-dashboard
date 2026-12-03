import { useQuery } from "@tanstack/react-query"

import { CURRENCY, SALES_TARGET_30D } from "@/config/app"
import { formatMoneyCompact } from "@/lib/format"
import { commerceOverviewQuery } from "@/services/commerce"

/** Revenue of the last 30 days against the target, and orders still waiting, for the sidebar. */
export function useSalesTarget() {
  const { data } = useQuery(commerceOverviewQuery)
  const revenue = data?.totals.revenue_30d ?? 0
  const target = SALES_TARGET_30D * 100 // whole units -> minor units
  const progress = target > 0 ? revenue / target : 0
  const pending = data?.statuses.find((s) => s.status === "pending")?.count ?? 0

  return {
    progress,
    percent: Math.round(progress * 100),
    revenueLabel: formatMoneyCompact(revenue, CURRENCY),
    targetLabel: formatMoneyCompact(target, CURRENCY),
    pending,
  }
}
