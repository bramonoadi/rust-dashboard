import { LayoutDashboardIcon, PackageIcon, ShieldCheckIcon, ShoppingCartIcon, UsersIcon } from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { Permission, PermissionGroup } from "@/types/api"

export const MODULE_ICON: Record<string, LucideIcon> = {
  dashboard: LayoutDashboardIcon,
  orders: ShoppingCartIcon,
  products: PackageIcon,
  users: UsersIcon,
  roles: ShieldCheckIcon,
}

export function allPermissionKeys(groups: PermissionGroup[]): Permission[] {
  return groups.flatMap((g) => g.permissions.map((p) => p.key))
}

/**
 * Toggles one permission. Granting any action also grants the module's View,
 * and taking View away removes the module's other actions, since they need it.
 */
export function togglePermission(selected: Permission[], group: PermissionGroup, key: Permission): Permission[] {
  const next = new Set(selected)
  const viewKey = `${group.module}.view`
  const hasView = group.permissions.some((p) => p.key === viewKey)
  if (next.has(key)) {
    next.delete(key)
    if (key === viewKey) for (const p of group.permissions) next.delete(p.key)
  } else {
    next.add(key)
    if (hasView) next.add(viewKey)
  }
  return [...next].sort()
}

export function setModule(selected: Permission[], group: PermissionGroup, on: boolean): Permission[] {
  const next = new Set(selected)
  for (const p of group.permissions) {
    if (on) next.add(p.key)
    else next.delete(p.key)
  }
  return [...next].sort()
}

export function sameSet(a: Permission[], b: Permission[]): boolean {
  return a.length === b.length && a.every((k) => b.includes(k))
}
