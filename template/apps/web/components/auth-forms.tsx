"use client"

import { PasswordField, TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { Button } from "@app/ui/components/button"
import { FieldGroup, FieldSeparator } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useLocale, useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { getPathname, Link, useRouter } from "@/i18n/routing"
import { auth, unwrap } from "@/lib/auth"
import { safePath } from "@/lib/redirect"

const Heading = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="flex flex-col gap-1.5">
    <h1 className="text-xl font-semibold">{title}</h1>
    {children && <p className="text-sm text-muted-foreground">{children}</p>}
  </header>
)
const linkClass = "text-link underline underline-offset-4"
const Submit = ({ pending, children }: { pending: boolean; children: ReactNode }) => (
  <Button type="submit" size="lg" disabled={pending}>
    {pending && <Spinner />}
    {children}
  </Button>
)

function useTarget() {
  const locale = useLocale()
  const params = useSearchParams()
  const raw = params.get("redirect")
  return {
    target: safePath(raw, getPathname({ locale, href: "/app" })),
    query: raw ? `?redirect=${encodeURIComponent(raw)}` : "",
  }
}

function SocialButtons({ target }: { target: string }) {
  const t = useTranslations("account")
  const { data = [] } = useQuery({
    queryKey: ["app-providers"],
    queryFn: async () => (await (await fetch("/api/auth/app-providers")).json()) as ("github" | "google")[],
    staleTime: Infinity,
  })
  const signIn = useMutation({
    mutationFn: (provider: "github" | "google") =>
      unwrap(auth.signIn.social({ provider, callbackURL: target })),
  })
  if (!data.length) return null
  return (
    <>
      {data.map((provider) => (
        <Button
          key={provider}
          type="button"
          size="lg"
          variant="outline"
          disabled={signIn.isPending}
          onClick={() => signIn.mutate(provider)}
        >
          {t("continueWith", { provider: provider === "github" ? "GitHub" : "Google" })}
        </Button>
      ))}
      <FieldSeparator>{t("or")}</FieldSeparator>
    </>
  )
}

const SignInSchema = z.object({ email: z.email(), password: z.string().min(1) })
export function SignInForm() {
  const t = useTranslations()
  const { target, query } = useTarget()
  const form = useForm(SignInSchema, { email: "", password: "" })
  // Full page load: clears the previous account's cache
  const signIn = useMutation({
    mutationFn: (v: z.output<typeof SignInSchema>) => unwrap(auth.signIn.email(v)),
    onSuccess: () => window.location.assign(target),
  })
  return (
    <>
      <Heading title={t("account.signInTitle")}>
        {t("account.noAccount")}{" "}
        <Link href={`/register${query}`} className={linkClass}>
          {t("site.signUp")}
        </Link>
      </Heading>
      <form noValidate onSubmit={form.submit((v) => signIn.mutate(v))}>
        <FieldGroup>
          <SocialButtons target={target} />
          <TextField
            label={t("common.email")}
            type="email"
            autoComplete="username"
            value={form.values.email}
            error={form.errors.email}
            onChange={(v) => form.set("email", v)}
          />
          <PasswordField
            label={t("common.password")}
            autoComplete="current-password"
            value={form.values.password}
            error={form.errors.password}
            onChange={(v) => form.set("password", v)}
          />
          <Submit pending={signIn.isPending || signIn.isSuccess}>{t("site.signIn")}</Submit>
          <Link href="/forgot-password" className={`self-start text-sm ${linkClass}`}>
            {t("account.forgot")}
          </Link>
        </FieldGroup>
      </form>
    </>
  )
}

const SignUpSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.email(),
  password: z.string().min(8).max(128),
})
export function SignUpForm({ allowed }: { allowed: boolean }) {
  const t = useTranslations()
  const { target, query } = useTarget()
  const [sentTo, setSentTo] = useState<string>()
  const form = useForm(SignUpSchema, { name: "", email: "", password: "" })
  const signUp = useMutation({
    mutationFn: (v: z.output<typeof SignUpSchema>) =>
      unwrap(auth.signUp.email({ ...v, callbackURL: target })),
    // With email verification on there is no token yet; the address must be confirmed first
    onSuccess: (data, v) => (data.token ? window.location.assign(target) : setSentTo(v.email)),
  })
  if (sentTo)
    return <Heading title={t("account.signUpTitle")}>{t("account.checkInbox", { email: sentTo })}</Heading>
  if (!allowed)
    return (
      <Heading title={t("account.signUpTitle")}>
        {t("account.signupClosed")}{" "}
        <Link href={`/login${query}`} className={linkClass}>
          {t("site.signIn")}
        </Link>
      </Heading>
    )
  return (
    <>
      <Heading title={t("account.signUpTitle")}>
        {t("account.haveAccount")}{" "}
        <Link href={`/login${query}`} className={linkClass}>
          {t("site.signIn")}
        </Link>
      </Heading>
      <form noValidate onSubmit={form.submit((v) => signUp.mutate(v))}>
        <FieldGroup>
          <SocialButtons target={target} />
          <TextField
            label={t("account.displayName")}
            autoComplete="name"
            value={form.values.name}
            error={form.errors.name}
            onChange={(v) => form.set("name", v)}
          />
          <TextField
            label={t("common.email")}
            type="email"
            autoComplete="username"
            value={form.values.email}
            error={form.errors.email}
            onChange={(v) => form.set("email", v)}
          />
          <PasswordField
            label={t("common.password")}
            autoComplete="new-password"
            hint={t("common.validation.tooShort", { min: "8" })}
            value={form.values.password}
            error={form.errors.password}
            onChange={(v) => form.set("password", v)}
          />
          <Submit pending={signUp.isPending || signUp.isSuccess}>{t("site.signUp")}</Submit>
        </FieldGroup>
      </form>
    </>
  )
}

const EmailSchema = z.object({ email: z.email() })
export function ForgotPasswordForm() {
  const t = useTranslations()
  const locale = useLocale()
  const form = useForm(EmailSchema, { email: "" })
  const send = useMutation({
    mutationFn: (v: { email: string }) =>
      unwrap(
        auth.requestPasswordReset({
          ...v,
          redirectTo: getPathname({ locale, href: "/reset-password" }),
          fetchOptions: { headers: { "x-locale": locale } },
        }),
      ),
  })
  return (
    <>
      <Heading title={t("account.forgotTitle")}>
        {t(send.isSuccess ? "account.linkSent" : "account.forgotHint")}
      </Heading>
      {!send.isSuccess && (
        <form noValidate onSubmit={form.submit((v) => send.mutate(v))}>
          <FieldGroup>
            <TextField
              label={t("common.email")}
              type="email"
              autoComplete="username"
              value={form.values.email}
              error={form.errors.email}
              onChange={(v) => form.set("email", v)}
            />
            <Submit pending={send.isPending}>{t("account.sendLink")}</Submit>
          </FieldGroup>
        </form>
      )}
    </>
  )
}

const PasswordSchema = z.object({ newPassword: z.string().min(8).max(128) })
export function ResetPasswordForm() {
  const t = useTranslations()
  const router = useRouter()
  const params = useSearchParams()
  const token = params.get("token")
  const form = useForm(PasswordSchema, { newPassword: "" })
  const reset = useMutation({
    mutationFn: (v: { newPassword: string }) => unwrap(auth.resetPassword({ ...v, token: token ?? "" })),
    onSuccess: () => {
      toast.success(t("account.resetDone"))
      router.replace("/login")
    },
  })
  if (!token || params.get("error"))
    return (
      <Heading title={t("account.resetTitle")}>
        {t("account.linkInvalid")}{" "}
        <Link href="/forgot-password" className={linkClass}>
          {t("account.requestAgain")}
        </Link>
      </Heading>
    )
  return (
    <>
      <Heading title={t("account.resetTitle")} />
      <form noValidate onSubmit={form.submit((v) => reset.mutate(v))}>
        <FieldGroup>
          <PasswordField
            label={t("account.newPassword")}
            autoComplete="new-password"
            hint={t("common.validation.tooShort", { min: "8" })}
            value={form.values.newPassword}
            error={form.errors.newPassword}
            onChange={(v) => form.set("newPassword", v)}
          />
          <Submit pending={reset.isPending}>{t("common.save")}</Submit>
        </FieldGroup>
      </form>
    </>
  )
}
