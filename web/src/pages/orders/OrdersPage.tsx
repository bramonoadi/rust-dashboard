import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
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
import { ORDER_COLUMNS } from "@/components/common/order-columns"
import { ORDER_STATUS_LABEL } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { ordersQuery } from "@/services/orders"
import { OrderDetailDialog } from "./OrderDetailDialog"

import type { Order, OrderStatus } from "@/types/api"
import type { OrdersSearch } from "./search"

const PER_PAGE = 20

const SORT_OPTIONS: { value: NonNullable<OrdersSearch["sort"]>; label: string }[] = [
  { value: "created_at", label: "Date" },
  { value: "number", label: "Order number" },
  { value: "customer", label: "Customer" },
  { value: "total", label: "Total" },
  { value: "status", label: "Status" },
]

export function OrdersPage() {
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
      label: "All",
      icon: LayoutGridIcon,
      count: search.status ? undefined : total,
      onSelect: () => setSearch({ status: undefined, page: undefined }),
    },
    ...(search.status
      ? [
          {
            id: search.status,
            label: ORDER_STATUS_LABEL[search.status],
            icon: ShoppingCartIcon,
            count: total,
            onClose: () => setSearch({ status: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page title="Orders" icon={ShoppingCartIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.status ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={ShoppingCartIcon}
          title="Orders"
          status={isPending ? "Loading…" : isFetching ? "Updating…" : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">Filter</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Status</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.status ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ status: v === "all" ? undefined : (v as OrderStatus), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">All statuses</DropdownMenuRadioItem>
                      {Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => (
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
                      onValueChange={(v) => setSearch({ sort: v as OrdersSearch["sort"], page: undefined })}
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
                <span className="sr-only">Search by order number or customer</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by #number or customer"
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
          columns={ORDER_COLUMNS}
          rows={data?.items ?? []}
          getRowId={(o: Order) => o.id}
          firstRowNumber={(page - 1) * PER_PAGE + 1}
          selectedId={search.order ?? null}
          onRowClick={(o) => setSearch({ order: o.id })}
          loading={isPending}
          emptyText={
            isError
              ? `Could not load orders: ${errorMessage(error)}`
              : search.q || search.status
                ? "No orders match these filters"
                : "No orders yet"
          }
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
                {formatNumber(total)} rows · {ORDER_COLUMNS.length} columns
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
