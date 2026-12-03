import { useQuery } from "@tanstack/react-query"
import { CheckIcon, Loader2Icon, SearchIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { NameAvatar } from "@/components/common/NameAvatar"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { meQuery } from "@/services/auth"
import { useChangeUserRole } from "@/services/roles"
import { usersQuery } from "@/services/users"
import { useSheetSearch } from "@/components/sheet/useSheetSearch"

import type { RoleInfo } from "@/types/api"

interface AddMembersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: RoleInfo
  roleLabel: string
  labelOf: (key: string) => string
}

/** Search people and move the chosen ones into this role. */
export function AddMembersDialog({ open, onOpenChange, role, roleLabel, labelOf }: AddMembersDialogProps) {
  const t = useT()
  const { data: me } = useQuery(meQuery)
  const [q, setQ] = useState<string | undefined>(undefined)
  const [query, setQuery] = useSheetSearch(q, setQ)
  const [picked, setPicked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const { data, isPending } = useQuery({ ...usersQuery({ q, per_page: 30, sort: "name", dir: "asc" }), enabled: open })
  const changeRole = useChangeUserRole()

  const close = (next: boolean) => {
    if (saving) return
    onOpenChange(next)
    if (!next) {
      setPicked([])
      setQuery("")
    }
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const confirm = async () => {
    setSaving(true)
    let moved = 0
    try {
      for (const id of picked) {
        await changeRole.mutateAsync({ id, role: role.key })
        moved += 1
      }
      toast.success(t.roles.members.added(moved, roleLabel))
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
      setPicked([])
      onOpenChange(false)
    }
  }

  const people = data?.items ?? []

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.roles.members.addTitle(roleLabel)}</DialogTitle>
          <DialogDescription>{t.roles.members.addDescription}</DialogDescription>
        </DialogHeader>

        <label className="flex h-9 items-center gap-2 rounded-lg border px-2.5 text-sm focus-within:border-ring/60">
          <SearchIcon className="size-4 text-muted-foreground" />
          <span className="sr-only">{t.roles.members.addSearch}</span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.roles.members.addSearch}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </label>

        <ul className="-mx-1 max-h-72 space-y-0.5 overflow-y-auto px-1" aria-label={t.users.title}>
          {isPending && <li className="py-6 text-center text-sm text-muted-foreground">{t.common.loading}</li>}
          {!isPending && people.length === 0 && (
            <li className="py-6 text-center text-sm text-muted-foreground">{t.roles.members.noPeople}</li>
          )}
          {people.map((person) => {
            const inRole = person.role === role.key
            const self = person.id === me?.id
            const checked = inRole || picked.includes(person.id)
            return (
              <li key={person.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  disabled={inRole || self}
                  onClick={() => toggle(person.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-60",
                    picked.includes(person.id) && "bg-primary/10 hover:bg-primary/10",
                  )}
                >
                  <NameAvatar name={person.name} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{person.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {inRole ? t.roles.members.already : `${person.email} · ${labelOf(person.role)}`}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-[4px] border",
                      checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
                    )}
                    aria-hidden
                  >
                    {checked && <CheckIcon className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button onClick={() => void confirm()} disabled={saving || picked.length === 0}>
            {saving && <Loader2Icon className="animate-spin" />}
            {t.roles.members.addConfirm(picked.length)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
