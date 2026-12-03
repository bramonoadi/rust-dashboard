import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import {
  CopyIcon,
  EllipsisIcon,
  KeyRoundIcon,
  PencilIcon,
  ShieldCheckIcon,
  TableIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { Page } from "@/components/layout/Page"
import { PanelTabs } from "@/components/sheet/PanelTabs"
import { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { useCan } from "@/services/auth"
import { permissionsQuery, rolesQuery, useRoleDirectory } from "@/services/roles"
import { DeleteRoleDialog } from "./DeleteRoleDialog"
import { PermissionMatrix } from "./PermissionMatrix"
import { RoleIcon } from "./RoleBadge"
import { RoleCompare } from "./RoleCompare"
import { RoleFormDialog } from "./RoleFormDialog"
import { RoleList } from "./RoleList"
import { RoleMembers } from "./RoleMembers"
import { allPermissionKeys } from "./permission-meta"

import type { RoleFormState } from "./RoleFormDialog"
import type { RolesSearch } from "./search"
import type { RoleInfo } from "@/types/api"

export function RolesPage() {
  const t = useT()
  const search = useSearch({ from: "/_app/roles" })
  const navigate = useNavigate({ from: "/roles" })
  const can = useCan()
  const canManage = can("roles.manage")
  const directory = useRoleDirectory()
  const { data: roles, isPending, isError, error } = useQuery(rolesQuery)
  const { data: groups } = useQuery(permissionsQuery)

  const [form, setForm] = useState<RoleFormState | null>(null)
  const [deleting, setDeleting] = useState<RoleInfo | null>(null)

  const setSearch = (patch: Partial<RolesSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const list = roles ?? []
  const selected = list.find((r) => r.key === search.role) ?? list[0]
  const tab = search.tab ?? "permissions"
  const total = allPermissionKeys(groups ?? []).length
  const formState: RoleFormState | null = form ?? (canManage && search.new ? { mode: "create" } : null)

  const closeForm = (open: boolean) => {
    if (open) return
    setForm(null)
    if (search.new) setSearch({ new: undefined })
  }

  const tabs = [
    { id: "permissions", label: t.roles.tabs.permissions, icon: KeyRoundIcon, onSelect: () => setSearch({ tab: undefined }) },
    {
      id: "members",
      label: t.roles.tabs.members,
      icon: UsersIcon,
      count: selected?.user_count,
      onSelect: () => setSearch({ tab: "members" }),
    },
    { id: "compare", label: t.roles.tabs.compare, icon: TableIcon, onSelect: () => setSearch({ tab: "compare" }) },
  ]

  return (
    <Page title={t.roles.title} icon={ShieldCheckIcon}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <RoleList
          roles={list}
          loading={isPending}
          selectedKey={selected?.key}
          query={search.q ?? ""}
          onQueryChange={(q) => setSearch({ q: q || undefined })}
          onSelect={(key) => setSearch({ role: key })}
          onNew={canManage ? () => setForm({ mode: "create" }) : undefined}
          labelOf={directory.labelOf}
          descriptionOf={directory.descriptionOf}
          totalPermissions={total}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
          <PanelTabs tabs={tabs} activeId={tab} />

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            {isError ? (
              <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
                {t.roles.loadError(errorMessage(error))}
              </p>
            ) : !selected ? (
              <Skeleton className="h-28 w-full rounded-xl" />
            ) : (
              <>
                {tab !== "compare" && (
                  <RoleHeader
                    role={selected}
                    label={directory.labelOf(selected.key)}
                    description={directory.descriptionOf(selected)}
                    total={total}
                    canManage={canManage}
                    onEdit={() => setForm({ mode: "edit", role: selected })}
                    onDuplicate={() =>
                      setForm({
                        mode: "create",
                        name: t.roles.form.copyName(directory.labelOf(selected.key)),
                        color: selected.color,
                        template: selected.key,
                      })
                    }
                    onDelete={() => setDeleting(selected)}
                  />
                )}

                {tab === "permissions" &&
                  (groups ? (
                    <PermissionMatrix
                      key={`${selected.id}:${selected.updated_at}`}
                      role={selected}
                      groups={groups}
                      canManage={canManage}
                    />
                  ) : (
                    <Skeleton className="h-80 w-full rounded-xl" />
                  ))}
                {tab === "members" && <RoleMembers role={selected} directory={directory} />}
                {tab === "compare" && groups && (
                  <RoleCompare
                    roles={list}
                    groups={groups}
                    selectedKey={selected.key}
                    labelOf={directory.labelOf}
                    onOpen={(key) => setSearch({ role: key, tab: undefined })}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <RoleFormDialog
        state={formState}
        onOpenChange={closeForm}
        roles={list}
        labelOf={directory.labelOf}
        onCreated={(role) => setSearch({ role: role.key, tab: undefined, new: undefined })}
      />
      <DeleteRoleDialog
        role={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        roles={list}
        labelOf={directory.labelOf}
        onDeleted={() => setSearch({ role: undefined })}
      />
    </Page>
  )
}

interface RoleHeaderProps {
  role: RoleInfo
  label: string
  description: string
  total: number
  canManage: boolean
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
}

/** Name, description and figures of the open role, with its actions. */
function RoleHeader({ role, label, description, total, canManage, onEdit, onDuplicate, onDelete }: RoleHeaderProps) {
  const t = useT()
  const count = role.key === "admin" ? total : role.permissions.length

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-start">
      <RoleIcon color={role.color} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{label}</h2>
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
            {role.is_system ? t.roles.builtIn : t.roles.custom}
          </span>
        </div>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">{t.roles.tabs.members}</dt>
            <UsersIcon className="size-3.5" />
            <dd className="tabular-nums">{t.roles.membersCount(role.user_count)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">{t.roles.tabs.permissions}</dt>
            <KeyRoundIcon className="size-3.5" />
            <dd className="tabular-nums">{t.roles.permissionsCount(count, total)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>{t.roles.key}</dt>
            <dd className="font-mono text-foreground/80">{role.key}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>{t.roles.createdLabel}</dt>
            <dd>{formatDate(role.created_at)}</dd>
          </div>
        </dl>
      </div>
      {canManage && (
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" className="rounded-full" onClick={onEdit}>
            <PencilIcon /> {t.roles.edit}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t.roles.moreActions} />}>
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={onDuplicate}>
                <CopyIcon /> {t.roles.duplicate}
              </DropdownMenuItem>
              {!role.is_system && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={onDelete}>
                    <Trash2Icon /> {t.roles.delete}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </section>
  )
}
