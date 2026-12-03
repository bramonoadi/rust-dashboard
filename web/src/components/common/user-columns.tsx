import { AtSignIcon, CalendarIcon, CircleDotIcon, ShieldIcon, TypeIcon } from "lucide-react"

import { NameAvatar } from "./NameAvatar"
import { Pill } from "./Pill"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ROLE_COLOR_CLASS } from "@/services/roles"

import type { SheetColumn } from "@/components/sheet/DataSheet"
import type { Messages } from "@/lib/i18n/en"
import type { RoleDirectory } from "@/services/roles"
import type { User, UserStatus } from "@/types/api"

const STATUS_DOT: Record<UserStatus, "success" | "warning" | "destructive"> = {
  active: "success",
  invited: "warning",
  suspended: "destructive",
}

/** Columns for a user list, shared by the Users page and the overview. */
export function userColumns(t: Messages, roles: Pick<RoleDirectory, "labelOf" | "colorOf">): SheetColumn<User>[] {
  return [
  {
    key: "name",
    header: t.users.columns.name,
    icon: TypeIcon,
    className: "min-w-48",
    cell: (u) => (
      <span className="flex items-center gap-2.5 font-medium">
        <NameAvatar name={u.name} size="sm" />
        <span className="truncate">{u.name}</span>
      </span>
    ),
  },
  {
    key: "email",
    header: t.users.columns.email,
    icon: AtSignIcon,
    className: "min-w-56",
    cell: (u) => <span className="text-muted-foreground">{u.email}</span>,
  },
  {
    key: "role",
    header: t.users.columns.role,
    icon: ShieldIcon,
    cell: (u) => (
      <Pill>
        <span className={cn("size-1.5 rounded-full", ROLE_COLOR_CLASS[roles.colorOf(u.role)].dot)} />
        {roles.labelOf(u.role)}
      </Pill>
    ),
  },
  {
    key: "status",
    header: t.users.columns.status,
    icon: CircleDotIcon,
    cell: (u) => <Pill dot={STATUS_DOT[u.status]}>{t.userStatus[u.status]}</Pill>,
  },
  {
    key: "created_at",
    header: t.users.columns.joined,
    icon: CalendarIcon,
    className: "whitespace-nowrap",
    cell: (u) => <span className="text-muted-foreground tabular-nums">{formatDate(u.created_at)}</span>,
  },
]
}
