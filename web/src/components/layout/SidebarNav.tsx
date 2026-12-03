import { Link, useNavigate, useRouterState } from "@tanstack/react-router"
import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PRIMARY_NAV, isNavGroup } from "@/config/app"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useCan } from "@/services/auth"
import { navItemActiveClass, navItemClass, railItemClass } from "./nav-classes"

import type { ReactElement } from "react"
import type { NavEntry, NavGroup, NavLink } from "@/config/app"

/** Counts shown next to links, keyed by `NavLink.countKey`. */
export type NavCounts = Partial<Record<NonNullable<NavLink["countKey"]>, number>>

const CLOSED_KEY = "sidebar-closed-groups"

/** The main nav without the links the user may not open; groups left empty are dropped. */
function useVisibleNav(): NavEntry[] {
  const can = useCan()
  const allowed = (link: NavLink) => !link.permission || can(link.permission)
  return PRIMARY_NAV.flatMap((entry): NavEntry[] => {
    if (!isNavGroup(entry)) return allowed(entry) ? [entry] : []
    const children = entry.children.filter(allowed)
    return children.length ? [{ ...entry, children }] : []
  })
}

function useIsActive(): (link: NavLink) => boolean {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (link) => (link.exact ? pathname === link.to : pathname === link.to || pathname.startsWith(`${link.to}/`))
}

/** Groups the user closed, remembered in this browser; every group starts open. */
function useClosedGroups(): [Set<string>, (id: string) => void] {
  const [closed, setClosed] = useState<Set<string>>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? "[]")
      return new Set(Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [])
    } catch {
      return new Set()
    }
  })
  const toggle = (id: string) =>
    setClosed((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      localStorage.setItem(CLOSED_KEY, JSON.stringify([...next]))
      return next
    })
  return [closed, toggle]
}

function Count({ value }: { value: number | undefined }) {
  if (value === undefined) return null
  return <span className="ml-auto text-xs text-muted-foreground tabular-nums">{value}</span>
}

interface SidebarNavProps {
  counts: NavCounts
  onNavigate?: () => void
}

/** Main nav of the full sidebar: plain links and collapsible groups. */
export function SidebarNav({ counts, onNavigate }: SidebarNavProps) {
  const t = useT()
  const nav = useVisibleNav()
  const isActive = useIsActive()
  const [closed, toggle] = useClosedGroups()

  return (
    <ul className="space-y-0.5">
      {nav.map((entry) =>
        isNavGroup(entry) ? (
          <NavGroupItem
            key={entry.id}
            group={entry}
            open={!closed.has(entry.id)}
            onToggle={() => toggle(entry.id)}
            active={entry.children.some(isActive)}
            counts={counts}
            onNavigate={onNavigate}
          />
        ) : (
          <li key={entry.to}>
            <Link
              to={entry.to}
              activeOptions={{ exact: entry.exact ?? false, includeSearch: false }}
              className={navItemClass}
              activeProps={{ className: navItemActiveClass }}
              onClick={onNavigate}
            >
              <entry.icon className="size-4 text-muted-foreground" />
              {t.nav[entry.labelKey]}
              <Count value={entry.countKey ? counts[entry.countKey] : undefined} />
            </Link>
          </li>
        ),
      )}
    </ul>
  )
}

interface NavGroupItemProps extends SidebarNavProps {
  group: NavGroup
  open: boolean
  onToggle: () => void
  /** One of its links is the current page. */
  active: boolean
}

function NavGroupItem({ group, open, onToggle, active, counts, onNavigate }: NavGroupItemProps) {
  const t = useT()
  const panelId = `nav-group-${group.id}`

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={cn(navItemClass, "w-full", active && !open && navItemActiveClass)}
      >
        <group.icon className="size-4 text-muted-foreground" />
        {t.nav[group.labelKey]}
        <ChevronDownIcon
          className={cn("ml-auto size-4 text-muted-foreground transition-transform", !open && "-rotate-90")}
        />
      </button>
      <div
        id={panelId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <ul className="ml-[1.1rem] space-y-0.5 border-l border-sidebar-border py-0.5 pl-2">
            {group.children.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  activeOptions={{ includeSearch: false }}
                  className={cn(navItemClass, "h-8")}
                  activeProps={{ className: navItemActiveClass }}
                  onClick={onNavigate}
                >
                  {t.nav[link.labelKey]}
                  <Count value={link.countKey ? counts[link.countKey] : undefined} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  )
}

/** In the icon rail every control is an icon; its name shows in a tooltip on the right. */
export function RailTip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

/** Main nav of the icon rail: a group is one icon that opens its links in a menu on the right. */
export function RailNav({ counts }: { counts: NavCounts }) {
  const t = useT()
  const nav = useVisibleNav()
  const isActive = useIsActive()
  const navigate = useNavigate()

  const withCount = (name: string, count: number | undefined) => (count !== undefined ? `${name} · ${count}` : name)

  return (
    <ul className="flex flex-col items-center gap-0.5">
      {nav.map((entry) => {
        if (!isNavGroup(entry)) {
          const name = t.nav[entry.labelKey]
          return (
            <li key={entry.to}>
              <RailTip label={withCount(name, entry.countKey ? counts[entry.countKey] : undefined)}>
                <Link
                  to={entry.to}
                  aria-label={name}
                  activeOptions={{ exact: entry.exact ?? false, includeSearch: false }}
                  className={railItemClass}
                  activeProps={{ className: navItemActiveClass }}
                >
                  <entry.icon className="size-4" />
                </Link>
              </RailTip>
            </li>
          )
        }

        const name = t.nav[entry.labelKey]
        const active = entry.children.some(isActive)
        return (
          <li key={entry.id}>
            <DropdownMenu>
              <RailTip label={name}>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label={name}
                      className={cn(railItemClass, "relative", active && navItemActiveClass)}
                    />
                  }
                >
                  <entry.icon className="size-4" />
                  <ChevronDownIcon className="absolute right-0.5 bottom-0.5 size-2.5 -rotate-90 text-muted-foreground" />
                </DropdownMenuTrigger>
              </RailTip>
              <DropdownMenuContent side="right" align="start" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{name}</DropdownMenuLabel>
                  {entry.children.map((link) => (
                    <DropdownMenuItem
                      key={link.to}
                      onClick={() => void navigate({ to: link.to })}
                      className={cn(isActive(link) && "bg-accent text-accent-foreground")}
                    >
                      <link.icon /> {t.nav[link.labelKey]}
                      <Count value={link.countKey ? counts[link.countKey] : undefined} />
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        )
      })}
    </ul>
  )
}
