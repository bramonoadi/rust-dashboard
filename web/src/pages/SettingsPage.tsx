import { useQuery } from "@tanstack/react-query"
import { MonitorIcon, MoonIcon, SettingsIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Page } from "@/components/layout/Page"
import { NameAvatar } from "@/components/common/NameAvatar"
import { Pill } from "@/components/common/Pill"
import { formatDate } from "@/lib/format"
import { LOCALES, useLocale, useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { meQuery } from "@/services/auth"
import { useRoleDirectory } from "@/services/roles"

const THEMES = [
  { value: "dark", labelKey: "dark", icon: MoonIcon },
  { value: "light", labelKey: "light", icon: SunIcon },
  { value: "system", labelKey: "system", icon: MonitorIcon },
] as const

export function SettingsPage() {
  const { data: me } = useQuery(meQuery)
  const { theme, setTheme } = useTheme()
  const t = useT()
  const { locale, setLocale } = useLocale()
  const { labelOf } = useRoleDirectory()

  return (
    <Page title={t.settings.title} icon={SettingsIcon}>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-2xl space-y-4">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t.settings.profile}</h2>
            {me && (
              <div className="mt-4 flex items-center gap-4">
                <NameAvatar name={me.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{me.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{me.email}</p>
                </div>
                <div className="text-right">
                  <Pill>{labelOf(me.role)}</Pill>
                  <p className="mt-1 text-xs text-muted-foreground">{t.settings.since(formatDate(me.created_at))}</p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t.settings.appearance}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.settings.savedInBrowser}</p>
            <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.shell.theme}>
              {THEMES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={theme === option.value}
                  onClick={() => setTheme(option.value)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-4 text-sm transition-colors hover:bg-muted/50",
                    theme === option.value && "border-primary bg-primary/10",
                  )}
                >
                  <option.icon className="size-5" />
                  {t.shell[option.labelKey]}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t.settings.language}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.settings.savedInBrowser}</p>
            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.settings.language}>
              {LOCALES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={locale === option.value}
                  onClick={() => setLocale(option.value)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border p-4 text-sm transition-colors hover:bg-muted/50",
                    locale === option.value && "border-primary bg-primary/10",
                  )}
                >
                  <img src={option.flag} alt="" width={24} height={16} className="h-4 w-6 rounded-[3px] object-cover ring-1 ring-border" />
                  {option.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </Page>
  )
}
