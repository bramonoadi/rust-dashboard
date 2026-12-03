import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { useDeleteProduct } from "@/services/products"

import type { Product } from "@/types/api"

interface DeleteProductDialogProps {
  product: Product | null
  onOpenChange: (open: boolean) => void
}

export function DeleteProductDialog({ product, onOpenChange }: DeleteProductDialogProps) {
  const t = useT()
  const deleteProduct = useDeleteProduct()

  const handleDelete = () => {
    if (!product) return
    deleteProduct.mutate(product.id, {
      onSuccess: () => {
        toast.success(t.products.deleted(product.name))
        onOpenChange(false)
      },
      // A product that was ever ordered is kept; the server explains why.
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <AlertDialog open={product !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.products.deleteTitle(product?.name ?? "")}</AlertDialogTitle>
          <AlertDialogDescription>{t.products.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteProduct.isPending}>{t.common.cancel}</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteProduct.isPending}>
            {deleteProduct.isPending && <Loader2Icon className="animate-spin" />}
            {t.products.deleteConfirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
