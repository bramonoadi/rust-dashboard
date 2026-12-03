import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { Overview } from "@/types/api"

export const overviewQuery = queryOptions({
  queryKey: ["overview"],
  queryFn: () => api.get<Overview>("/overview"),
})
