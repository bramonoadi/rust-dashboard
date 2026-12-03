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
  PackageIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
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
import { STOCK_LEVEL_LABEL } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { meQuery } from "@/services/auth"
import { productsQuery } from "@/services/products"
import { DeleteProductDialog } from "./DeleteProductDialog"
import { ProductFormDialog } from "./ProductFormDialog"
import { PRODUCT_COLUMNS } from "./product-columns"

import type { Product, StockLevel } from "@/types/api"
import type { ProductsSearch } from "./search"

const PER_PAGE = 20

const SORT_OPTIONS: { value: NonNullable<ProductsSearch["sort"]>; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "sku", label: "SKU" },
  { value: "price", label: "Price" },
  { value: "stock", label: "Stock" },
  { value: "sold_30d", label: "Sold (30 days)" },
  { value: "created_at", label: "Date added" },
]

export function ProductsPage() {
  const search = useSearch({ from: "/_app/products" })
  const navigate = useNavigate({ from: "/products" })
  const { data: me } = useQuery(meQuery)
  const canEdit = me?.role === "admin" || me?.role === "editor"
  const canDelete = me?.role === "admin"

  const page = search.page ?? 1
  const sort = search.sort ?? "name"
  // Names A→Z, numbers and dates largest/newest first, unless chosen.
  const dir = search.dir ?? (sort === "name" || sort === "sku" ? "asc" : "desc")
  const { data, isPending, isError, error, isFetching } = useQuery(
    productsQuery({ q: search.q, stock: search.stock, page, per_page: PER_PAGE, sort, dir }),
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const formOpen = canEdit && (Boolean(search.new) || editing !== null)

  const closeForm = (open: boolean) => {
    if (open) return
    setEditing(null)
    if (search.new) setSearch({ new: undefined })
  }

  const setSearch = (patch: Partial<ProductsSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const [query, setQuery] = useSheetSearch(search.q, (q) => setSearch({ q, page: undefined }))

  const total = data?.total ?? 0
  const pageCount = Math.max(Math.ceil(total / PER_PAGE), 1)

  const exportCsv = () => {
    const rows = data?.items ?? []
    const header = ["name", "sku", "price", "stock", "sold_30d", "created_at"] as const
    const escape = (v: string) => `"${v.replaceAll('"', '""')}"`
    const csv = [header.join(","), ...rows.map((o) => header.map((k) => escape(String(o[k]))).join(","))]
    const url = URL.createObjectURL(new Blob([csv.join("\n")], { type: "text/csv" }))
    const link = Object.assign(document.createElement("a"), { href: url, download: "products.csv" })
    link.click()
    URL.revokeObjectURL(url)
  }

  const tabs = [
    {
      id: "all",
      label: "All",
      icon: LayoutGridIcon,
      count: search.stock ? undefined : total,
      onSelect: () => setSearch({ stock: undefined, page: undefined }),
    },
    ...(search.stock
      ? [
          {
            id: search.stock,
            label: STOCK_LEVEL_LABEL[search.stock],
            icon: PackageIcon,
            count: total,
            onClose: () => setSearch({ stock: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page
      title="Products"
      icon={PackageIcon}
      actions={
        canEdit && (
          <Button variant="outline" className="rounded-full" onClick={() => setSearch({ new: true })}>
            <PlusIcon /> New product
          </Button>
        )
      }
    >
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.stock ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={PackageIcon}
          title="Products"
          status={isPending ? "Loading…" : isFetching ? "Updating…" : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">Filter</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Stock</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.stock ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ stock: v === "all" ? undefined : (v as StockLevel), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">All products</DropdownMenuRadioItem>
                      {Object.entries(STOCK_LEVEL_LABEL).map(([value, label]) => (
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
                      onValueChange={(v) => setSearch({ sort: v as ProductsSearch["sort"], page: undefined })}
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
                <span className="sr-only">Search by name or SKU</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or SKU"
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
          columns={PRODUCT_COLUMNS}
          rows={data?.items ?? []}
          getRowId={(p: Product) => p.id}
          firstRowNumber={(page - 1) * PER_PAGE + 1}
          selectedId={selectedId}
          onRowClick={(p) => setSelectedId(p.id)}
          rowActions={
            canEdit
              ? (p) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`} />}
                    >
                      <EllipsisIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      <DropdownMenuItem onClick={() => setEditing(p)}>
                        <PencilIcon /> Edit
                      </DropdownMenuItem>
                      {canDelete && (
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleting(p)}>
                          <Trash2Icon /> Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              : undefined
          }
          loading={isPending}
          emptyText={
            isError
              ? `Could not load products: ${errorMessage(error)}`
              : search.q || search.stock
                ? "No products match these filters"
                : "No products yet"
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
                {formatNumber(total)} rows · {PRODUCT_COLUMNS.length} columns
              </span>
            </>
          }
        />
      </div>

      <ProductFormDialog open={formOpen} onOpenChange={closeForm} product={editing} />
      <DeleteProductDialog product={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </Page>
  )
}
