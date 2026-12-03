import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UsersIcon } from "lucide-react"
import { describe, expect, it, vi } from "vitest"

import { DataSheet } from "./DataSheet"

import type { SheetColumn } from "./DataSheet"

interface Row {
  id: string
  name: string
}

const COLUMNS: SheetColumn<Row>[] = [{ key: "name", header: "Name", cell: (r) => r.name }]
const ROWS: Row[] = [
  { id: "a", name: "Ayu" },
  { id: "b", name: "Budi" },
]

function renderSheet(props: Partial<Parameters<typeof DataSheet<Row>>[0]> = {}) {
  return render(
    <DataSheet<Row> icon={UsersIcon} title="Users" columns={COLUMNS} rows={ROWS} getRowId={(r) => r.id} {...props} />,
  )
}

describe("DataSheet", () => {
  it("should render the title, headers and one row per item", () => {
    renderSheet()
    expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument()
    expect(screen.getByRole("row", { name: /Ayu/ })).toBeInTheDocument()
    expect(screen.getByRole("row", { name: /Budi/ })).toBeInTheDocument()
  })

  it("should number rows from firstRowNumber", () => {
    renderSheet({ firstRowNumber: 21 })
    expect(within(screen.getByRole("row", { name: /Ayu/ })).getByText("21")).toBeInTheDocument()
    expect(within(screen.getByRole("row", { name: /Budi/ })).getByText("22")).toBeInTheDocument()
  })

  it("should show the empty text when there are no rows", () => {
    renderSheet({ rows: [], emptyText: "No users yet" })
    expect(screen.getByText("No users yet")).toBeInTheDocument()
  })

  it("should not show rows or the empty text while loading", () => {
    renderSheet({ rows: [], loading: true, emptyText: "No users yet" })
    expect(screen.queryByText("No users yet")).not.toBeInTheDocument()
  })

  it("should call onRowClick with the clicked row", async () => {
    const onRowClick = vi.fn()
    renderSheet({ onRowClick })
    await userEvent.click(screen.getByText("Budi"))
    expect(onRowClick).toHaveBeenCalledWith(ROWS[1])
  })

  it("should mark the selected row", () => {
    renderSheet({ selectedId: "b" })
    expect(screen.getByRole("row", { name: /Budi/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("row", { name: /Ayu/ })).not.toHaveAttribute("aria-selected", "true")
  })

  it("should pad with blank rows up to minRows, hidden from screen readers", () => {
    renderSheet({ minRows: 5 })
    // Screen readers see 1 header row + 2 data rows; the 3 filler rows are aria-hidden.
    expect(screen.getAllByRole("row")).toHaveLength(3)
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(6)
  })
})
