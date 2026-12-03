import { PlusIcon, SearchIcon, UsersIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { RoleIcon } from "./RoleBadge"

import type { RoleInfo } from "@/types/api"

interface RoleListProps {
  roles: RoleInfo[]
  loading: boolean
  selectedKey: string | undefined
  query: string
  onQueryChange: (q: string) => void
  onSelect: (key: string) => void
  onNew?: () => void
  labelOf: (key: string) => string
  descriptionOf: (role: RoleInfo) => string
  totalPermissions: number
}

/** Left column of the Roles page: search, then one card per role. */
export function RoleList({
  roles,
  loading,
  selectedKey,
  query,
  onQueryChange,
  onSelect,
  onNew,
  labelOf,
  descriptionOf,
  totalPermissions,
}: RoleListProps) {
  const t = useT()
  const q = query.trim().toLowerCase()
  const shown = q
    ? roles.filter((r) => labelOf(r.key).toLowerCase().includes(q) || descriptionOf(r).toLowerCase().includes(q))
    : roles
  const users = roles.reduce((sum, r) => sum + r.user_count, 0)

  return (
    <aside className="flex min-h-0 w-full shrink-0 flex-col border-b lg:w-80 lg:border-r lg:border-b-0">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border bg-sidebar px-2.5 text-sm focus-within:border-ring/60">
          <SearchIcon className="size-4 text-muted-foreground" />
          <span className="sr-only">{t.roles.searchPlaceholder}</span>
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t.roles.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </label>
        {onNew && (
          <Button variant="outline" size="icon" className="rounded-lg" aria-label={t.roles.newRole} onClick={onNew}>
            <PlusIcon />
          </Button>
        )}
      </div>

      <ul className="max-h-64 min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2 lg:max-h-none" aria-label={t.roles.title}>
        {loading &&
          Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="flex gap-3 p-2.5">
              <Skeleton className="size-8 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </li>
          ))}
        {!loading && shown.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t.roles.noMatch}</li>
        )}
        {shown.map((role) => {
          const selected = role.key === selectedKey
          const count = role.key === "admin" ? totalPermissions : role.permissions.length
          return (
            <li key={role.id}>
              <button
                type="button"
                onClick={() => onSelect(role.key)}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-muted/50",
                  selected && "bg-muted hover:bg-muted",
                )}
              >
                <RoleIcon color={role.color} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{labelOf(role.key)}</span>
                    {role.is_system && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground">
                        {t.roles.builtIn}
                      </span>
                    )}
                  </span>
                  {descriptionOf(role) && (
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{descriptionOf(role)}</span>
                  )}
                  <span className="mt-1.5 flex items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                    <span className="flex items-center gap-1">
                      <UsersIcon className="size-3" />
                      {role.user_count}
                    </span>
                    <span>{t.roles.permissionsCount(count, totalPermissions)}</span>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="hidden border-t px-4 py-2.5 text-xs text-muted-foreground tabular-nums lg:block">
        {t.roles.summary(roles.length, users)}
      </p>
    </aside>
  )
}
