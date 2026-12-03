import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { CommerceOverview } from "@/types/api"

export const commerceOverviewQuery = queryOptions({
  queryKey: ["commerce", "overview"],
  queryFn: () => api.get<CommerceOverview>("/commerce/overview"),
})
