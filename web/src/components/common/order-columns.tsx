import { CalendarIcon, CircleDotIcon, HashIcon, PackageIcon, UserIcon, WalletIcon } from "lucide-react"

import { NameAvatar } from "./NameAvatar"
import { Pill } from "./Pill"
import { CURRENCY } from "@/config/app"
import { formatDate, formatMoney, formatNumber } from "@/lib/format"

import type { SheetColumn } from "@/components/sheet/DataSheet"
import type { Messages } from "@/lib/i18n/en"
import type { OrderStatus, Order } from "@/types/api"

export const ORDER_STATUS_DOT: Record<OrderStatus, "success" | "warning" | "destructive" | "primary" | "muted"> = {
  pending: "warning",
  processing: "primary",
  shipped: "muted",
  delivered: "success",
  cancelled: "destructive",
}

/** Columns for an order list, shared by the Orders page and Home's "Recent orders". */
export function orderColumns(t: Messages): SheetColumn<Order>[] {
  return [
  {
    key: "number",
    header: t.orders.columns.number,
    icon: HashIcon,
    className: "w-28",
    cell: (o) => <span className="font-medium tabular-nums">#{o.number}</span>,
  },
  {
    key: "customer",
    header: t.orders.columns.customer,
    icon: UserIcon,
    className: "min-w-48",
    cell: (o) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <NameAvatar name={o.customer_name} size="sm" />
        <span className="min-w-0">
          <span className="block truncate font-medium">{o.customer_name}</span>
          <span className="block truncate text-xs text-muted-foreground">{o.customer_email}</span>
        </span>
      </span>
    ),
  },
  {
    key: "status",
    header: t.orders.columns.status,
    icon: CircleDotIcon,
    className: "w-32",
    cell: (o) => <Pill dot={ORDER_STATUS_DOT[o.status]}>{t.orderStatus[o.status]}</Pill>,
  },
  {
    key: "items",
    header: t.orders.columns.items,
    icon: PackageIcon,
    className: "w-24 text-right",
    cell: (o) => <span className="tabular-nums text-muted-foreground">{formatNumber(o.items)}</span>,
  },
  {
    key: "total",
    header: t.orders.columns.total,
    icon: WalletIcon,
    className: "w-36 text-right",
    cell: (o) => <span className="font-medium tabular-nums">{formatMoney(o.total, CURRENCY)}</span>,
  },
  {
    key: "created_at",
    header: t.orders.columns.date,
    icon: CalendarIcon,
    className: "w-32",
    cell: (o) => <span className="text-muted-foreground">{formatDate(o.created_at)}</span>,
  },
]
}
