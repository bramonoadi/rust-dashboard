import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { useT } from "@/lib/i18n"

import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

export interface SheetColumn<T> {
  key: string
  header: string
  icon?: LucideIcon
  /** Width / alignment classes for the header and cells of this column. */
  className?: string
  cell: (row: T) => ReactNode
}

interface DataSheetProps<T> {
  icon: LucideIcon
  title: string
  /** Text after the title, e.g. "Loading…" or "14 users". */
  status?: ReactNode
  /** Buttons on the right of the title row (Filter, Sort, export…). */
  actions?: ReactNode
  /** The rounded tool strip under the title row. */
  toolbar?: ReactNode
  columns: SheetColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string
  /** Number shown in the # column for the first row (for pagination). */
  firstRowNumber?: number
  selectedId?: string | null
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  loading?: boolean
  emptyText?: string
  /** Pad the grid with blank numbered rows, as a spreadsheet does. */
  minRows?: number
  footer?: ReactNode
  className?: string
}

const SKELETON_ROWS = 8

/**
 * The spreadsheet-style card from the design: title row, tool strip, a grid
 * with a # column and icon headers, then a footer. Reused by every list page.
 */
export function DataSheet<T>({
  icon: Icon,
  title,
  status,
  actions,
  toolbar,
  columns,
  rows,
  getRowId,
  firstRowNumber = 1,
  selectedId,
  onRowClick,
  rowActions,
  loading = false,
  emptyText,
  minRows = 0,
  footer,
  className,
}: DataSheetProps<T>) {
  const t = useT()
  const colCount = columns.length + 1 + (rowActions ? 1 : 0)
  const blankRows = loading ? 0 : Math.max(minRows - Math.max(rows.length, 1), 0)

  return (
    <section className={cn("flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card", className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <span className="flex size-6 items-center justify-center rounded-md bg-success/15 text-success">
          <Icon className="size-3.5" />
        </span>
        <h2 className="text-base font-semibold">{title}</h2>
        {status && <span className="text-sm text-primary">{status}</span>}
        {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
      </div>

      {toolbar && (
        <div className="mx-3 mb-3 flex flex-wrap items-center gap-1 rounded-lg bg-muted/60 px-2 py-1.5">{toolbar}</div>
      )}

      <div className="min-h-0 flex-1 overflow-auto border-t">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b">
              <th scope="col" className="w-12 px-3 py-2.5 text-left font-normal text-muted-foreground">
                #
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn("border-l px-3 py-2.5 text-left font-normal whitespace-nowrap", col.className)}
                >
                  <span className="inline-flex items-center gap-2">
                    {col.icon && <col.icon className="size-4 text-muted-foreground" />}
                    {col.header}
                  </span>
                </th>
              ))}
              {rowActions && <th scope="col" className="w-12 border-l"><span className="sr-only">{t.sheet.actions}</span></th>}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={`skeleton-${i}`} className="h-12 border-b">
                  <td className="px-3 text-muted-foreground tabular-nums">{firstRowNumber + i}</td>
                  {columns.map((col) => (
                    <td key={col.key} className="border-l px-3">
                      <Skeleton className="h-2 w-3/5 rounded-full" />
                    </td>
                  ))}
                  {rowActions && <td className="border-l" />}
                </tr>
              ))}

            {!loading && rows.length === 0 && (
              <tr className="h-24 border-b">
                <td colSpan={colCount} className="px-3 text-center text-muted-foreground">
                  {emptyText ?? t.sheet.emptyDefault}
                </td>
              </tr>
            )}

            {!loading &&
              rows.map((row, i) => {
                const id = getRowId(row)
                const selected = id === selectedId
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    aria-selected={selected}
                    className={cn(
                      "h-12 border-b transition-colors",
                      onRowClick && "cursor-pointer hover:bg-muted/40",
                      selected && "bg-primary/10 hover:bg-primary/10",
                    )}
                  >
                    <td className="px-3 text-muted-foreground tabular-nums">{firstRowNumber + i}</td>
                    {columns.map((col) => (
                      <td key={col.key} className={cn("border-l px-3", col.className)}>
                        {col.cell(row)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="border-l px-1 text-center" onClick={(event) => event.stopPropagation()}>
                        {rowActions(row)}
                      </td>
                    )}
                  </tr>
                )
              })}

            {Array.from({ length: blankRows }, (_, i) => (
              <tr key={`blank-${i}`} aria-hidden className="h-12 border-b">
                <td className="px-3 text-muted-foreground tabular-nums">
                  {firstRowNumber + Math.max(rows.length, 1) + i}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="border-l" />
                ))}
                {rowActions && <td className="border-l" />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {footer && <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2">{footer}</div>}
    </section>
  )
}
