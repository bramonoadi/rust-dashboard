import { describe, expect, it } from "vitest"

import { en } from "@/lib/i18n/en"
import { buildNotifications } from "./notifications"

import type { CommerceOverview } from "@/types/api"

const overview = (overrides: Partial<CommerceOverview>): CommerceOverview => ({
  totals: {
    revenue_30d: 0,
    revenue_prev_30d: 0,
    orders_30d: 0,
    orders_prev_30d: 0,
    avg_order_value_30d: 0,
    customers_total: 0,
    new_customers_30d: 0,
  },
  daily: [],
  statuses: [],
  low_stock: [],
  top_products: [],
  recent_orders: [],
  ...overrides,
})

describe("buildNotifications", () => {
  it("should put out-of-stock first, then orders, then low stock when all are present", () => {
    const list = buildNotifications(
      overview({
        low_stock: [
          { id: "p1", name: "Tote Bag", sku: "BAG-002", stock: 6 },
          { id: "p2", name: "Sandal", sku: "SHO-002", stock: 0 },
        ],
        recent_orders: [
          {
            id: "o1",
            number: 1260,
            customer_name: "Wulan Sari",
            customer_email: "w@mail.example",
            status: "pending",
            items: 2,
            total: 125_000_00,
            created_at: "2026-12-03T08:00:00Z",
          },
        ],
      }),
      "IDR",
      en,
    )

    expect(list.map((n) => n.kind)).toEqual(["out_of_stock", "order", "low_stock"])
    expect(list[1]).toMatchObject({ title: "New order #1260", link: { to: "/orders", search: { order: "o1" } } })
    expect(list[2]).toMatchObject({ description: "BAG-002 · 6 left", link: { search: { stock: "low" } } })
  })

  it("should give a stock alert a new id when the stock changes", () => {
    const at = (stock: number) =>
      buildNotifications(overview({ low_stock: [{ id: "p1", name: "Tote", sku: "T", stock }] }), "IDR", en)[0].id

    expect(at(6)).not.toBe(at(5))
  })
})
