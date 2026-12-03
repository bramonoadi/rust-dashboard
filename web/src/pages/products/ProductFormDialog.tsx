import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/common/FormField"
import { CURRENCY } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { useCreateProduct, useUpdateProduct } from "@/services/products"

import type { Messages } from "@/lib/i18n/en"
import type { Product } from "@/types/api"

const MAX_STOCK = 1_000_000

function buildSchema(t: Messages["products"]["form"]) {
  return z.object({
    name: z.string().trim().min(1, t.nameRequired).max(120, t.maxChars(120)),
    sku: z
      .string()
      .trim()
      .min(1, t.skuRequired)
      .max(40, t.maxChars(40))
      .regex(/^[A-Za-z0-9_-]+$/, t.skuPattern),
    /** In whole currency units here; the API wants minor units. */
    price: z.number({ error: t.priceRequired }).min(0, t.priceNegative),
    stock: z
      .number({ error: t.stockRequired })
      .int(t.wholeNumber)
      .min(0, t.stockNegative)
      .max(MAX_STOCK, t.maxValue(formatNumber(MAX_STOCK))),
  })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

const EMPTY: FormValues = { name: "", sku: "", price: 0, stock: 0 }

interface ProductFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The product to edit; leave out to create one. */
  product?: Product | null
}

export function ProductFormDialog({ open, onOpenChange, product: productProp = null }: ProductFormDialogProps) {
  // Keep showing the last product while the dialog animates closed, so it does not flash "New".
  const [product, setProduct] = useState(productProp)
  if (open && productProp !== product) setProduct(productProp)
  const isEdit = product !== null
  const t = useT()
  const f = t.products.form
  const schema = useMemo(() => buildSchema(f), [f])
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const saving = createProduct.isPending || updateProduct.isPending

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY })

  // Load the chosen product's values each time the dialog opens.
  useEffect(() => {
    if (open) {
      reset(
        product
          ? { name: product.name, sku: product.sku, price: product.price / 100, stock: product.stock }
          : EMPTY,
      )
    }
  }, [open, product, reset])

  const onSubmit = (values: FormValues) => {
    const input = { ...values, sku: values.sku.toUpperCase(), price: Math.round(values.price * 100) }
    const options = {
      onSuccess: () => {
        toast.success(isEdit ? f.updated : f.created)
        onOpenChange(false)
      },
      onError: (error: unknown) => toast.error(errorMessage(error)),
    }
    if (product) updateProduct.mutate({ id: product.id, input }, options)
    else createProduct.mutate(input, options)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? f.editTitle : f.newTitle}</DialogTitle>
          <DialogDescription>
            {isEdit ? f.editDescription : f.newDescription}
          </DialogDescription>
        </DialogHeader>

        <form id="product-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="name" label={f.name} error={errors.name?.message}>
            <Input id="name" autoComplete="off" aria-invalid={errors.name ? true : undefined} {...register("name")} />
          </FormField>
          <FormField id="sku" label={f.sku} hint={f.skuHint} error={errors.sku?.message}>
            <Input
              id="sku"
              autoComplete="off"
              className="font-mono uppercase"
              aria-invalid={errors.sku ? true : undefined}
              {...register("sku")}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="price" label={f.price(CURRENCY)} error={errors.price?.message}>
              <Input
                id="price"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                aria-invalid={errors.price ? true : undefined}
                {...register("price", { valueAsNumber: true })}
              />
            </FormField>
            <FormField id="stock" label={f.stock} error={errors.stock?.message}>
              <Input
                id="stock"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                aria-invalid={errors.stock ? true : undefined}
                {...register("stock", { valueAsNumber: true })}
              />
            </FormField>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="product-form" disabled={saving}>
            {saving && <Loader2Icon className="animate-spin" />}
            {isEdit ? t.common.saveChanges : f.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
