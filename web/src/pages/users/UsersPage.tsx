import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import {
  ArrowUpDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  EllipsisIcon,
  LayoutGridIcon,
  ListFilterIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { useEffect, useState } from "react"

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
import { Page } from "@/components/layout/Page"
import { DataSheet } from "@/components/sheet/DataSheet"
import { PanelTabs } from "@/components/sheet/PanelTabs"
import { USER_COLUMNS } from "@/components/common/user-columns"
import { ROLE_LABEL } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { meQuery } from "@/services/auth"
import { usersQuery } from "@/services/users"
import { DeleteUserDialog } from "./DeleteUserDialog"
import { UserFormDialog } from "./UserFormDialog"

import type { Role, User } from "@/types/api"
import type { UsersSearch } from "./search"

const PER_PAGE = 20
const SEARCH_DELAY_MS = 300

const SORT_OPTIONS: { value: NonNullable<UsersSearch["sort"]>; label: string }[] = [
  { value: "created_at", label: "Joined" },
  { value: "name", label: "Name" },
  { value: "email", label: "Email" },
  { value: "role", label: "Role" },
  { value: "status", label: "Status" },
]

export function UsersPage() {
  const search = useSearch({ from: "/_app/users" })
  const navigate = useNavigate({ from: "/users" })
  const { data: me } = useQuery(meQuery)
  const isAdmin = me?.role === "admin"

  const page = search.page ?? 1
  const sort = search.sort ?? "created_at"
  const dir = search.dir ?? "desc"
  const { data, isPending, isError, error, isFetching } = useQuery(
    usersQuery({ q: search.q, role: search.role, page, per_page: PER_PAGE, sort, dir }),
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)
  const formOpen = isAdmin && (Boolean(search.new) || editing !== null)

  const setSearch = (patch: Partial<UsersSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  // Typing updates the URL after a short pause, so each keystroke is not a request.
  const [query, setQuery] = useState(search.q ?? "")
  // When the URL's q changes from outside (top bar search, back button), follow it.
  const [syncedQ, setSyncedQ] = useState(search.q)
  if (syncedQ !== search.q) {
    setSyncedQ(search.q)
    setQuery(search.q ?? "")
  }
  useEffect(() => {
    const next = query.trim() || undefined
    if (next === search.q) return
    const timer = window.setTimeout(() => setSearch({ q: next, page: undefined }), SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
    // setSearch is recreated each render; the effect only depends on the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const total = data?.total ?? 0
  const pageCount = Math.max(Math.ceil(total / PER_PAGE), 1)
  const firstRow = (page - 1) * PER_PAGE + 1

  const closeForm = (open: boolean) => {
    if (open) return
    setEditing(null)
    if (search.new) setSearch({ new: undefined })
  }

  const exportCsv = () => {
    const rows = data?.items ?? []
    const header = ["name", "email", "role", "status", "created_at"]
    const escape = (v: string) => `"${v.replaceAll('"', '""')}"`
    const csv = [header.join(","), ...rows.map((u) => header.map((k) => escape(String(u[k as keyof User]))).join(","))]
    const url = URL.createObjectURL(new Blob([csv.join("\n")], { type: "text/csv" }))
    const link = Object.assign(document.createElement("a"), { href: url, download: "users.csv" })
    link.click()
    URL.revokeObjectURL(url)
  }

  const tabs = [
    {
      id: "all",
      label: "All",
      icon: LayoutGridIcon,
      count: search.role ? undefined : total,
      onSelect: () => setSearch({ role: undefined, page: undefined }),
    },
    ...(search.role
      ? [
          {
            id: search.role,
            label: `${ROLE_LABEL[search.role]}s`,
            icon: UsersIcon,
            count: total,
            onClose: () => setSearch({ role: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page
      title="Users"
      icon={UsersIcon}
      actions={
        isAdmin && (
          <Button variant="outline" className="rounded-full" onClick={() => setSearch({ new: true })}>
            <PlusIcon /> New user
          </Button>
        )
      }
    >
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.role ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={UsersIcon}
          title="Users"
          status={isPending ? "Loading…" : isFetching ? "Updating…" : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">Filter</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Role</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.role ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ role: v === "all" ? undefined : (v as Role), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">All roles</DropdownMenuRadioItem>
                      {Object.entries(ROLE_LABEL).map(([value, label]) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          {label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ArrowUpDownIcon /> <span className="hidden sm:inline">Sort</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={sort}
                      onValueChange={(v) => setSearch({ sort: v as UsersSearch["sort"], page: undefined })}
                    >
                      {SORT_OPTIONS.map((o) => (
                        <DropdownMenuRadioItem key={o.value} value={o.value}>
                          {o.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuRadioGroup value={dir} onValueChange={(v) => setSearch({ dir: v as "asc" | "desc" })}>
                      <DropdownMenuRadioItem value="asc">Ascending</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="desc">Descending</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <span className="mx-1 h-5 w-px bg-border" aria-hidden />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Export this page as CSV"
                onClick={exportCsv}
                disabled={!data?.items.length}
              >
                <DownloadIcon />
              </Button>
            </>
          }
          toolbar={
            <>
              <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm sm:max-w-xs">
                <SearchIcon className="size-4 text-muted-foreground" />
                <span className="sr-only">Search by name or email</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or email"
                  className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                />
              </label>
              {search.q && (
                <Button variant="ghost" size="sm" onClick={() => setQuery("")}>
                  Clear
                </Button>
              )}
            </>
          }
          columns={USER_COLUMNS}
          rows={data?.items ?? []}
          getRowId={(u) => u.id}
          firstRowNumber={firstRow}
          selectedId={selectedId}
          onRowClick={(u) => setSelectedId(u.id)}
          rowActions={
            isAdmin
              ? (u) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`} />}
                    >
                      <EllipsisIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      <DropdownMenuItem onClick={() => setEditing(u)}>
                        <PencilIcon /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={u.id === me?.id}
                        onClick={() => setDeleting(u)}
                      >
                        <Trash2Icon /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              : undefined
          }
          loading={isPending}
          emptyText={isError ? `Could not load users: ${errorMessage(error)}` : search.q ? "No users match your search" : "No users yet"}
          minRows={12}
          footer={
            <>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => setSearch({ page: page - 1 > 1 ? page - 1 : undefined })}
                >
                  <ChevronLeftIcon />
                </Button>
                <span className="px-1 text-sm tabular-nums">
                  Page {page} of {pageCount}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Next page"
                  disabled={page >= pageCount}
                  onClick={() => setSearch({ page: page + 1 })}
                >
                  <ChevronRightIcon />
                </Button>
              </div>
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {formatNumber(total)} rows · {USER_COLUMNS.length} columns
              </span>
            </>
          }
        />
      </div>

      <UserFormDialog open={formOpen} onOpenChange={closeForm} user={editing} />
      <DeleteUserDialog user={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </Page>
  )
}
