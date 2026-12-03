import { Link, useNavigate, useRouterState } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import {
  ChevronDownIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  PanelLeftIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  TargetIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NameAvatar } from "@/components/common/NameAvatar"
import { APP_NAME, PRIMARY_NAV } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { meQuery, useCan, useLogout } from "@/services/auth"
import { ROLE_COLOR_CLASS, useRoleDirectory } from "@/services/roles"
import { overviewQuery } from "@/services/overview"
import { UsageCard } from "./UsageCard"
import { useSalesTarget } from "./useSalesTarget"
import { focusGlobalSearch, useSidebar } from "./sidebar-context"

import type { ReactElement } from "react"
import type { User } from "@/types/api"

const navItemClass =
  "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
const navItemActiveClass = "bg-sidebar-accent text-sidebar-accent-foreground"

const railItemClass =
  "flex size-9 items-center justify-center rounded-lg text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"

function SectionLabel({ children }: { children: string }) {
  return <h2 className="mt-6 mb-1 px-2.5 text-xs font-medium text-muted-foreground">{children}</h2>
}

/** In the icon rail every control is an icon; its name shows in a tooltip on the right. */
function RailTip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

interface SidebarProps {
  className?: string
  /** Icon-only rail (desktop collapsed state). */
  rail?: boolean
}

export function Sidebar({ className, rail = false }: SidebarProps) {
  if (rail) return <SidebarRail className={className} />
  return <SidebarFull className={className} />
}

