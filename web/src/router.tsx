import { QueryClient } from "@tanstack/react-query"
import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from "@tanstack/react-router"
import { z } from "zod"

import { AppShell } from "@/components/layout/AppShell"
import { LoginPage } from "@/pages/LoginPage"
import { NotFoundPage } from "@/pages/NotFoundPage"
import { ordersSearchSchema } from "@/pages/orders/search"
import { productsSearchSchema } from "@/pages/products/search"
import { rolesSearchSchema } from "@/pages/roles/search"
import { usersSearchSchema } from "@/pages/users/search"
import { meQuery } from "@/services/auth"

interface RouterContext {
  queryClient: QueryClient
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: NotFoundPage,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me) throw redirect({ to: "/" })
  },
  component: LoginPage,
})

/** Every route under this one needs a session. */
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_app",
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (!me) throw redirect({ to: "/login", search: { redirect: location.href } })
  },
  component: AppShell,
})

const overviewRoute = createRoute({ getParentRoute: () => appRoute, path: "/", component: lazyRouteComponent(() => import("@/pages/overview/OverviewPage"), "OverviewPage") })

const ordersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/orders",
  validateSearch: ordersSearchSchema,
  component: lazyRouteComponent(() => import("@/pages/orders/OrdersPage"), "OrdersPage"),
})

const productsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/products",
  validateSearch: productsSearchSchema,
  component: lazyRouteComponent(() => import("@/pages/products/ProductsPage"), "ProductsPage"),
})

const usersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/users",
  validateSearch: usersSearchSchema,
  component: lazyRouteComponent(() => import("@/pages/users/UsersPage"), "UsersPage"),
})

const rolesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/roles",
  validateSearch: rolesSearchSchema,
  component: lazyRouteComponent(() => import("@/pages/roles/RolesPage"), "RolesPage"),
})

const settingsRoute = createRoute({ getParentRoute: () => appRoute, path: "/settings", component: lazyRouteComponent(() => import("@/pages/SettingsPage"), "SettingsPage") })

// Pages load on demand, so the chart library is only fetched on the overview.
const routeTree = rootRoute.addChildren([
  loginRoute,
  appRoute.addChildren([overviewRoute, ordersRoute, productsRoute, usersRoute, rolesRoute, settingsRoute]),
])

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: "intent" })
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
