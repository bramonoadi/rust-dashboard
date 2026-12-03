import { useQuery } from "@tanstack/react-query"
import { Loader2Icon, MapPinIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { NameAvatar } from "@/components/common/NameAvatar"
import { Pill } from "@/components/common/Pill"
import { ORDER_STATUS_DOT } from "@/components/common/order-columns"
import { CURRENCY, ORDER_STATUS_LABEL } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { formatDate, formatMoney, formatNumber } from "@/lib/format"
import { meQuery } from "@/services/auth"
import { orderQuery, useUpdateOrderStatus } from "@/services/orders"

import type { OrderStatus } from "@/types/api"

/** Wording of the button that moves an order to each status. */
const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: "Mark pending",
  processing: "Start processing",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
}

interface OrderDetailDialogProps {
  orderId: string | null
  onOpenChange: (open: boolean) => void
}

export function OrderDetailDialog({ orderId, onOpenChange }: OrderDetailDialogProps) {
  const { data: me } = useQuery(meQuery)
  const { data: order, isPending, isError, error } = useQuery({ ...orderQuery(orderId ?? ""), enabled: orderId !== null })
  const updateStatus = useUpdateOrderStatus()
  const canEdit = me?.role === "admin" || me?.role === "editor"

  const move = (status: OrderStatus) => {
    if (!order) return
    updateStatus.mutate(
      { id: order.id, status },
      {
        onSuccess: (updated) => toast.success(`Order #${updated.number} is now ${ORDER_STATUS_LABEL[status].toLowerCase()}`),
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  return (
    <Dialog open={orderId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {order ? `Order #${order.number}` : "Order"}
            {order && <Pill dot={ORDER_STATUS_DOT[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Pill>}
          </DialogTitle>
          <DialogDescription>{order ? `Placed ${formatDate(order.created_at)}` : "Loading order…"}</DialogDescription>
        </DialogHeader>

        {isError ? (
          <p className="text-sm text-destructive">Could not load this order: {errorMessage(error)}</p>
        ) : isPending || !order ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <NameAvatar name={order.customer_name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{order.customer_name}</p>
                <p className="truncate text-xs text-muted-foreground">{order.customer_email}</p>
              </div>
              {order.customer_city && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPinIcon className="size-3.5" /> {order.customer_city}
                </span>
              )}
            </div>

            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Product</th>
                    <th className="px-3 py-2 text-right font-medium">Qty</th>
                    <th className="px-3 py-2 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {order.line_items.map((item) => (
                    <tr key={item.product_id} className="border-t">
                      <td className="px-3 py-2">
                        <span className="block">{item.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {item.sku} · {formatMoney(item.unit_price, CURRENCY)} each
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatNumber(item.quantity)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatMoney(item.subtotal, CURRENCY)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t font-medium">
                    <td className="px-3 py-2" colSpan={2}>
                      Total
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatMoney(order.total, CURRENCY)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {order && canEdit && order.next_statuses.length > 0 && (
          <DialogFooter>
            {[...order.next_statuses].reverse().map((status) => (
              <Button
                key={status}
                variant={status === "cancelled" ? "outline" : "default"}
                className={status === "cancelled" ? "text-destructive" : undefined}
                disabled={updateStatus.isPending}
                onClick={() => move(status)}
              >
                {updateStatus.isPending && updateStatus.variables?.status === status && (
                  <Loader2Icon className="animate-spin" />
                )}
                {ACTION_LABEL[status]}
              </Button>
            ))}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
