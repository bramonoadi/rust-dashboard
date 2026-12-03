import { describe, expect, it } from "vitest"

import { productsSearchSchema } from "./search"

describe("productsSearchSchema", () => {
  it("should keep valid filters from the URL", () => {
    const input = { q: "acc", stock: "low", page: 2, sort: "sold_30d", dir: "desc", new: true }
    expect(productsSearchSchema.parse(input)).toEqual(input)
  })

  it("should drop an unknown stock level or sort instead of failing the page", () => {
    const parsed = productsSearchSchema.parse({ stock: "plenty", sort: "cost" })
    expect(parsed.stock).toBeUndefined()
    expect(parsed.sort).toBeUndefined()
  })
})
