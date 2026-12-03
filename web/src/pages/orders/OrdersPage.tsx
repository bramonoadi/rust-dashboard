import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { useMemo } from "react"
import {
  ArrowUpDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  LayoutGridIcon,
  ListFilterIcon,
  SearchIcon,
  ShoppingCartIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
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
import { orderColumns } from "@/components/common/order-columns"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { ordersQuery } from "@/services/orders"
import { OrderDetailDialog } from "./OrderDetailDialog"

import type { Order, OrderStatus } from "@/types/api"
import type { OrdersSearch } from "./search"

const PER_PAGE = 20

const SORT_OPTIONS: NonNullable<OrdersSearch["sort"]>[] = ["created_at", "number", "customer", "total", "status"]
const STATUSES: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"]

export function OrdersPage() {
  const t = useT()
  const columns = useMemo(() => orderColumns(t), [t])
  const sortLabels = t.orders.sort
  const search = useSearch({ from: "/_app/orders" })
  const navigate = useNavigate({ from: "/orders" })

  const page = search.page ?? 1
  const sort = search.sort ?? "created_at"
  const dir = search.dir ?? "desc"
  const { data, isPending, isError, error, isFetching } = useQuery(
    ordersQuery({ q: search.q, status: search.status, page, per_page: PER_PAGE, sort, dir }),
  )

  const setSearch = (patch: Partial<OrdersSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const [query, setQuery] = useSheetSearch(search.q, (q) => setSearch({ q, page: undefined }))

  const total = data?.total ?? 0
  const pageCount = Math.max(Math.ceil(total / PER_PAGE), 1)

  const exportCsv = () => {
    const rows = data?.items ?? []
    const header = ["number", "customer_name", "customer_email", "status", "items", "total", "created_at"] as const
    const escape = (v: string) => `"${v.replaceAll('"', '""')}"`
    const csv = [header.join(","), ...rows.map((o) => header.map((k) => escape(String(o[k]))).join(","))]
    const url = URL.createObjectURL(new Blob([csv.join("\n")], { type: "text/csv" }))
    const link = Object.assign(document.createElement("a"), { href: url, download: "orders.csv" })
    link.click()
    URL.revokeObjectURL(url)
  }

  const tabs = [
    {
      id: "all",
      label: t.common.all,
      icon: LayoutGridIcon,
      count: search.status ? undefined : total,
      onSelect: () => setSearch({ status: undefined, page: undefined }),
    },
    ...(search.status
      ? [
          {
            id: search.status,
            label: t.orderStatus[search.status],
            icon: ShoppingCartIcon,
            count: total,
            onClose: () => setSearch({ status: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page title={t.orders.title} icon={ShoppingCartIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.status ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={ShoppingCartIcon}
          title={t.orders.title}
          status={isPending ? t.common.loading : isFetching ? t.common.updating : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">{t.sheet.filter}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t.orders.statusLabel}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.status ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ status: v === "all" ? undefined : (v as OrderStatus), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">{t.orders.allStatuses}</DropdownMenuRadioItem>
                      {STATUSES.map((value) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          {t.orderStatus[value]}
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
                      onValueChange={(v) => setSearch({ sort: v as OrdersSearch["sort"], page: undefined })}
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
            </>
          }
          toolbar={
            <>
              <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm sm:max-w-xs">
                <SearchIcon className="size-4 text-muted-foreground" />
                <span className="sr-only">{t.orders.searchLabel}</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.orders.searchPlaceholder}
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
          getRowId={(o: Order) => o.id}
          firstRowNumber={(page - 1) * PER_PAGE + 1}
          selectedId={search.order ?? null}
          onRowClick={(o) => setSearch({ order: o.id })}
          loading={isPending}
          emptyText={
            isError
              ? t.orders.loadError(errorMessage(error))
              : search.q || search.status
                ? t.orders.noMatch
                : t.orders.empty
          }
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

      <OrderDetailDialog
        orderId={search.order ?? null}
        onOpenChange={(open) => !open && setSearch({ order: undefined })}
      />
    </Page>
  )
}
