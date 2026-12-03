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
import { useDeleteProduct } from "@/services/products"

import type { Product } from "@/types/api"

interface DeleteProductDialogProps {
  product: Product | null
  onOpenChange: (open: boolean) => void
}

export function DeleteProductDialog({ product, onOpenChange }: DeleteProductDialogProps) {
  const deleteProduct = useDeleteProduct()

  const handleDelete = () => {
    if (!product) return
    deleteProduct.mutate(product.id, {
      onSuccess: () => {
        toast.success(`${product.name} was deleted`)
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
          <AlertDialogTitle>Delete {product?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            It is removed from the catalogue for good. Products that appear in orders cannot be deleted; set
            their stock to 0 instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteProduct.isPending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteProduct.isPending}>
            {deleteProduct.isPending && <Loader2Icon className="animate-spin" />}
            Delete product
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
