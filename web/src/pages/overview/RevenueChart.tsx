import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { CURRENCY } from "@/config/app"
import { formatMoney, formatMoneyCompact, formatShortDate } from "@/lib/format"
import { useT } from "@/lib/i18n"

import type { CommerceOverview } from "@/types/api"

interface RevenueChartProps {
  data: CommerceOverview["daily"]
}

export function RevenueChart({ data }: RevenueChartProps) {
  const t = useT()
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="day"
          tickFormatter={formatShortDate}
          tickLine={false}
          axisLine={false}
          minTickGap={32}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <YAxis
          width={72}
          tickFormatter={(value: number) => formatMoneyCompact(value, CURRENCY)}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <Tooltip
          cursor={{ stroke: "var(--border)" }}
          labelFormatter={(label) => formatShortDate(String(label))}
          formatter={(value, _name, item) => [
            t.home.chartTooltip(formatMoney(Number(value), CURRENCY), (item.payload as { orders: number }).orders),
            t.home.revenue,
          ]}
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            color: "var(--popover-foreground)",
            fontSize: 12,
          }}
        />
        <Area type="monotone" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2} fill="url(#revenue-fill)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}
