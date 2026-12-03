import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { ArrowRightIcon, BellIcon, CheckCheckIcon, PackageXIcon, ShoppingBagIcon, TriangleAlertIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { CURRENCY } from "@/config/app"
import { formatRelativeTime } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { commerceOverviewQuery } from "@/services/commerce"
import { buildNotifications, useNotificationReads } from "./notifications"

import type { LucideIcon } from "lucide-react"
import type { AppNotification, NotificationKind } from "./notifications"

const KIND_STYLE: Record<NotificationKind, { icon: LucideIcon; className: string }> = {
  order: { icon: ShoppingBagIcon, className: "bg-primary/15 text-primary" },
  out_of_stock: { icon: PackageXIcon, className: "bg-destructive/15 text-destructive" },
  low_stock: { icon: TriangleAlertIcon, className: "bg-warning/15 text-warning" },
}

type Filter = "all" | "unread"

/** The bell in the top bar: new orders and stock alerts in a dropdown. */
export function NotificationsMenu() {
  const t = useT()
  const navigate = useNavigate()
  const { data, isPending } = useQuery(commerceOverviewQuery)
  const { isRead, markRead } = useNotificationReads()
  const [filter, setFilter] = useState<Filter>("all")

  const notifications = useMemo(() => (data ? buildNotifications(data, CURRENCY, t) : []), [data, t])
  const unread = notifications.filter((n) => !isRead(n.id))
  const shown = filter === "unread" ? unread : notifications

  const open = (n: AppNotification) => {
    markRead([n.id])
    if (n.link.to === "/orders") void navigate({ to: "/orders", search: n.link.search })
    else void navigate({ to: "/products", search: n.link.search })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative text-muted-foreground"
            aria-label={unread.length > 0 ? t.notifications.unreadLabel(unread.length) : t.notifications.title}
          />
        }
      >
        <BellIcon />
        {unread.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-background">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(380px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center gap-2 px-4 pt-3.5 pb-3">
          <p className="text-sm font-semibold">{t.notifications.title}</p>
          {unread.length > 0 && (
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] leading-none font-medium text-primary tabular-nums">
              {t.notifications.newCount(unread.length)}
            </span>
          )}
          <button
            type="button"
            onClick={() => markRead(notifications.map((n) => n.id))}
            disabled={unread.length === 0}
            className="ml-auto flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
          >
            <CheckCheckIcon className="size-3.5" />
            {t.notifications.markAllRead}
          </button>
        </div>

        <div className="flex gap-1 border-b px-4 pb-2.5" role="group" aria-label={t.notifications.filterLabel}>
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                filter === value ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value === "all" ? t.common.all : `${t.notifications.unread}${unread.length > 0 ? ` · ${unread.length}` : ""}`}
            </button>
          ))}
        </div>

        <div className="max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
          {isPending ? (
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex gap-3 px-2.5 py-2.5">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <CheckCheckIcon className="size-5" />
              </span>
              <p className="text-sm font-medium">{t.notifications.caughtUp}</p>
              <p className="text-xs text-muted-foreground">{t.notifications.caughtUpHint}</p>
            </div>
          ) : (
            shown.map((n) => <NotificationRow key={n.id} notification={n} read={isRead(n.id)} onOpen={open} />)
          )}
        </div>

        <div className="border-t p-1.5">
          <DropdownMenuItem
            onClick={() => void navigate({ to: "/orders" })}
            className="justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-muted-foreground"
          >
            {t.notifications.viewAllOrders}
            <ArrowRightIcon className="size-3.5" />
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface NotificationRowProps {
  notification: AppNotification
  read: boolean
  onOpen: (notification: AppNotification) => void
}

function NotificationRow({ notification: n, read, onOpen }: NotificationRowProps) {
  const t = useT()
  const { icon: Icon, className } = KIND_STYLE[n.kind]
  return (
    <DropdownMenuItem onClick={() => onOpen(n)} className="items-start gap-3 rounded-lg px-2.5 py-2.5">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", className)}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm", read ? "text-muted-foreground" : "font-medium text-foreground")}>
          {n.title}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{n.description}</span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground/70">
          {n.at ? formatRelativeTime(n.at) : t.notifications.needsAttention}
        </span>
      </span>
      {!read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label={t.notifications.unreadDot} />}
    </DropdownMenuItem>
  )
}
