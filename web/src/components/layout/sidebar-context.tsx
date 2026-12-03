import { createContext, useCallback, useContext, useMemo, useState } from "react"

import type { ReactNode } from "react"

interface SidebarState {
  /** Desktop: sidebar shrunk to an icon rail to give the content more width. */
  collapsed: boolean
  toggleCollapsed: () => void
  /** Mobile: drawer open. */
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
}

const SidebarContext = createContext<SidebarState | null>(null)
const STORAGE_KEY = "sidebar-collapsed"

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      try {
        localStorage.setItem(STORAGE_KEY, prev ? "0" : "1")
      } catch {
        // Storage unavailable (private mode); the toggle still works for this visit.
      }
      return !prev
    })
  }, [])

  const value = useMemo(
    () => ({ collapsed, toggleCollapsed, mobileOpen, setMobileOpen }),
    [collapsed, toggleCollapsed, mobileOpen],
  )
  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
}

export function useSidebar(): SidebarState {
  const ctx = useContext(SidebarContext)
  if (!ctx) throw new Error("useSidebar must be used inside SidebarProvider")
  return ctx
}

/** Focuses the search box in the top bar (sidebar search button, ⌘K). */
export const GLOBAL_SEARCH_ID = "global-search"
export function focusGlobalSearch(): void {
  document.getElementById(GLOBAL_SEARCH_ID)?.focus()
}
