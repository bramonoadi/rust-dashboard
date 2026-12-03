import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, Loader2Icon } from "lucide-react"
import { useEffect, useMemo } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormField } from "@/components/common/FormField"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { ROLE_COLOR_CLASS, useCreateRole, useUpdateRole } from "@/services/roles"

import type { Messages } from "@/lib/i18n/en"
import type { RoleColor, RoleInfo } from "@/types/api"

const COLORS: RoleColor[] = ["blue", "green", "amber", "red", "violet", "gray"]
const NO_TEMPLATE = "__none"

function buildSchema(t: Messages["roles"]["form"]) {
  return z.object({
    name: z.string().trim().min(1, t.nameRequired).max(60, t.maxChars(60)),
    description: z.string().trim().max(200, t.maxChars(200)),
    color: z.enum(COLORS),
    template: z.string(),
  })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

/** What the dialog opens with: edit a role, or create one (optionally from a template role). */
export type RoleFormState =
  | { mode: "edit"; role: RoleInfo }
  | { mode: "create"; name?: string; color?: RoleColor; template?: string }

interface RoleFormDialogProps {
  state: RoleFormState | null
  onOpenChange: (open: boolean) => void
  roles: RoleInfo[]
  labelOf: (key: string) => string
  onCreated: (role: RoleInfo) => void
}

export function RoleFormDialog({ state, onOpenChange, roles, labelOf, onCreated }: RoleFormDialogProps) {
  const t = useT()
  const f = t.roles.form
  const schema = useMemo(() => buildSchema(f), [f])
  const create = useCreateRole()
  const update = useUpdateRole()
  const saving = create.isPending || update.isPending
  const isEdit = state?.mode === "edit"

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "", color: "violet", template: NO_TEMPLATE },
  })

  useEffect(() => {
    if (!state) return
    if (state.mode === "edit") {
      const r = state.role
      reset({ name: r.name, description: r.description, color: r.color, template: NO_TEMPLATE })
    } else {
      reset({
        name: state.name ?? "",
        description: "",
        color: state.color ?? "violet",
        template: state.template ?? NO_TEMPLATE,
      })
    }
  }, [state, reset])

  const onSubmit = (values: FormValues) => {
    const options = { onError: (error: unknown) => toast.error(errorMessage(error)) }
    if (state?.mode === "edit") {
      const r = state.role
      update.mutate(
        { id: r.id, input: { name: values.name, description: values.description, color: values.color, permissions: r.permissions } },
        {
          ...options,
          onSuccess: () => {
            toast.success(f.updated)
            onOpenChange(false)
          },
        },
      )
      return
    }
    const template = roles.find((r) => r.key === values.template)
    create.mutate(
      {
        name: values.name,
        description: values.description,
        color: values.color,
        permissions: template?.permissions ?? [],
      },
      {
        ...options,
        onSuccess: (role) => {
          toast.success(f.created)
          onOpenChange(false)
          onCreated(role)
        },
      },
    )
  }

  const templateItems = [
    { value: NO_TEMPLATE, label: f.startFromNone },
    ...roles.map((r) => ({ value: r.key, label: labelOf(r.key) })),
  ]

  return (
    <Dialog open={state !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? f.editTitle : f.newTitle}</DialogTitle>
          <DialogDescription>{isEdit ? f.editDescription : f.newDescription}</DialogDescription>
        </DialogHeader>

        <form id="role-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="role-name" label={f.name} error={errors.name?.message}>
            <Input
              id="role-name"
              autoComplete="off"
              placeholder={f.namePlaceholder}
              aria-invalid={errors.name ? true : undefined}
              {...register("name")}
            />
          </FormField>
          <FormField id="role-description" label={f.description} error={errors.description?.message}>
            <Input
              id="role-description"
              autoComplete="off"
              placeholder={f.descriptionPlaceholder}
              aria-invalid={errors.description ? true : undefined}
              {...register("description")}
            />
          </FormField>
          <FormField id="role-color" label={f.color}>
            <Controller
              control={control}
              name="color"
              render={({ field }) => (
                <div id="role-color" className="flex gap-2" role="radiogroup" aria-label={f.color}>
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={field.value === color}
                      aria-label={t.roles.colors[color]}
                      title={t.roles.colors[color]}
                      onClick={() => field.onChange(color)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition",
                        ROLE_COLOR_CLASS[color].dot,
                        field.value === color && "ring-2 ring-ring",
                      )}
                    >
                      {field.value === color && <CheckIcon className="size-4 text-background" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              )}
            />
          </FormField>
          {!isEdit && (
            <FormField id="role-template" label={f.startFrom} hint={f.startFromHint}>
              <Controller
                control={control}
                name="template"
                render={({ field }) => (
                  <Select items={templateItems} value={field.value} onValueChange={(v) => field.onChange(String(v))}>
                    <SelectTrigger id="role-template" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {templateItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="role-form" disabled={saving}>
            {saving && <Loader2Icon className="animate-spin" />}
            {isEdit ? t.common.saveChanges : f.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
