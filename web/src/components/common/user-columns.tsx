import { AtSignIcon, CalendarIcon, CircleDotIcon, ShieldIcon, TypeIcon } from "lucide-react"

import { NameAvatar } from "./NameAvatar"
import { Pill } from "./Pill"
import { ROLE_LABEL, STATUS_LABEL } from "@/config/app"
import { formatDate } from "@/lib/format"

import type { SheetColumn } from "@/components/sheet/DataSheet"
import type { User, UserStatus } from "@/types/api"

const STATUS_DOT: Record<UserStatus, "success" | "warning" | "destructive"> = {
  active: "success",
  invited: "warning",
  suspended: "destructive",
}

/** Columns for a user list, shared by the Users page and the overview. */
export const USER_COLUMNS: SheetColumn<User>[] = [
  {
    key: "name",
    header: "Name",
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
    header: "Email",
    icon: AtSignIcon,
    className: "min-w-56",
    cell: (u) => <span className="text-muted-foreground">{u.email}</span>,
  },
  {
    key: "role",
    header: "Role",
    icon: ShieldIcon,
    cell: (u) => <Pill>{ROLE_LABEL[u.role]}</Pill>,
  },
  {
    key: "status",
    header: "Status",
    icon: CircleDotIcon,
    cell: (u) => <Pill dot={STATUS_DOT[u.status]}>{STATUS_LABEL[u.status]}</Pill>,
  },
  {
    key: "created_at",
    header: "Joined",
    icon: CalendarIcon,
    className: "whitespace-nowrap",
    cell: (u) => <span className="text-muted-foreground tabular-nums">{formatDate(u.created_at)}</span>,
  },
]
