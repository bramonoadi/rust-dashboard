import {
  HomeIcon,
  KeyRoundIcon,
  PackageIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { Permission } from "@/types/api"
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
  to: "/" | "/orders" | "/products" | "/users" | "/roles" | "/settings"
  icon: LucideIcon
  /** Exact match for the active state (needed for "/"). */
  exact?: boolean
  /** Key of the count shown on the right, filled by the sidebar. */
  countKey?: "users" | "roles"
  /** Hidden for users whose role lacks this permission. */
  permission?: Permission
}

/** A collapsible section of the sidebar; hidden when the user may see none of its links. */
export interface NavGroup {
  /** Stable id, used to remember whether the group is open. */
  id: string
  labelKey: keyof Messages["nav"]
  icon: LucideIcon
  children: NavLink[]
}

export type NavEntry = NavLink | NavGroup

export const isNavGroup = (entry: NavEntry): entry is NavGroup => "children" in entry

export const PRIMARY_NAV: NavEntry[] = [
  { labelKey: "home", to: "/", icon: HomeIcon, exact: true, permission: "dashboard.view" },
  {
    id: "store",
    labelKey: "store",
    icon: StoreIcon,
    children: [
      { labelKey: "orders", to: "/orders", icon: ShoppingCartIcon, permission: "orders.view" },
      { labelKey: "products", to: "/products", icon: PackageIcon, permission: "products.view" },
    ],
  },
  {
    id: "access",
    labelKey: "access",
    icon: KeyRoundIcon,
    children: [
      { labelKey: "users", to: "/users", icon: UsersIcon, countKey: "users", permission: "users.view" },
      { labelKey: "roles", to: "/roles", icon: ShieldCheckIcon, countKey: "roles", permission: "roles.view" },
    ],
  },
  { labelKey: "settings", to: "/settings", icon: SettingsIcon },
]

/** Same threshold as the API's LOW_STOCK_LEVEL. */
export const LOW_STOCK_LEVEL = 10
