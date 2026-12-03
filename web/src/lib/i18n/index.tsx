import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { setFormatLocale } from "@/lib/format"
import { en } from "./en"
import { id } from "./id"

import type { ReactNode } from "react"
import type { Messages } from "./en"

export type Locale = "en" | "id"

export interface LocaleOption {
  value: Locale
  /** Name in its own language, as language pickers show it. */
  label: string
  /** BCP 47 tag for number and date formatting. */
  tag: string
  /** Flag image in /public/flags. */
  flag: string
}

export const LOCALES: LocaleOption[] = [
  { value: "en", label: "English", tag: "en-US", flag: "/flags/gb.svg" },
  { value: "id", label: "Bahasa Indonesia", tag: "id-ID", flag: "/flags/id.svg" },
]

const MESSAGES: Record<Locale, Messages> = { en, id }
const STORAGE_KEY = "locale"
const DEFAULT_LOCALE: Locale = "en"

function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "id"
}

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isLocale(saved) ? saved : DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

function tagOf(locale: Locale): string {
  return LOCALES.find((l) => l.value === locale)?.tag ?? "en-US"
}

interface I18nValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: Messages
}

// Without a provider (unit tests), components get English.
const I18nContext = createContext<I18nValue>({ locale: DEFAULT_LOCALE, setLocale: () => {}, t: en })

/** Holds the chosen language, saved per browser, and keeps number/date formatting in step. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const initial = initialLocale()
    setFormatLocale(tagOf(initial))
    return initial
  })

  const setLocale = useCallback((next: Locale) => {
    // Formatting must switch before the tree re-renders with the new strings.
    setFormatLocale(tagOf(next))
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not persisted when storage is blocked.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo(() => ({ locale, setLocale, t: MESSAGES[locale] }), [locale, setLocale])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

/** The current language's strings. */
export function useT(): Messages {
  return useContext(I18nContext).t
}

export function useLocale(): Pick<I18nValue, "locale" | "setLocale"> {
  const { locale, setLocale } = useContext(I18nContext)
  return { locale, setLocale }
}
