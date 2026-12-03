import { describe, expect, it } from "vitest"

import { hashIndex, initials } from "./format"

describe("initials", () => {
  it("should use first and last name when there are several words", () => {
    expect(initials("Ayu Putri Lestari")).toBe("AL")
  })

  it("should use the first two letters of a single word", () => {
    expect(initials("admin")).toBe("AD")
  })

  it("should ignore extra spaces", () => {
    expect(initials("  budi   santoso ")).toBe("BS")
  })

  it("should fall back to a question mark for an empty name", () => {
    expect(initials("   ")).toBe("?")
  })
})

describe("hashIndex", () => {
  it("should return the same index for the same text", () => {
    expect(hashIndex("Citra Dewi", 5)).toBe(hashIndex("Citra Dewi", 5))
  })

  it("should stay within 0..n-1", () => {
    for (const name of ["a", "Budi", "Gita Ramadhani", "日本語", ""]) {
      const index = hashIndex(name, 5)
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThan(5)
    }
  })
})
