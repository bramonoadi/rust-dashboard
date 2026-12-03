import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { LayoutDashboardIcon, Loader2Icon } from "lucide-react"
import { useMemo } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { APP_NAME } from "@/config/app"
import { errorMessage } from "@/lib/api"
import { useT } from "@/lib/i18n"
import { useLogin } from "@/services/auth"

import type { Messages } from "@/lib/i18n/en"

function loginSchema(t: Messages) {
  return z.object({
    email: z.email(t.login.invalidEmail),
    password: z.string().min(1, t.login.passwordRequired),
  })
}

type LoginValues = z.infer<ReturnType<typeof loginSchema>>

export function LoginPage() {
  const t = useT()
  const schema = useMemo(() => loginSchema(t), [t])
  const navigate = useNavigate()
  const { redirect } = useSearch({ from: "/login" })
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } })

  const onSubmit = (values: LoginValues) => {
    login.mutate(values, {
      // Only follow in-app paths, never an absolute URL from the query string.
      onSuccess: () => void navigate({ to: redirect?.startsWith("/") ? redirect : "/" }),
    })
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-sidebar p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <LayoutDashboardIcon className="size-5" />
          </span>
          <div>
            <h1 className="text-xl font-semibold">{t.login.title(APP_NAME)}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t.login.subtitle}</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4 rounded-xl border bg-background p-6"
        >
          <div className="space-y-2">
            <Label htmlFor="email">{t.login.email}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              aria-invalid={errors.email ? true : undefined}
              {...register("email")}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t.login.password}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={errors.password ? true : undefined}
              {...register("password")}
            />
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>

          {login.isError && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errorMessage(login.error)}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={login.isPending}>
            {login.isPending && <Loader2Icon className="animate-spin" />}
            {t.login.submit}
          </Button>
        </form>
      </div>
    </div>
  )
}
