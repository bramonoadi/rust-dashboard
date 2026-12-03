import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"

import { api, toQueryString } from "@/lib/api"

import type { Page, Product, ProductInput, ProductListParams } from "@/types/api"

export const productsQuery = (params: ProductListParams) =>
  queryOptions({
    queryKey: ["products", params],
    queryFn: () => api.get<Page<Product>>(`/products${toQueryString(params)}`),
    placeholderData: keepPreviousData,
  })

function useInvalidateProducts() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["products"] })
    // Home's low stock and best sellers come from products too.
    void queryClient.invalidateQueries({ queryKey: ["commerce"] })
  }
}

export function useCreateProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({
    mutationFn: (input: ProductInput) => api.post<Product>("/products", input),
    onSuccess: invalidate,
  })
}

export function useUpdateProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProductInput }) => api.put<Product>(`/products/${id}`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({
    mutationFn: (id: string) => api.delete<null>(`/products/${id}`),
    onSuccess: invalidate,
  })
}