function SidebarFull({ className }: { className?: string }) {
  const t = useT()
  const { toggleCollapsed, setMobileOpen } = useSidebar()
  const target = useSalesTarget()
  const { data: me } = useQuery(meQuery)
  const { data: overview } = useQuery(overviewQuery)
  const navigate = useNavigate()
  const location = useRouterState({ select: (s) => s.location })
  const activeRole = location.pathname === "/users" ? new URLSearchParams(location.searchStr).get("role") : null

  const can = useCan()
  const { roles, labelOf } = useRoleDirectory()
  const nav = PRIMARY_NAV.filter((item) => !item.permission || can(item.permission))
  const counts = { users: overview?.totals.total_users, roles: roles.length || undefined }
  const closeMobile = () => setMobileOpen(false)

  return (
    <aside className={cn("flex h-full w-64 shrink-0 flex-col bg-sidebar px-3 pt-3 pb-3 text-sidebar-foreground", className)}>
      {/* Brand row */}
      <div className="flex h-9 items-center gap-2 px-1">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <LayoutDashboardIcon className="size-4" />
        </span>
        <span className="text-[15px] font-semibold">{APP_NAME}</span>
        <ChevronDownIcon className="size-4 text-muted-foreground" />
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto hidden text-muted-foreground lg:inline-flex"
          onClick={toggleCollapsed}
          aria-label={t.shell.collapseSidebar}
        >
          <PanelLeftIcon />
        </Button>
      </div>

      {/* New + search */}
      <div className="mt-4 flex items-center gap-2">
        <Button
          variant="outline"
          className="h-9 flex-1 justify-start gap-2 rounded-full px-3.5"
          onClick={() => {
            closeMobile()
            void navigate({ to: "/users", search: { new: true } })
          }}
        >
          <PlusIcon /> {t.shell.newButton}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label={t.common.search}
          onClick={() => {
            closeMobile()
            focusGlobalSearch()
          }}
        >
          <SearchIcon />
        </Button>
      </div>

      <nav className="-mx-1 mt-4 flex-1 overflow-y-auto px-1" aria-label={t.nav.main}>
        <ul className="space-y-0.5">
          {nav.map((item) => {
            const count = item.countKey ? counts[item.countKey] : undefined
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.exact ?? false, includeSearch: false }}
                  className={navItemClass}
                  activeProps={{ className: navItemActiveClass }}
                  onClick={closeMobile}
                >
                  <item.icon className="size-4 text-muted-foreground" />
                  {t.nav[item.labelKey]}
                  {count !== undefined && (
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{count}</span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        {can("users.view") && roles.length > 0 && (
          <>
            <SectionLabel>{t.savedViews.title}</SectionLabel>
            <ul className="space-y-0.5">
              {roles.map((role) => (
                <li key={role.key}>
                  <Link
                    to="/users"
                    search={{ role: role.key }}
                    className={cn(navItemClass, activeRole === role.key && navItemActiveClass)}
                    onClick={closeMobile}
                  >
                    <span className="flex size-4 items-center justify-center">
                      <span className={cn("size-2 rounded-full", ROLE_COLOR_CLASS[role.color].dot)} />
                    </span>
                    <span className="truncate">{labelOf(role.key)}</span>
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{role.user_count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>

      <UsageCard
        icon={TargetIcon}
        title={t.shell.salesTarget}
        badge={t.common.days30}
        value={target.revenueLabel}
        caption={t.shell.salesTargetOf(target.targetLabel)}
        progress={target.progress}
        meterLabel={t.shell.salesTargetMeter(target.percent)}
        footnote={t.shell.pendingOrders(target.pending)}
        actionLabel={t.shell.review}
        onAction={() => {
          closeMobile()
          void navigate({ to: "/orders", search: { status: "pending" } })
        }}
      />

      {me && <UserMenu user={me} />}
    </aside>
  )
}

function SidebarRail({ className }: { className?: string }) {
  const t = useT()
  const { toggleCollapsed } = useSidebar()
  const { data: me } = useQuery(meQuery)
  const { data: overview } = useQuery(overviewQuery)
  const navigate = useNavigate()
  const location = useRouterState({ select: (s) => s.location })
  const activeRole = location.pathname === "/users" ? new URLSearchParams(location.searchStr).get("role") : null

  const can = useCan()
  const { roles, labelOf } = useRoleDirectory()
  const nav = PRIMARY_NAV.filter((item) => !item.permission || can(item.permission))
  const counts = { users: overview?.totals.total_users, roles: roles.length || undefined }
  const target = useSalesTarget()
  const targetLabel = t.shell.salesTargetRail(target.percent, target.revenueLabel, target.targetLabel)

  const railLink = (key: string, label: string, link: ReactElement) => (
    <li key={key}>
      <RailTip label={label}>{link}</RailTip>
    </li>
  )

  return (
    <aside
      className={cn(
        "flex h-full w-14 shrink-0 flex-col items-center bg-sidebar pt-3 pb-3 text-sidebar-foreground",
        className,
      )}
    >
      <RailTip label={t.shell.expandSidebar}>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={t.shell.expandSidebar}
          className="group/brand relative flex size-9 items-center justify-center rounded-lg hover:bg-sidebar-accent"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground group-hover/brand:hidden">
            <LayoutDashboardIcon className="size-4" />
          </span>
          <PanelLeftIcon className="hidden size-4 text-muted-foreground group-hover/brand:block" />
        </button>
      </RailTip>

      <div className="mt-4 flex flex-col items-center gap-2">
        <RailTip label={t.shell.newUser}>
          <Button
            variant="outline"
            size="icon-lg"
            className="rounded-full"
            aria-label={t.shell.newUser}
            onClick={() => void navigate({ to: "/users", search: { new: true } })}
          >
            <PlusIcon />
          </Button>
        </RailTip>
        <RailTip label={t.shell.searchShortcut}>
          <Button variant="outline" size="icon-lg" className="rounded-full" aria-label={t.common.search} onClick={focusGlobalSearch}>
            <SearchIcon />
          </Button>
        </RailTip>
      </div>

      <nav className="mt-4 flex flex-1 flex-col items-center overflow-y-auto" aria-label={t.nav.main}>
        <ul className="flex flex-col items-center gap-0.5">
          {nav.map((item) => {
            const count = item.countKey ? counts[item.countKey] : undefined
            const name = t.nav[item.labelKey]
            const label = count !== undefined ? `${name} · ${count}` : name
            return railLink(
              item.to,
              label,
              <Link
                to={item.to}
                aria-label={name}
                activeOptions={{ exact: item.exact ?? false, includeSearch: false }}
                className={railItemClass}
                activeProps={{ className: navItemActiveClass }}
              >
                <item.icon className="size-4" />
              </Link>,
            )
          })}
        </ul>

        {can("users.view") && roles.length > 0 && (
          <>
            <span className="my-3 h-px w-6 bg-sidebar-border" aria-hidden />
            <ul className="flex flex-col items-center gap-0.5" aria-label={t.savedViews.title}>
              {roles.map((role) =>
                railLink(
                  role.key,
                  `${labelOf(role.key)} · ${role.user_count}`,
                  <Link
                    to="/users"
                    search={{ role: role.key }}
                    aria-label={labelOf(role.key)}
                    className={cn(railItemClass, activeRole === role.key && navItemActiveClass)}
                  >
                    <span className={cn("size-2.5 rounded-full", ROLE_COLOR_CLASS[role.color].dot)} />
                  </Link>,
                ),
              )}
            </ul>
          </>
        )}
      </nav>

      <RailTip label={targetLabel}>
        <button
          type="button"
          aria-label={targetLabel}
          onClick={() => void navigate({ to: "/" })}
          className={cn(railItemClass, "border border-sidebar-border")}
        >
          <TargetIcon className="size-4" />
        </button>
      </RailTip>

      {me && <UserMenu user={me} compact />}
    </aside>
  )
}

function UserMenu({ user, compact = false }: { user: User; compact?: boolean }) {
  const t = useT()
  const logout = useLogout()
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => void navigate({ to: "/login" }),
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <div className={cn("mt-3 flex items-center gap-3", compact ? "justify-center" : "px-1")}>
      {!compact && (
        <>
          <NameAvatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </>
      )}
      <DropdownMenu>
        {compact ? (
          <DropdownMenuTrigger
            render={<button type="button" className="rounded-full" aria-label={t.shell.accountMenuFor(user.name)} />}
          >
            <NameAvatar name={user.name} size="lg" />
          </DropdownMenuTrigger>
        ) : (
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t.shell.accountMenu} />}
          >
            <SettingsIcon />
          </DropdownMenuTrigger>
        )}
        <DropdownMenuContent side={compact ? "right" : "top"} align="end" className="w-52">
          {compact && (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
                <span className="block truncate text-xs">{user.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
            </DropdownMenuGroup>
          )}
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t.shell.theme}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme ?? "dark"} onValueChange={(value) => setTheme(String(value))}>
              <DropdownMenuRadioItem value="dark">
                <MoonIcon /> {t.shell.dark}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light">
                <SunIcon /> {t.shell.light}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <MonitorIcon /> {t.shell.system}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void navigate({ to: "/settings" })}>
            <SettingsIcon /> {t.nav.settings}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={handleLogout} disabled={logout.isPending}>
            <LogOutIcon /> {t.shell.logOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
