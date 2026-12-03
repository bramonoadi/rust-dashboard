const dateFormatter = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" })
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" })
const numberFormatter = new Intl.NumberFormat()
const percentFormatter = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" })

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

export function formatShortDate(iso: string): string {
  return shortDateFormatter.format(new Date(iso))
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

/** Money from minor units (cents / sen), whole units only, e.g. "Rp 1.250.000". */
export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(minor / 100)
}

/** Short money for chart axes, e.g. "Rp 12M". */
export function formatMoneyCompact(minor: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(minor / 100)
}

/** Change from `previous` to `current` as a ratio (0.12 = +12%), or null when there is nothing to compare. */
export function changeRatio(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null
}

export function formatPercentChange(ratio: number): string {
  return percentFormatter.format(ratio)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2)
  return letters.toUpperCase()
}

/** Stable index 0..n-1 from a string, for picking a colour per name. */
export function hashIndex(value: string, n: number): number {
  let hash = 0
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Math.abs(hash) % n
}

const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" })
const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
  ["week", 4.35],
  ["month", 12],
  ["year", Number.POSITIVE_INFINITY],
]

/** "5 min. ago", "yesterday", "3 wk. ago" — relative to `now`. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  let value = (new Date(iso).getTime() - now.getTime()) / 1000
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(value) < size) return relativeFormatter.format(Math.round(value), unit)
    value /= size
  }
  return relativeFormatter.format(Math.round(value), "year")
}
