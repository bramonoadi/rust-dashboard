import { EyeIcon, HomeIcon, PackageIcon, PenLineIcon, SettingsIcon, ShieldIcon, ShoppingCartIcon, UsersIcon } from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { OrderStatus, Role, StockLevel } from "@/types/api"

/** Change these when starting a new project from this template. */
export const APP_NAME = "Dashboard"
/** ISO 4217 code for prices; the API sends amounts in minor units (cents / sen). */
export const CURRENCY = "IDR"
/** Revenue goal for a rolling 30 days, in whole currency units; shown in the sidebar card. */
export const SALES_TARGET_30D = 150_000_000

export interface NavLink {
  label: string
  to: "/" | "/orders" | "/products" | "/users" | "/settings"
  icon: LucideIcon
  /** Exact match for the active state (needed for "/"). */
  exact?: boolean
  /** Key of the count shown on the right, filled by the sidebar. */
  countKey?: "users"
}

export const PRIMARY_NAV: NavLink[] = [
  { label: "Home", to: "/", icon: HomeIcon, exact: true },
  { label: "Orders", to: "/orders", icon: ShoppingCartIcon },
  { label: "Products", to: "/products", icon: PackageIcon },
  { label: "Users", to: "/users", icon: UsersIcon, countKey: "users" },
  { label: "Settings", to: "/settings", icon: SettingsIcon },
]

export interface SavedView {
  label: string
  role: Role
  icon: LucideIcon
}

/** Shortcuts in the sidebar's "Saved views" section. */
export const SAVED_VIEWS: SavedView[] = [
  { label: "Admins", role: "admin", icon: ShieldIcon },
  { label: "Editors", role: "editor", icon: PenLineIcon },
  { label: "Viewers", role: "viewer", icon: EyeIcon },
]

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
}

export const STATUS_LABEL = {
  active: "Active",
  invited: "Invited",
  suspended: "Suspended",
} as const

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
}

/** Same threshold as the API's LOW_STOCK_LEVEL. */
export const LOW_STOCK_LEVEL = 10

export const STOCK_LEVEL_LABEL: Record<StockLevel, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
}
