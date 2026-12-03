import { EyeIcon, HomeIcon, PackageIcon, PenLineIcon, SettingsIcon, ShieldIcon, ShoppingCartIcon, UsersIcon } from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { Role } from "@/types/api"
import type { Messages } from "@/lib/i18n/en"

/** Change these when starting a new project from this template. */
export const APP_NAME = "Dashboard"
/** ISO 4217 code for prices; the API sends amounts in minor units (cents / sen). */
export const CURRENCY = "IDR"
/** Revenue goal for a rolling 30 days, in whole currency units; shown in the sidebar card. */
export const SALES_TARGET_30D = 150_000_000

export interface NavLink {
  /** Key of the label in the `nav` dictionary. */
  labelKey: keyof Messages["nav"]
  to: "/" | "/orders" | "/products" | "/users" | "/settings"
  icon: LucideIcon
  /** Exact match for the active state (needed for "/"). */
  exact?: boolean
  /** Key of the count shown on the right, filled by the sidebar. */
  countKey?: "users"
}

export const PRIMARY_NAV: NavLink[] = [
  { labelKey: "home", to: "/", icon: HomeIcon, exact: true },
  { labelKey: "orders", to: "/orders", icon: ShoppingCartIcon },
  { labelKey: "products", to: "/products", icon: PackageIcon },
  { labelKey: "users", to: "/users", icon: UsersIcon, countKey: "users" },
  { labelKey: "settings", to: "/settings", icon: SettingsIcon },
]

export interface SavedView {
  role: Role
  icon: LucideIcon
}

/** Shortcuts in the sidebar's "Saved views" section; labels come from `savedViews` in the dictionaries. */
export const SAVED_VIEWS: SavedView[] = [
  { role: "admin", icon: ShieldIcon },
  { role: "editor", icon: PenLineIcon },
  { role: "viewer", icon: EyeIcon },
]

/** Same threshold as the API's LOW_STOCK_LEVEL. */
export const LOW_STOCK_LEVEL = 10
