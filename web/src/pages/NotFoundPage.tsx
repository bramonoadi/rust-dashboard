import { Link } from "@tanstack/react-router"

import { useT } from "@/lib/i18n"

export function NotFoundPage() {
  const t = useT()
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-sidebar p-6 text-center">
      <h1 className="text-xl font-semibold">{t.notFound.title}</h1>
      <p className="text-sm text-muted-foreground">{t.notFound.body}</p>
      <Link to="/" className="text-sm font-medium text-primary hover:underline">
        {t.notFound.back}
      </Link>
    </div>
  )
}
