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
import { useState } from "react"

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
import { useSheetSearch } from "@/components/sheet/useSheetSearch"
import { userColumns } from "@/components/common/user-columns"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { meQuery, useCan } from "@/services/auth"
import { useRoleDirectory } from "@/services/roles"
import { usersQuery } from "@/services/users"
import { DeleteUserDialog } from "./DeleteUserDialog"
import { UserFormDialog } from "./UserFormDialog"

import type { User } from "@/types/api"
import type { UsersSearch } from "./search"

const PER_PAGE = 20

const SORT_OPTIONS: NonNullable<UsersSearch["sort"]>[] = ["created_at", "name", "email", "role", "status"]

export function UsersPage() {
  const t = useT()
  const directory = useRoleDirectory()
  const columns = userColumns(t, directory)
  const sortLabels = t.users.sort
  const search = useSearch({ from: "/_app/users" })
  const navigate = useNavigate({ from: "/users" })
  const { data: me } = useQuery(meQuery)
  const can = useCan()
  const canCreate = can("users.create")
  const canUpdate = can("users.update")
  const canDelete = can("users.delete")

  const page = search.page ?? 1
  const sort = search.sort ?? "created_at"
  const dir = search.dir ?? "desc"
  const { data, isPending, isError, error, isFetching } = useQuery(
    usersQuery({ q: search.q, role: search.role, page, per_page: PER_PAGE, sort, dir }),
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)
  const formOpen = (canCreate && Boolean(search.new)) || (canUpdate && editing !== null)

  const setSearch = (patch: Partial<UsersSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const [query, setQuery] = useSheetSearch(search.q, (q) => setSearch({ q, page: undefined }))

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
      label: t.common.all,
      icon: LayoutGridIcon,
      count: search.role ? undefined : total,
      onSelect: () => setSearch({ role: undefined, page: undefined }),
    },
    ...(search.role
      ? [
          {
            id: search.role,
            label: directory.labelOf(search.role),
            icon: UsersIcon,
            count: total,
            onClose: () => setSearch({ role: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page title={t.users.title} icon={UsersIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.role ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={UsersIcon}
          title={t.users.title}
          status={isPending ? t.common.loading : isFetching ? t.common.updating : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">{t.sheet.filter}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t.users.roleLabel}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.role ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ role: v === "all" ? undefined : String(v), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">{t.users.allRoles}</DropdownMenuRadioItem>
                      {directory.roles.map((role) => (
                        <DropdownMenuRadioItem key={role.key} value={role.key}>
                          {directory.labelOf(role.key)}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ArrowUpDownIcon /> <span className="hidden sm:inline">{t.sheet.sort}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t.sheet.sortBy}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={sort}
                      onValueChange={(v) => setSearch({ sort: v as UsersSearch["sort"], page: undefined })}
                    >
                      {SORT_OPTIONS.map((value) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          {sortLabels[value]}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuRadioGroup value={dir} onValueChange={(v) => setSearch({ dir: v as "asc" | "desc" })}>
                      <DropdownMenuRadioItem value="asc">{t.sheet.ascending}</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="desc">{t.sheet.descending}</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <span className="mx-1 h-5 w-px bg-border" aria-hidden />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.sheet.exportCsv}
                onClick={exportCsv}
                disabled={!data?.items.length}
              >
                <DownloadIcon />
              </Button>
              {canCreate && (
                <>
                  <span className="mx-1 h-5 w-px bg-border" aria-hidden />
                  <Button variant="outline" className="rounded-full" onClick={() => setSearch({ new: true })}>
                    <PlusIcon /> {t.users.newUser}
                  </Button>
                </>
              )}
            </>
          }
          toolbar={
            <>
              <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm sm:max-w-xs">
                <SearchIcon className="size-4 text-muted-foreground" />
                <span className="sr-only">{t.users.searchPlaceholder}</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.users.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                />
              </label>
              {search.q && (
                <Button variant="ghost" size="sm" onClick={() => setQuery("")}>
                  {t.common.clear}
                </Button>
              )}
            </>
          }
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(u) => u.id}
          firstRowNumber={firstRow}
          selectedId={selectedId}
          onRowClick={(u) => setSelectedId(u.id)}
          rowActions={
            canUpdate || canDelete
              ? (u) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-sm" aria-label={t.sheet.actionsFor(u.name)} />}
                    >
                      <EllipsisIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      {canUpdate && (
                        <DropdownMenuItem onClick={() => setEditing(u)}>
                          <PencilIcon /> {t.common.edit}
                        </DropdownMenuItem>
                      )}
                      {canDelete && (
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={u.id === me?.id}
                          onClick={() => setDeleting(u)}
                        >
                          <Trash2Icon /> {t.common.delete}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              : undefined
          }
          loading={isPending}
          emptyText={isError ? t.users.loadError(errorMessage(error)) : search.q ? t.users.noMatch : t.users.empty}
          minRows={12}
          footer={
            <>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.sheet.previousPage}
                  disabled={page <= 1}
                  onClick={() => setSearch({ page: page - 1 > 1 ? page - 1 : undefined })}
                >
                  <ChevronLeftIcon />
                </Button>
                <span className="px-1 text-sm tabular-nums">{t.sheet.page(page, pageCount)}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.sheet.nextPage}
                  disabled={page >= pageCount}
                  onClick={() => setSearch({ page: page + 1 })}
                >
                  <ChevronRightIcon />
                </Button>
              </div>
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {t.sheet.rowsColumns(formatNumber(total), columns.length)}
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
