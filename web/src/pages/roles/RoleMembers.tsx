import { useQuery } from "@tanstack/react-query"
import { AtSignIcon, CalendarIcon, CircleDotIcon, ShieldIcon, TypeIcon, UserPlusIcon, UsersIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { NameAvatar } from "@/components/common/NameAvatar"
import { Pill } from "@/components/common/Pill"
import { DataSheet } from "@/components/sheet/DataSheet"
import { errorMessage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { meQuery, useCan } from "@/services/auth"
import { useChangeUserRole } from "@/services/roles"
import { usersQuery } from "@/services/users"
import { AddMembersDialog } from "./AddMembersDialog"

import type { SheetColumn } from "@/components/sheet/DataSheet"
import type { RoleDirectory } from "@/services/roles"
import type { RoleInfo, User } from "@/types/api"

const STATUS_DOT = { active: "success", invited: "warning", suspended: "destructive" } as const

interface RoleMembersProps {
  role: RoleInfo
  directory: RoleDirectory
}

/** People who have the role; each can be moved to another role from here. */
export function RoleMembers({ role, directory }: RoleMembersProps) {
  const t = useT()
  const can = useCan()
  const canMove = can("users.update")
  const { data: me } = useQuery(meQuery)
  const [adding, setAdding] = useState(false)
  const { data, isPending, isError, error } = useQuery(
    usersQuery({ role: role.key, per_page: 100, sort: "name", dir: "asc" }),
  )
  const changeRole = useChangeUserRole()
  const roleItems = directory.roles.map((r) => ({ value: r.key, label: directory.labelOf(r.key) }))

  const move = (user: User, key: string) => {
    if (key === user.role) return
    changeRole.mutate(
      { id: user.id, role: key },
      {
        onSuccess: () => toast.success(t.roles.members.moved(user.name, directory.labelOf(key))),
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  const columns: SheetColumn<User>[] = [
    {
      key: "name",
      header: t.users.columns.name,
      icon: TypeIcon,
      className: "min-w-48",
      cell: (u) => (
        <span className="flex items-center gap-2.5 font-medium">
          <NameAvatar name={u.name} size="sm" />
          <span className="truncate">{u.name}</span>
          {u.id === me?.id && <Pill className="h-5 px-1.5 text-[10px]">{t.roles.members.you}</Pill>}
        </span>
      ),
    },
    {
      key: "email",
      header: t.users.columns.email,
      icon: AtSignIcon,
      className: "min-w-52",
      cell: (u) => <span className="text-muted-foreground">{u.email}</span>,
    },
    {
      key: "status",
      header: t.users.columns.status,
      icon: CircleDotIcon,
      className: "w-32",
      cell: (u) => <Pill dot={STATUS_DOT[u.status]}>{t.userStatus[u.status]}</Pill>,
    },
    {
      key: "joined",
      header: t.users.columns.joined,
      icon: CalendarIcon,
      className: "w-32 whitespace-nowrap",
      cell: (u) => <span className="text-muted-foreground tabular-nums">{formatDate(u.created_at)}</span>,
    },
    {
      key: "role",
      header: t.users.columns.role,
      icon: ShieldIcon,
      className: "w-44",
      cell: (u) =>
        canMove && u.id !== me?.id ? (
          <Select items={roleItems} value={u.role} onValueChange={(v) => move(u, String(v))}>
            <SelectTrigger size="sm" className="w-40" aria-label={t.roles.members.changeRole(u.name)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roleItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="text-muted-foreground">{directory.labelOf(u.role)}</span>
        ),
    },
  ]

  return (
    <>
      <DataSheet
        icon={UsersIcon}
        title={t.roles.tabs.members}
        status={isPending ? t.common.loading : t.roles.membersCount(data?.total ?? 0)}
        actions={
          canMove && (
            <Button variant="outline" className="rounded-full" onClick={() => setAdding(true)}>
              <UserPlusIcon /> {t.roles.members.add}
            </Button>
          )
        }
        columns={columns}
        rows={data?.items ?? []}
        getRowId={(u) => u.id}
        loading={isPending}
        emptyText={isError ? t.users.loadError(errorMessage(error)) : t.roles.members.empty}
        minRows={6}
      />
      <AddMembersDialog
        open={adding}
        onOpenChange={setAdding}
        role={role}
        roleLabel={directory.labelOf(role.key)}
        labelOf={directory.labelOf}
      />
    </>
  )
}
