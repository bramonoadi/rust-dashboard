import { describe, expect, it } from "vitest"

import { sameSet, setModule, togglePermission } from "./permission-meta"

import type { PermissionGroup } from "@/types/api"

const products: PermissionGroup = {
  module: "products",
  permissions: [
    { key: "products.view", action: "view" },
    { key: "products.create", action: "create" },
    { key: "products.delete", action: "delete" },
  ],
}

describe("togglePermission", () => {
  it("should also grant view when another action is granted", () => {
    expect(togglePermission([], products, "products.delete")).toEqual(["products.delete", "products.view"])
  })

  it("should remove the module's other actions when view is taken away", () => {
    const selected = ["orders.view", "products.create", "products.view"]
    expect(togglePermission(selected, products, "products.view")).toEqual(["orders.view"])
  })

  it("should keep view when only another action is taken away", () => {
    expect(togglePermission(["products.create", "products.view"], products, "products.create")).toEqual(["products.view"])
  })
})

describe("setModule", () => {
  it("should grant or clear every action of the module when toggled", () => {
    const all = setModule(["orders.view"], products, true)
    expect(all).toEqual(["orders.view", "products.create", "products.delete", "products.view"])
    expect(setModule(all, products, false)).toEqual(["orders.view"])
  })
})

describe("sameSet", () => {
  it("should ignore order when comparing", () => {
    expect(sameSet(["a", "b"], ["b", "a"])).toBe(true)
    expect(sameSet(["a"], ["a", "b"])).toBe(false)
  })
})
