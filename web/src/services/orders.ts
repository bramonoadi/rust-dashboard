import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"

import { api, toQueryString } from "@/lib/api"

import type { Order, OrderDetail, OrderListParams, OrderStatus, Page } from "@/types/api"

export const ordersQuery = (params: OrderListParams) =>
  queryOptions({
    queryKey: ["orders", "list", params],
    queryFn: () => api.get<Page<Order>>(`/orders${toQueryString(params)}`),
    placeholderData: keepPreviousData,
  })

export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ["orders", "detail", id],
    queryFn: () => api.get<OrderDetail>(`/orders/${id}`),
  })

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      api.patch<OrderDetail>(`/orders/${id}/status`, { status }),
    onSuccess: (order) => {
      queryClient.setQueryData(orderQuery(order.id).queryKey, order)
      void queryClient.invalidateQueries({ queryKey: ["orders", "list"] })
      void queryClient.invalidateQueries({ queryKey: ["commerce"] })
    },
  })
}
