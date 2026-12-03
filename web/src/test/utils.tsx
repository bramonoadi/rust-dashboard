import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"
import { render } from "@testing-library/react"
import { vi } from "vitest"

import type { AnyRoute, AnyRouter } from "@tanstack/react-router"
import type { RenderResult } from "@testing-library/react"

/** Mocks `fetch` with one JSON answer in the API's `{ success, data, message }` shape. */
export function mockFetchJson(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }))
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
}

/**
 * Renders routes in a memory router, with a catch-all "/" route so redirects
 * after a success have somewhere to land.
 */
export async function renderWithRouter(
  makeRoutes: (root: AnyRoute) => AnyRoute[],
  initialPath: string,
): Promise<RenderResult & { router: AnyRouter }> {
  const rootRoute = createRootRoute({ component: Outlet })
  const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <p>Home page</p> })
  const router = createRouter({
    routeTree: rootRoute.addChildren([homeRoute, ...makeRoutes(rootRoute)]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  const queryClient = createTestQueryClient()
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await router.load()
  return { ...result, router }
}
