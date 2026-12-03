import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { formatNumber } from "@/lib/format"
import { I18nProvider, useLocale, useT } from "./index"

function Probe() {
  const t = useT()
  const { setLocale } = useLocale()
  return (
    <>
      <p>{t.nav.orders}</p>
      <p data-testid="number">{formatNumber(1234567)}</p>
      <button type="button" onClick={() => setLocale("id")}>id</button>
    </>
  )
}

afterEach(() => localStorage.clear())

describe("I18nProvider", () => {
  it("should switch strings and number format when the language changes", () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(screen.getByText("Orders")).toBeInTheDocument()
    expect(screen.getByTestId("number")).toHaveTextContent("1,234,567")

    act(() => screen.getByRole("button", { name: "id" }).click())

    expect(screen.getByText("Pesanan")).toBeInTheDocument()
    expect(screen.getByTestId("number")).toHaveTextContent("1.234.567")
    expect(localStorage.getItem("locale")).toBe("id")
  })

  it("should fall back to English when there is no provider", () => {
    render(<Probe />)
    expect(screen.getByText("Orders")).toBeInTheDocument()
  })
})
