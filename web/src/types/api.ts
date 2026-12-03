export interface ApiResponse<T> {
  success: boolean
  data: T | null
  message: string
}

export type Role = "admin" | "editor" | "viewer"
export type UserStatus = "active" | "invited" | "suspended"

export interface User {
  id: string
  name: string
  email: string
  role: Role
  status: UserStatus
  created_at: string
  updated_at: string
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  per_page: number
}

export interface UserListParams {
  q?: string
  role?: Role
  page?: number
  per_page?: number
  sort?: "name" | "email" | "role" | "status" | "created_at"
  dir?: "asc" | "desc"
}

export interface UserInput {
  name: string
  email: string
  password?: string
  role: Role
  status: UserStatus
}

export interface Overview {
  totals: {
    total_users: number
    active_users: number
    new_users_30d: number
    active_sessions: number
  }
  signups: { day: string; count: number }[]
  roles: { role: Role; count: number }[]
  recent_users: User[]
}
