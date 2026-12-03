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
import { useDeleteUser } from "@/services/users"

import type { User } from "@/types/api"

interface DeleteUserDialogProps {
  user: User | null
  onOpenChange: (open: boolean) => void
}

export function DeleteUserDialog({ user, onOpenChange }: DeleteUserDialogProps) {
  const t = useT()
  const deleteUser = useDeleteUser()

  const handleDelete = () => {
    if (!user) return
    deleteUser.mutate(user.id, {
      onSuccess: () => {
        toast.success(t.users.deleted(user.name))
        onOpenChange(false)
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <AlertDialog open={user !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.users.deleteTitle(user?.name ?? "")}</AlertDialogTitle>
          <AlertDialogDescription>{t.users.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteUser.isPending}>{t.common.cancel}</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteUser.isPending}>
            {deleteUser.isPending && <Loader2Icon className="animate-spin" />}
            {t.users.deleteConfirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
