import { useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { MenuIcon, PanelLeftIcon, SearchIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NameAvatar } from "@/components/common/NameAvatar"
import { overviewQuery } from "@/services/overview"
import { GLOBAL_SEARCH_ID, useSidebar } from "./sidebar-context"

import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface PageProps {
  title: string
  icon: LucideIcon
  /** Buttons on the right of the top bar (e.g. "New user"). */
  actions?: ReactNode
  children: ReactNode
}

/** A page inside the app frame: the top bar from the design, then the content. */
export function Page({ title, icon: Icon, actions, children }: PageProps) {
  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
        <SidebarButtons />
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <h1 className="truncate text-[15px] font-medium">{title}</h1>

        <div className="mx-auto hidden w-full max-w-sm md:block">
          <GlobalSearch />
        </div>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <RecentPeople />
          {actions}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">{children}</div>
    </>
  )
}

function SidebarButtons() {
  const { collapsed, toggleCollapsed, setMobileOpen } = useSidebar()
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground lg:hidden"
        aria-label="Open navigation"
        onClick={() => setMobileOpen(true)}
      >
        <MenuIcon />
      </Button>
      {collapsed && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="hidden text-muted-foreground lg:inline-flex"
          aria-label="Show sidebar"
          onClick={toggleCollapsed}
        >
          <PanelLeftIcon />
        </Button>
      )}
    </>
  )
}

function GlobalSearch() {
  const navigate = useNavigate()
  const [value, setValue] = useState("")

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        void navigate({ to: "/users", search: { q: value.trim() || undefined } })
      }}
      className="flex h-9 items-center gap-2 rounded-full border bg-sidebar px-3.5 text-sm focus-within:border-ring/60"
    >
      <SearchIcon className="size-4 text-muted-foreground" />
      <label htmlFor={GLOBAL_SEARCH_ID} className="sr-only">
        Search users
      </label>
      <input
        id={GLOBAL_SEARCH_ID}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search users"
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
      <kbd className="text-xs text-muted-foreground">⌘K</kbd>
    </form>
  )
}

/** The overlapping avatars from the design: the latest people who joined. */
function RecentPeople() {
  const { data } = useQuery(overviewQuery)
  const people = data?.recent_users.slice(0, 3) ?? []
  if (people.length === 0) return null

  return (
    <div className="mr-1 hidden -space-x-2 sm:flex">
      {people.map((person) => (
        <Tooltip key={person.id}>
          <TooltipTrigger render={<span className="rounded-full ring-2 ring-background" />}>
            <NameAvatar name={person.name} size="sm" className="rounded-full" />
          </TooltipTrigger>
          <TooltipContent>{person.name}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
