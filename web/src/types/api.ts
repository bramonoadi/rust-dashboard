export interface ApiResponse<T> {
  success: boolean
  data: T | null
  message: string
}

/** Key of a role (built-in: admin, editor, viewer; custom roles get a slug of their name). */
export type Role = string
export type BuiltInRole = "admin" | "editor" | "viewer"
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

export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled"

/** Amounts are in minor units (cents / sen); format them with `formatMoney`. */
export interface CommerceOverview {
  totals: {
    revenue_30d: number
    revenue_prev_30d: number
    orders_30d: number
    orders_prev_30d: number
    avg_order_value_30d: number
    customers_total: number
    new_customers_30d: number
  }
  daily: { day: string; revenue: number; orders: number }[]
  statuses: { status: OrderStatus; count: number }[]
  low_stock: { id: string; name: string; sku: string; stock: number }[]
  top_products: { id: string; name: string; quantity: number; revenue: number }[]
  recent_orders: Order[]
}

/** An order as listed: customer and item count joined in. Amounts in minor units. */
export interface Order {
  id: string
  number: number
  customer_name: string
  customer_email: string
  status: OrderStatus
  items: number
  total: number
  created_at: string
}

export interface OrderLineItem {
  product_id: string
  name: string
  sku: string
  quantity: number
  unit_price: number
  subtotal: number
}

export interface OrderDetail extends Order {
  customer_city: string | null
  line_items: OrderLineItem[]
  /** Statuses this order may move to next; empty once delivered or cancelled. */
  next_statuses: OrderStatus[]
}

export interface OrderListParams {
  q?: string
  status?: OrderStatus
  page?: number
  per_page?: number
  sort?: "number" | "customer" | "status" | "total" | "created_at"
  dir?: "asc" | "desc"
}

/** `price` is in minor units (cents / sen). */
export interface Product {
  id: string
  name: string
  sku: string
  price: number
  stock: number
  /** Units sold in the last 30 days, cancelled orders excluded. */
  sold_30d: number
  created_at: string
}

export interface ProductInput {
  name: string
  sku: string
  price: number
  stock: number
}

export type StockLevel = "out" | "low" | "in"

export interface ProductListParams {
  q?: string
  stock?: StockLevel
  page?: number
  per_page?: number
  sort?: "name" | "sku" | "price" | "stock" | "sold_30d" | "created_at"
  dir?: "asc" | "desc"
}

/** A permission key, `module.action`, e.g. "orders.update". */
export type Permission = string

/** The signed-in user with what their role allows. */
export interface Me extends User {
  permissions: Permission[]
}

export type RoleColor = "blue" | "green" | "amber" | "red" | "violet" | "gray"

export interface RoleInfo {
  id: string
  key: Role
  name: string
  description: string
  color: RoleColor
  permissions: Permission[]
  /** Built-in roles cannot be deleted; admin always has every permission. */
  is_system: boolean
  user_count: number
  created_at: string
  updated_at: string
}

export interface RoleInput {
  name: string
  description: string
  color: RoleColor
  permissions: Permission[]
}

export interface PermissionGroup {
  module: string
  permissions: { key: Permission; action: string }[]
}
