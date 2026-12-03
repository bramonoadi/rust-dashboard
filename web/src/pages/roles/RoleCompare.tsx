import { CheckIcon, MinusIcon } from "lucide-react"

import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { ROLE_COLOR_CLASS } from "@/services/roles"
import { MODULE_ICON } from "./permission-meta"

import type { PermissionGroup, RoleInfo } from "@/types/api"

interface RoleCompareProps {
  roles: RoleInfo[]
  groups: PermissionGroup[]
  selectedKey: string | undefined
  labelOf: (key: string) => string
  onOpen: (key: string) => void
}

/** Every permission (rows) against every role (columns), read only. */
export function RoleCompare({ roles, groups, selectedKey, labelOf, onOpen }: RoleCompareProps) {
  const t = useT()
  const has = (role: RoleInfo, key: string) => role.key === "admin" || role.permissions.includes(key)

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t.roles.compare.hint}</p>
      <div className="overflow-auto rounded-xl border bg-card">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b">
              <th scope="col" className="min-w-52 px-4 py-3 text-left font-normal text-muted-foreground">
                {t.roles.compare.permission}
              </th>
              {roles.map((role) => (
                <th
                  key={role.id}
                  scope="col"
                  className={cn("min-w-28 border-l px-3 py-3 font-medium", role.key === selectedKey && "bg-primary/5")}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(role.key)}
                    className="mx-auto flex items-center gap-1.5 hover:underline"
                  >
                    <span className={cn("size-2 rounded-full", ROLE_COLOR_CLASS[role.color].dot)} />
                    <span className="max-w-32 truncate">{labelOf(role.key)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const Icon = MODULE_ICON[group.module]
              return [
                <tr key={group.module} className="border-b bg-muted/30">
                  <th scope="rowgroup" colSpan={roles.length + 1} className="px-4 py-2 text-left text-xs font-medium">
                    <span className="flex items-center gap-2">
                      {Icon && <Icon className="size-3.5 text-muted-foreground" />}
                      {t.roles.modules[group.module] ?? group.module}
                    </span>
                  </th>
                </tr>,
                ...group.permissions.map((p) => (
                  <tr key={p.key} className="border-b last:border-b-0">
                    <th scope="row" className="px-4 py-2.5 pl-10 text-left font-normal">
                      {t.roles.actions[p.action] ?? p.action}
                    </th>
                    {roles.map((role) => (
                      <td
                        key={role.id}
                        className={cn("border-l px-3 py-2.5 text-center", role.key === selectedKey && "bg-primary/5")}
                      >
                        {has(role, p.key) ? (
                          <CheckIcon className="mx-auto size-4 text-success" role="img" aria-label={t.roles.compare.granted} />
                        ) : (
                          <MinusIcon className="mx-auto size-4 text-muted-foreground/40" role="img" aria-label={t.roles.compare.denied} />
                        )}
                      </td>
                    ))}
                  </tr>
                )),
              ]
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
