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
import { useMemo, useState } from "react"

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
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { useCan } from "@/services/auth"
import { productsQuery } from "@/services/products"
import { DeleteProductDialog } from "./DeleteProductDialog"
import { ProductFormDialog } from "./ProductFormDialog"
import { productColumns } from "./product-columns"

import type { Product, StockLevel } from "@/types/api"
import type { ProductsSearch } from "./search"

const PER_PAGE = 20

const SORT_OPTIONS: NonNullable<ProductsSearch["sort"]>[] = ["name", "sku", "price", "stock", "sold_30d", "created_at"]
const STOCK_LEVELS: StockLevel[] = ["in", "low", "out"]

export function ProductsPage() {
  const t = useT()
  const columns = useMemo(() => productColumns(t), [t])
  const sortLabels = t.products.sort
  const search = useSearch({ from: "/_app/products" })
  const navigate = useNavigate({ from: "/products" })
  const can = useCan()
  const canCreate = can("products.create")
  const canEdit = can("products.update")
  const canDelete = can("products.delete")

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
  const formOpen = (canCreate && Boolean(search.new)) || (canEdit && editing !== null)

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
      label: t.common.all,
      icon: LayoutGridIcon,
      count: search.stock ? undefined : total,
      onSelect: () => setSearch({ stock: undefined, page: undefined }),
    },
    ...(search.stock
      ? [
          {
            id: search.stock,
            label: t.stockLevel[search.stock],
            icon: PackageIcon,
            count: total,
            onClose: () => setSearch({ stock: undefined, page: undefined }),
          },
        ]
      : []),
  ]

  return (
    <Page title={t.products.title} icon={PackageIcon}>
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <PanelTabs tabs={tabs} activeId={search.stock ?? "all"} />

        <DataSheet
          className="flex-1"
          icon={PackageIcon}
          title={t.products.title}
          status={isPending ? t.common.loading : isFetching ? t.common.updating : undefined}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" />}>
                  <ListFilterIcon /> <span className="hidden sm:inline">{t.sheet.filter}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{t.products.stockLabel}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={search.stock ?? "all"}
                      onValueChange={(v) =>
                        setSearch({ stock: v === "all" ? undefined : (v as StockLevel), page: undefined })
                      }
                    >
                      <DropdownMenuRadioItem value="all">{t.products.allProducts}</DropdownMenuRadioItem>
                      {STOCK_LEVELS.map((value) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          {t.stockLevel[value]}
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
                      onValueChange={(v) => setSearch({ sort: v as ProductsSearch["sort"], page: undefined })}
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
                    <PlusIcon /> {t.products.newProduct}
                  </Button>
                </>
              )}
            </>
          }
          toolbar={
            <>
              <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm sm:max-w-xs">
                <SearchIcon className="size-4 text-muted-foreground" />
                <span className="sr-only">{t.products.searchPlaceholder}</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.products.searchPlaceholder}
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
          getRowId={(p: Product) => p.id}
          firstRowNumber={(page - 1) * PER_PAGE + 1}
          selectedId={selectedId}
          onRowClick={(p) => setSelectedId(p.id)}
          rowActions={
            canEdit || canDelete
              ? (p) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon-sm" aria-label={t.sheet.actionsFor(p.name)} />}
                    >
                      <EllipsisIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      {canEdit && (
                        <DropdownMenuItem onClick={() => setEditing(p)}>
                          <PencilIcon /> {t.common.edit}
                        </DropdownMenuItem>
                      )}
                      {canDelete && (
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleting(p)}>
                          <Trash2Icon /> {t.common.delete}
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
              ? t.products.loadError(errorMessage(error))
              : search.q || search.stock
                ? t.products.noMatch
                : t.products.empty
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

      <ProductFormDialog open={formOpen} onOpenChange={closeForm} product={editing} />
      <DeleteProductDialog product={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </Page>
  )
}
