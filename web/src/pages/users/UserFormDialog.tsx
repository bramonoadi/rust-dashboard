import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { useEffect } from "react"
import { Controller, useForm } from "react-hook-form"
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
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ROLE_LABEL, STATUS_LABEL } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { useCreateUser, useUpdateUser } from "@/services/users"

import type { Role, User, UserStatus } from "@/types/api"

const MIN_PASSWORD = 8

function buildSchema(isEdit: boolean) {
  return z.object({
    name: z.string().trim().min(1, "Enter a name").max(120, "Use at most 120 characters"),
    email: z.email("Enter a valid email address"),
    password: isEdit
      ? z.string().refine((v) => v === "" || v.length >= MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`)
      : z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`),
    role: z.enum(["admin", "editor", "viewer"]),
    status: z.enum(["active", "invited", "suspended"]),
  })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

const EMPTY: FormValues = { name: "", email: "", password: "", role: "viewer", status: "active" }

const ROLE_ITEMS = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value: value as Role, label }))
const STATUS_ITEMS = Object.entries(STATUS_LABEL).map(([value, label]) => ({ value: value as UserStatus, label }))

interface UserFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The user to edit; leave out to create one. */
  user?: User | null
}

export function UserFormDialog({ open, onOpenChange, user = null }: UserFormDialogProps) {
  const isEdit = user !== null
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const saving = createUser.isPending || updateUser.isPending

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(buildSchema(isEdit)), defaultValues: EMPTY })

  // Load the chosen user's values each time the dialog opens.
  useEffect(() => {
    if (open) {
      reset(user ? { name: user.name, email: user.email, password: "", role: user.role, status: user.status } : EMPTY)
    }
  }, [open, user, reset])

  const onSubmit = (values: FormValues) => {
    const input = { ...values, password: values.password || undefined }
    const options = {
      onSuccess: () => {
        toast.success(isEdit ? "User updated" : "User created")
        onOpenChange(false)
      },
      onError: (error: unknown) => toast.error(errorMessage(error)),
    }
    if (user) updateUser.mutate({ id: user.id, input }, options)
    else createUser.mutate(input, options)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit user" : "New user"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Change this person's details or access." : "They can sign in with this email and password."}
          </DialogDescription>
        </DialogHeader>

        <form id="user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Field id="name" label="Name" error={errors.name?.message}>
            <Input id="name" autoComplete="off" aria-invalid={errors.name ? true : undefined} {...register("name")} />
          </Field>
          <Field id="email" label="Email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="off"
              aria-invalid={errors.email ? true : undefined}
              {...register("email")}
            />
          </Field>
          <Field
            id="password"
            label={isEdit ? "New password" : "Password"}
            hint={isEdit ? "Leave empty to keep the current password." : undefined}
            error={errors.password?.message}
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              {...register("password")}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field id="role" label="Role">
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select items={ROLE_ITEMS} value={field.value} onValueChange={(v) => field.onChange(v as Role)}>
                    <SelectTrigger id="role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field id="status" label="Status">
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select
                    items={STATUS_ITEMS}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as UserStatus)}
                  >
                    <SelectTrigger id="status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={saving}>
            {saving && <Loader2Icon className="animate-spin" />}
            {isEdit ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface FieldProps {
  id: string
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}

function Field({ id, label, hint, error, children }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}
