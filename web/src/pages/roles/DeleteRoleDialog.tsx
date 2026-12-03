import { Loader2Icon } from "lucide-react"
import { useState } from "react"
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
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { useDeleteRole } from "@/services/roles"

import type { RoleInfo } from "@/types/api"

interface DeleteRoleDialogProps {
  role: RoleInfo | null
  onOpenChange: (open: boolean) => void
  roles: RoleInfo[]
  labelOf: (key: string) => string
  onDeleted: () => void
}

/** Deletes a custom role; its members must move to another role first. */
export function DeleteRoleDialog({ role, onOpenChange, roles, labelOf, onDeleted }: DeleteRoleDialogProps) {
  const t = useT()
  const d = t.roles.deleteDialog
  const deleteRole = useDeleteRole()
  const [target, setTarget] = useState<string>("viewer")
  const others = roles.filter((r) => r.key !== role?.key)
  const items = others.map((r) => ({ value: r.key, label: labelOf(r.key) }))
  const needsTarget = (role?.user_count ?? 0) > 0

  const handleDelete = () => {
    if (!role) return
    deleteRole.mutate(
      { id: role.id, reassignTo: needsTarget ? target : undefined },
      {
        onSuccess: () => {
          toast.success(d.deleted(labelOf(role.key)))
          onOpenChange(false)
          onDeleted()
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  }

  return (
    <AlertDialog open={role !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{d.title(role ? labelOf(role.key) : "")}</AlertDialogTitle>
          <AlertDialogDescription>{needsTarget ? d.withMembers(role?.user_count ?? 0) : d.body}</AlertDialogDescription>
        </AlertDialogHeader>
        {needsTarget && (
          <div className="space-y-2">
            <Label htmlFor="reassign-role">{d.moveTo}</Label>
            <Select items={items} value={target} onValueChange={(v) => setTarget(String(v))}>
              <SelectTrigger id="reassign-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteRole.isPending}>{t.common.cancel}</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteRole.isPending}>
            {deleteRole.isPending && <Loader2Icon className="animate-spin" />}
            {d.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
