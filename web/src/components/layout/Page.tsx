import { useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { MenuIcon, SearchIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NameAvatar } from "@/components/common/NameAvatar"
import { useT } from "@/lib/i18n"
import { overviewQuery } from "@/services/overview"
import { LanguageMenu } from "./LanguageMenu"
import { NotificationsMenu } from "./NotificationsMenu"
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
          <LanguageMenu />
          <NotificationsMenu />
          <RecentPeople />
          {actions}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">{children}</div>
    </>
  )
}

function SidebarButtons() {
  const t = useT()
  const { setMobileOpen } = useSidebar()
  return (
    <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground lg:hidden"
        aria-label={t.shell.openNavigation}
        onClick={() => setMobileOpen(true)}
      >
        <MenuIcon />
    </Button>
  )
}

function GlobalSearch() {
  const t = useT()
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
        {t.shell.searchUsers}
      </label>
      <input
        id={GLOBAL_SEARCH_ID}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t.shell.searchUsers}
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
    <>
      {/* Separates the avatars from the notifications bell. */}
      <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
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
    </>
  )
}
