import { Outlet } from "@tanstack/react-router"
import { useEffect } from "react"

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { useT } from "@/lib/i18n"
import { Sidebar } from "./Sidebar"
import { SidebarProvider, focusGlobalSearch, useSidebar } from "./sidebar-context"

/**
 * The app frame from the design: sidebar on the shell background, and the
 * page in a rounded, bordered panel inset from the window edge.
 */
export function AppShell() {
  return (
    <SidebarProvider>
      <ShellLayout />
    </SidebarProvider>
  )
}

function ShellLayout() {
  const t = useT()
  const { collapsed, mobileOpen, setMobileOpen } = useSidebar()

  // ⌘K / Ctrl+K focuses the search in the top bar.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        focusGlobalSearch()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div className="flex h-dvh overflow-hidden bg-sidebar">
      <Sidebar rail={collapsed} className="hidden lg:flex" />

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-r-0 p-0 lg:hidden" showCloseButton={false}>
          <SheetTitle className="sr-only">{t.shell.navigation}</SheetTitle>
          <Sidebar className="w-full" />
        </SheetContent>
      </Sheet>

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background lg:my-2 lg:mr-2 lg:rounded-xl lg:border">
        <Outlet />
      </main>
    </div>
  )
}
