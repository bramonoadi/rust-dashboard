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
import { NameAvatar } from "@/components/common/NameAvatar"
import { APP_NAME, APP_PLAN, PRIMARY_NAV, SAVED_VIEWS, SEAT_LIMIT } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"
import { meQuery, useLogout } from "@/services/auth"
import { overviewQuery } from "@/services/overview"
import { UsageCard } from "./UsageCard"
import { focusGlobalSearch, useSidebar } from "./sidebar-context"

import type { User } from "@/types/api"

const navItemClass =
  "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
const navItemActiveClass = "bg-sidebar-accent text-sidebar-accent-foreground"

function SectionLabel({ children }: { children: string }) {
  return <h2 className="mt-6 mb-1 px-2.5 text-xs font-medium text-muted-foreground">{children}</h2>
}

export function Sidebar({ className }: { className?: string }) {
  const { toggleCollapsed, setMobileOpen } = useSidebar()
  const { data: me } = useQuery(meQuery)
  const { data: overview } = useQuery(overviewQuery)
  const navigate = useNavigate()
  const location = useRouterState({ select: (s) => s.location })
  const activeRole = location.pathname === "/users" ? new URLSearchParams(location.searchStr).get("role") : null

  const counts = { users: overview?.totals.total_users }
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
          aria-label="Hide sidebar"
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
            void navigate({ to: "/users", search: (prev) => ({ ...prev, new: true }) })
          }}
        >
          <PlusIcon /> New
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label="Search"
          onClick={() => {
            closeMobile()
            focusGlobalSearch()
          }}
        >
          <SearchIcon />
        </Button>
      </div>

      <nav className="-mx-1 mt-4 flex-1 overflow-y-auto px-1" aria-label="Main">
        <ul className="space-y-0.5">
          {PRIMARY_NAV.map((item) => {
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
                  {item.label}
                  {count !== undefined && (
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{count}</span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        <SectionLabel>Saved views</SectionLabel>
        <ul className="space-y-0.5">
          {SAVED_VIEWS.map((view) => (
            <li key={view.role}>
              <Link
                to="/users"
                search={{ role: view.role }}
                className={cn(navItemClass, activeRole === view.role && navItemActiveClass)}
                onClick={closeMobile}
              >
                <view.icon className="size-4 text-muted-foreground" />
                {view.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <UsageCard
        title="Seats"
        badge={APP_PLAN}
        used={overview?.totals.total_users ?? 0}
        limit={SEAT_LIMIT}
        unit="seats"
        footnote={`${overview?.totals.active_users ?? 0} active now`}
        actionLabel="Manage"
        onAction={() => {
          closeMobile()
          void navigate({ to: "/users" })
        }}
      />

      {me && <UserMenu user={me} />}
    </aside>
  )
}

function UserMenu({ user }: { user: User }) {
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
    <div className="mt-3 flex items-center gap-3 px-1">
      <NameAvatar name={user.name} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Account menu" />}
        >
          <SettingsIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme ?? "dark"} onValueChange={(value) => setTheme(String(value))}>
              <DropdownMenuRadioItem value="dark">
                <MoonIcon /> Dark
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light">
                <SunIcon /> Light
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <MonitorIcon /> System
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => void navigate({ to: "/settings" })}>
            <SettingsIcon /> Settings
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={handleLogout} disabled={logout.isPending}>
            <LogOutIcon /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
