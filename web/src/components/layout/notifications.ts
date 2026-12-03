import { useCallback, useState } from "react"

import { formatMoney } from "@/lib/format"

import type { Messages } from "@/lib/i18n/en"
import type { CommerceOverview } from "@/types/api"

export type NotificationKind = "order" | "out_of_stock" | "low_stock"

export interface AppNotification {
  /** Stable key; a stock alert gets a new one when the stock changes. */
  id: string
  kind: NotificationKind
  title: string
  description: string
  /** When it happened, if known (stock alerts are a current state). */
  at: string | null
  link: { to: "/orders"; search: { order: string } } | { to: "/products"; search: { stock: "out" | "low" } }
}

/** Notifications derived from the store overview: new orders and stock alerts. */
export function buildNotifications(data: CommerceOverview, currency: string, t: Messages): AppNotification[] {
  const stock: AppNotification[] = data.low_stock.map((p) => {
    const out = p.stock <= 0
    return {
      id: `stock:${p.id}:${p.stock}`,
      kind: out ? "out_of_stock" : "low_stock",
      title: out ? t.notifications.outOfStock(p.name) : t.notifications.lowStock(p.name),
      description: out ? t.notifications.outOfStockHint(p.sku) : t.notifications.lowStockHint(p.sku, p.stock),
      at: null,
      link: { to: "/products", search: { stock: out ? "out" : "low" } },
    }
  })
  const orders: AppNotification[] = data.recent_orders.map((o) => ({
    id: `order:${o.id}`,
    kind: "order",
    title: t.notifications.newOrder(o.number),
    description: `${o.customer_name} · ${formatMoney(o.total, currency)}`,
    at: o.created_at,
    link: { to: "/orders", search: { order: o.id } },
  }))
  // Out of stock first (most urgent), then orders newest first, then low stock.
  return [...stock.filter((n) => n.kind === "out_of_stock"), ...orders, ...stock.filter((n) => n.kind === "low_stock")]
}

const STORAGE_KEY = "notifications-read"
const MAX_STORED = 200

function loadRead(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const ids: unknown = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [])
  } catch {
    return new Set()
  }
}

function saveRead(ids: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids].slice(-MAX_STORED)))
  } catch {
    // Storage full or blocked: read state just won't persist.
  }
}

/** Which notifications were read, kept in localStorage per browser. */
export function useNotificationReads(): {
  isRead: (id: string) => boolean
  markRead: (ids: string[]) => void
} {
  const [read, setRead] = useState(loadRead)

  const markRead = useCallback((ids: string[]) => {
    setRead((prev) => {
      if (ids.every((id) => prev.has(id))) return prev
      const next = new Set(prev)
      for (const id of ids) next.add(id)
      saveRead(next)
      return next
    })
  }, [])

  const isRead = useCallback((id: string) => read.has(id), [read])
  return { isRead, markRead }
}
