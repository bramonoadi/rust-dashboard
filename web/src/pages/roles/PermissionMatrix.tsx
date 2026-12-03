import { CheckIcon, InfoIcon, Loader2Icon, LockIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useUpdateRole } from "@/services/roles"
import { MODULE_ICON, allPermissionKeys, sameSet, setModule, togglePermission } from "./permission-meta"

import type { Permission, PermissionGroup, RoleInfo } from "@/types/api"

interface PermissionMatrixProps {
  role: RoleInfo
  groups: PermissionGroup[]
  canManage: boolean
}

/**
 * One card per module with a check per action. Changes stay local until saved;
 * the parent re-mounts this (key) when another role or a newer version arrives.
 */
export function PermissionMatrix({ role, groups, canManage }: PermissionMatrixProps) {
  const t = useT()
  const all = allPermissionKeys(groups)
  const locked = role.key === "admin"
  const editable = canManage && !locked
  const [draft, setDraft] = useState<Permission[]>(locked ? all : role.permissions)
  const dirty = !sameSet(draft, locked ? all : role.permissions)
  const update = useUpdateRole()

  const save = () => {
    update.mutate(
      {
        id: role.id,
        input: { name: role.name, description: role.description, color: role.color, permissions: draft },
      },
      {
        onSuccess: () => toast.success(t.roles.saved),
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  }

  return (
    <div className="space-y-3">
      {(locked || !canManage) && (
        <p className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
          {locked ? <LockIcon className="size-4 shrink-0" /> : <InfoIcon className="size-4 shrink-0" />}
          {locked ? t.roles.adminLocked : t.roles.readOnly}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-48 flex-1 items-center gap-3">
          <div className="h-1.5 max-w-56 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${all.length ? (draft.length / all.length) * 100 : 0}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t.roles.permissionsCount(draft.length, all.length)}
          </span>
        </div>
        {editable && (
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => setDraft(all)} disabled={draft.length === all.length}>
              {t.roles.grantAll}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDraft([])} disabled={draft.length === 0}>
              {t.roles.clearAll}
            </Button>
          </div>
        )}
      </div>

      <div className="divide-y overflow-hidden rounded-xl border bg-card">
        {groups.map((group) => {
          const Icon = MODULE_ICON[group.module] ?? InfoIcon
          const granted = group.permissions.filter((p) => draft.includes(p.key)).length
          const full = granted === group.permissions.length
          return (
            <section key={group.module} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    {t.roles.modules[group.module] ?? group.module}
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                      {granted}/{group.permissions.length}
                    </span>
                  </h3>
                  <p className="truncate text-xs text-muted-foreground">{t.roles.moduleHints[group.module] ?? ""}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.roles.modules[group.module]}>
                {group.permissions.map((p) => (
                  <PermissionCheck
                    key={p.key}
                    label={t.roles.actions[p.action] ?? p.action}
                    checked={draft.includes(p.key)}
                    disabled={!editable}
                    onToggle={() => setDraft((d) => togglePermission(d, group, p.key))}
                  />
                ))}
                {editable && group.permissions.length > 1 && (
                  <>
                    <span className="mx-1 h-5 w-px bg-border" aria-hidden />
                    <PermissionCheck
                      label={t.roles.allInModule}
                      checked={full}
                      subtle
                      onToggle={() => setDraft((d) => setModule(d, group, !full))}
                    />
                  </>
                )}
              </div>
            </section>
          )
        })}
      </div>

      {editable && dirty && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-xl border bg-popover px-4 py-3 shadow-lg">
          <span className="size-2 rounded-full bg-warning" aria-hidden />
          <span className="text-sm font-medium">{t.roles.unsaved}</span>
          <span className="text-xs text-muted-foreground">{t.roles.viewNeeded}</span>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={() => setDraft(role.permissions)} disabled={update.isPending}>
              {t.roles.reset}
            </Button>
            <Button onClick={save} disabled={update.isPending}>
              {update.isPending && <Loader2Icon className="animate-spin" />}
              {t.roles.save}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

interface PermissionCheckProps {
  label: string
  checked: boolean
  disabled?: boolean
  subtle?: boolean
  onToggle: () => void
}

function PermissionCheck({ label, checked, disabled = false, subtle = false, onToggle }: PermissionCheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed",
        checked ? "border-primary/50 bg-primary/10 text-foreground" : "text-muted-foreground hover:text-foreground",
        subtle && !checked && "border-dashed",
        disabled && !checked && "opacity-60",
      )}
    >
      <span
        className={cn(
          "flex size-4 items-center justify-center rounded-[4px] border",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
        )}
        aria-hidden
      >
        {checked && <CheckIcon className="size-3" strokeWidth={3} />}
      </span>
      {label}
    </button>
  )
}
