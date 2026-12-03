import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"

import { api, toQueryString } from "@/lib/api"

import type { Page, User, UserInput, UserListParams } from "@/types/api"

export const usersQuery = (params: UserListParams) =>
  queryOptions({
    queryKey: ["users", params],
    queryFn: () => api.get<Page<User>>(`/users${toQueryString(params)}`),
    placeholderData: keepPreviousData,
  })

function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["users"] })
    void queryClient.invalidateQueries({ queryKey: ["overview"] })
  }
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: (input: UserInput) => api.post<User>("/users", input),
    onSuccess: invalidate,
  })
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UserInput }) => api.put<User>(`/users/${id}`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: (id: string) => api.delete<null>(`/users/${id}`),
    onSuccess: invalidate,
  })
}
