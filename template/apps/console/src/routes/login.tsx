import { Button } from "@app/ui/components/button"
import { Checkbox } from "@app/ui/components/checkbox"
import { Field, FieldGroup, FieldLabel } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { AuthCard } from "@/components/auth-card"
import { PasswordField, TextField } from "@app/ui/blocks/fields"
import { auth, unwrap } from "@/lib/auth"
import { useForm } from "@app/ui/blocks/form"

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  component: Login,
})
const Schema = z.object({ email: z.email(), password: z.string().min(1) })

function Login() {
  const t = useTranslations()
  const { redirect } = Route.useSearch()
  const [step, setStep] = useState<"password" | "second">("password")
  // Only redirect within the site, to prevent phishing. A full page load clears the previous person's cache
  const enter = () => {
    const target = new URL(redirect ?? "/", location.origin)
    location.assign(target.origin === location.origin ? target.pathname + target.search : "/")
  }
  const form = useForm(Schema, { email: "", password: "" })
  const signIn = useMutation({
    mutationFn: (input: z.output<typeof Schema>) => unwrap(auth.signIn.email(input)),
    onSuccess: (data) =>
      "twoFactorRedirect" in data && data.twoFactorRedirect ? setStep("second") : enter(),
  })
  if (step === "second") return <SecondFactor onDone={enter} />
  return (
    <AuthCard
      title={t("auth.consoleTitle")}
      description={t("auth.consoleHint")}
      footer={t("auth.accountHelp")}
    >
      <form noValidate onSubmit={form.submit((v) => signIn.mutate(v))}>
        <FieldGroup>
          <TextField
            label={t("common.email")}
            type="email"
            autoComplete="username"
            autoFocus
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
          <Button type="submit" size="lg" disabled={signIn.isPending || signIn.isSuccess}>
            {signIn.isPending && <Spinner />}
            {t("auth.signIn")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function SecondFactor({ onDone }: { onDone: () => void }) {
  const t = useTranslations("auth")
  const [backup, setBackup] = useState(false)
  const [code, setCode] = useState("")
  const [trustDevice, setTrustDevice] = useState(false)
  const verify = useMutation({
    mutationFn: async () => {
      const input = { code: code.trim(), trustDevice }
      if (backup) await unwrap(auth.twoFactor.verifyBackupCode(input))
      else await unwrap(auth.twoFactor.verifyTotp(input))
    },
    onSuccess: onDone,
  })
  return (
    <AuthCard title={t("twoFactorTitle")} description={backup ? undefined : t("twoFactorHint")}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          verify.mutate()
        }}
      >
        <FieldGroup>
          <TextField
            key={String(backup)}
            label={backup ? t("backupCode") : t("twoFactorTitle")}
            autoFocus
            autoComplete="one-time-code"
            inputMode={backup ? "text" : "numeric"}
            value={code}
            onChange={setCode}
          />
          <Field orientation="horizontal">
            <Checkbox id="trust" checked={trustDevice} onCheckedChange={setTrustDevice} />
            <FieldLabel htmlFor="trust">{t("trustDevice")}</FieldLabel>
          </Field>
          <Button type="submit" size="lg" disabled={!code.trim() || verify.isPending || verify.isSuccess}>
            {verify.isPending && <Spinner />}
            {t("verify")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setBackup(!backup)
              setCode("")
            }}
          >
            {backup ? t("useCode") : t("useBackup")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
