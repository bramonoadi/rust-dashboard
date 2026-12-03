import { describe, expect, it } from "vitest"

import { changeRatio, formatMoney, formatRelativeTime, hashIndex, initials } from "./format"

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

describe("formatMoney", () => {
  it("should convert minor units to whole currency units", () => {
    const formatted = formatMoney(125_000_000, "IDR")
    expect(formatted.replace(/\D/g, "")).toBe("1250000")
  })
})

describe("changeRatio", () => {
  it("should give the relative change against the previous period", () => {
    expect(changeRatio(120, 100)).toBeCloseTo(0.2)
    expect(changeRatio(80, 100)).toBeCloseTo(-0.2)
  })

  it("should return null when the previous period is zero", () => {
    expect(changeRatio(50, 0)).toBeNull()
  })
})

describe("formatRelativeTime", () => {
  const now = new Date("2026-12-03T12:00:00Z")

  it("should pick the largest whole unit when the time is in the past", () => {
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" })
    expect(formatRelativeTime("2026-12-03T11:55:00Z", now)).toBe(rtf.format(-5, "minute"))
    expect(formatRelativeTime("2026-12-03T09:00:00Z", now)).toBe(rtf.format(-3, "hour"))
    expect(formatRelativeTime("2026-12-01T12:00:00Z", now)).toBe(rtf.format(-2, "day"))
  })
})
