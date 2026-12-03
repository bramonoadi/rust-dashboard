import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import { Loader2Icon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormField } from "@/components/common/FormField"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { meQuery } from "@/services/auth"
import { useRoleDirectory } from "@/services/roles"
import { useCreateUser, useUpdateUser } from "@/services/users"

import type { Messages } from "@/lib/i18n/en"
import type { Role, User, UserStatus } from "@/types/api"

const MIN_PASSWORD = 8

function buildSchema(isEdit: boolean, t: Messages["users"]["form"]) {
  return z.object({
    name: z.string().trim().min(1, t.nameRequired).max(120, t.maxChars(120)),
    email: z.email(t.invalidEmail),
    password: isEdit
      ? z.string().refine((v) => v === "" || v.length >= MIN_PASSWORD, t.minChars(MIN_PASSWORD))
      : z.string().min(MIN_PASSWORD, t.minChars(MIN_PASSWORD)),
    role: z.string().min(1),
    status: z.enum(["active", "invited", "suspended"]),
  })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

const EMPTY: FormValues = { name: "", email: "", password: "", role: "viewer", status: "active" }

const STATUSES: UserStatus[] = ["active", "invited", "suspended"]

interface UserFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The user to edit; leave out to create one. */
  user?: User | null
}

export function UserFormDialog({ open, onOpenChange, user: userProp = null }: UserFormDialogProps) {
  // Keep showing the last user while the dialog animates closed, so it does not flash "New".
  const [user, setUser] = useState(userProp)
  if (open && userProp !== user) setUser(userProp)
  const isEdit = user !== null
  const t = useT()
  const f = t.users.form
  const schema = useMemo(() => buildSchema(isEdit, f), [isEdit, f])
  const directory = useRoleDirectory()
  const { data: me } = useQuery(meQuery)
  const isSelf = user !== null && user.id === me?.id
  const ROLE_ITEMS = directory.roles.map((r) => ({ value: r.key, label: directory.labelOf(r.key) }))
  const STATUS_ITEMS = STATUSES.map((value) => ({ value, label: t.userStatus[value] }))
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const saving = createUser.isPending || updateUser.isPending

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY })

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
        toast.success(isEdit ? f.updated : f.created)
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
          <DialogTitle>{isEdit ? f.editTitle : f.newTitle}</DialogTitle>
          <DialogDescription>
            {isEdit ? f.editDescription : f.newDescription}
          </DialogDescription>
        </DialogHeader>

        <form id="user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="name" label={f.name} error={errors.name?.message}>
            <Input id="name" autoComplete="off" aria-invalid={errors.name ? true : undefined} {...register("name")} />
          </FormField>
          <FormField id="email" label={f.email} error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="off"
              aria-invalid={errors.email ? true : undefined}
              {...register("email")}
            />
          </FormField>
          <FormField
            id="password"
            label={isEdit ? f.newPassword : f.password}
            hint={isEdit ? f.keepPassword : undefined}
            error={errors.password?.message}
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              {...register("password")}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="role" label={f.role} hint={isSelf ? f.ownRole : undefined}>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select
                    items={ROLE_ITEMS}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v as Role)}
                    disabled={isSelf}
                  >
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
            </FormField>
            <FormField id="status" label={f.status}>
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
            </FormField>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" form="user-form" disabled={saving}>
            {saving && <Loader2Icon className="animate-spin" />}
            {isEdit ? t.common.saveChanges : f.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
