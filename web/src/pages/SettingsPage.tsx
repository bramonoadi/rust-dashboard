import { useQuery } from "@tanstack/react-query"
import { MonitorIcon, MoonIcon, SettingsIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Page } from "@/components/layout/Page"
import { NameAvatar } from "@/components/common/NameAvatar"
import { Pill } from "@/components/common/Pill"
import { ROLE_LABEL } from "@/config/app"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { meQuery } from "@/services/auth"

const THEMES = [
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const

export function SettingsPage() {
  const { data: me } = useQuery(meQuery)
  const { theme, setTheme } = useTheme()

  return (
    <Page title="Settings" icon={SettingsIcon}>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-2xl space-y-4">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">Profile</h2>
            {me && (
              <div className="mt-4 flex items-center gap-4">
                <NameAvatar name={me.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{me.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{me.email}</p>
                </div>
                <div className="text-right">
                  <Pill>{ROLE_LABEL[me.role]}</Pill>
                  <p className="mt-1 text-xs text-muted-foreground">Since {formatDate(me.created_at)}</p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Saved in this browser.</p>
            <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={theme === t.value}
                  onClick={() => setTheme(t.value)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-4 text-sm transition-colors hover:bg-muted/50",
                    theme === t.value && "border-primary bg-primary/10",
                  )}
                >
                  <t.icon className="size-5" />
                  {t.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Page>
  )
}
