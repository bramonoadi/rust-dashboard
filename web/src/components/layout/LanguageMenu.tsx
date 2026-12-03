import { CheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LOCALES, useLocale, useT } from "@/lib/i18n"

/** Flag of the current language in the top bar; opens the list of languages. */
export function LanguageMenu() {
  const t = useT()
  const { locale, setLocale } = useLocale()
  const current = LOCALES.find((l) => l.value === locale) ?? LOCALES[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={`${t.shell.language}: ${current.label}`} />}
      >
        <img src={current.flag} alt="" width={20} height={14} className="h-3.5 w-5 rounded-[3px] object-cover ring-1 ring-border" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.shell.language}</DropdownMenuLabel>
          {LOCALES.map((option) => (
            <DropdownMenuItem key={option.value} onClick={() => setLocale(option.value)} className="gap-2.5 py-1.5">
              <img src={option.flag} alt="" width={20} height={14} className="h-3.5 w-5 rounded-[3px] object-cover ring-1 ring-border" />
              <span className="flex-1">{option.label}</span>
              {option.value === locale && <CheckIcon className="text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
