import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ApiError, api } from "@/lib/api"

import type { Me, Permission } from "@/types/api"

/** The signed-in user, or null when there is no session. */
export const meQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async (): Promise<Me | null> => {
    try {
      return await api.get<Me>("/auth/me")
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  staleTime: 5 * 60 * 1000,
})

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post<Me>("/auth/login", input),
    onSuccess: (user) => queryClient.setQueryData(meQuery.queryKey, user),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<null>("/auth/logout"),
    onSettled: () => {
      queryClient.clear()
      queryClient.setQueryData(meQuery.queryKey, null)
    },
  })
}

/** `can("orders.update")`: whether the signed-in user's role allows it. The API checks again. */
export function useCan(): (permission: Permission) => boolean {
  const { data: me } = useQuery(meQuery)
  return (permission) => me?.permissions.includes(permission) ?? false
}
