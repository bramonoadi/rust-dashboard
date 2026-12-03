import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, toQueryString } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { en } from "@/lib/i18n/en"
import { useCan } from "./auth"

import type { BuiltInRole, PermissionGroup, Role, RoleColor, RoleInfo, RoleInput, User } from "@/types/api"

export const rolesQuery = queryOptions({
  queryKey: ["roles"],
  queryFn: () => api.get<RoleInfo[]>("/roles"),
  staleTime: 60_000,
})

export const permissionsQuery = queryOptions({
  queryKey: ["permissions"],
  queryFn: () => api.get<PermissionGroup[]>("/permissions"),
  staleTime: Number.POSITIVE_INFINITY,
})

function useInvalidateRoles() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["roles"] })
    void queryClient.invalidateQueries({ queryKey: ["users"] })
    void queryClient.invalidateQueries({ queryKey: ["overview"] })
    // Permissions of the signed-in user may have changed.
    void queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
  }
}

export function useCreateRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({ mutationFn: (input: RoleInput) => api.post<RoleInfo>("/roles", input), onSuccess: invalidate })
}

export function useUpdateRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RoleInput }) => api.put<RoleInfo>(`/roles/${id}`, input),
    onSuccess: invalidate,
  })
}

export function useDeleteRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, reassignTo }: { id: string; reassignTo?: Role }) =>
      api.delete<null>(`/roles/${id}${toQueryString({ reassign_to: reassignTo })}`),
    onSuccess: invalidate,
  })
}

export function useChangeUserRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => api.patch<User>(`/users/${id}/role`, { role }),
    onSuccess: invalidate,
  })
}

const BUILT_IN: BuiltInRole[] = ["admin", "editor", "viewer"]

/** Theme classes for each role colour (dot and soft badge). */
export const ROLE_COLOR_CLASS: Record<RoleColor, { dot: string; soft: string }> = {
  blue: { dot: "bg-primary", soft: "bg-primary/15 text-primary" },
  green: { dot: "bg-success", soft: "bg-success/15 text-success" },
  amber: { dot: "bg-warning", soft: "bg-warning/15 text-warning" },
  red: { dot: "bg-destructive", soft: "bg-destructive/15 text-destructive" },
  violet: { dot: "bg-chart-3", soft: "bg-chart-3/15 text-chart-3" },
  gray: { dot: "bg-muted-foreground", soft: "bg-muted text-muted-foreground" },
}

export interface RoleDirectory {
  roles: RoleInfo[]
  /** Display name: built-in roles in the current language, custom roles as named. */
  labelOf: (key: Role) => string
  colorOf: (key: Role) => RoleColor
  /** Description: a built-in role's untouched default is shown in the current language. */
  descriptionOf: (role: RoleInfo) => string
}

/** All roles with lookups by key, for tables, filters and selects. Empty without `roles.view`. */
export function useRoleDirectory(): RoleDirectory {
  const t = useT()
  const can = useCan()
  const { data } = useQuery({ ...rolesQuery, enabled: can("roles.view") })
  const roles = data ?? []
  const byKey = new Map(roles.map((r) => [r.key, r]))
  const isBuiltIn = (key: Role): key is BuiltInRole => (BUILT_IN as string[]).includes(key)

  return {
    roles,
    labelOf: (key) => (isBuiltIn(key) && (byKey.get(key)?.is_system ?? true) ? t.role[key] : (byKey.get(key)?.name ?? key)),
    colorOf: (key) => byKey.get(key)?.color ?? "gray",
    descriptionOf: (role) =>
      isBuiltIn(role.key) && role.description === en.roleDescription[role.key]
        ? t.roleDescription[role.key]
        : role.description,
  }
}
