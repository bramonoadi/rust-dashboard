import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"

import { ApiError, api } from "@/lib/api"

import type { User } from "@/types/api"

/** The signed-in user, or null when there is no session. */
export const meQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async (): Promise<User | null> => {
    try {
      return await api.get<User>("/auth/me")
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
    mutationFn: (input: { email: string; password: string }) => api.post<User>("/auth/login", input),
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
