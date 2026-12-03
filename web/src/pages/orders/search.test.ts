import { describe, expect, it } from "vitest"

import { ordersSearchSchema } from "./search"

describe("ordersSearchSchema", () => {
  it("should keep valid filters and the open order from the URL", () => {
    const input = { q: "#1042", status: "shipped", page: 3, sort: "total", dir: "asc", order: "abc" }
    expect(ordersSearchSchema.parse(input)).toEqual(input)
  })

  it("should drop an unknown status or sort instead of failing the page", () => {
    const parsed = ordersSearchSchema.parse({ status: "lost", sort: "o.total; DROP TABLE orders" })
    expect(parsed.status).toBeUndefined()
    expect(parsed.sort).toBeUndefined()
  })
})
