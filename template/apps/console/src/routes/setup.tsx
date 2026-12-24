import { publicRoutes } from "@app/contract/modules/system"
import { Button } from "@app/ui/components/button"
import { Field, FieldGroup, FieldTitle } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { PaletteSwatches } from "@app/ui/theme/picker"
import { useTheme } from "@app/ui/theme/provider"
import { useMutation } from "@tanstack/react-query"
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { AuthCard } from "@/components/auth-card"
import { PasswordField, TextField } from "@app/ui/blocks/fields"
import { api, client } from "@/lib/api"
import { auth, unwrap } from "@/lib/auth"
import { useForm } from "@app/ui/blocks/form"

export const Route = createFileRoute("/setup")({
  validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
  beforeLoad: async () => {
    if (!(await client.public.system.setupStatus()).required) throw redirect({ to: "/" })
  },
  component: Setup,
})
const Schema = publicRoutes.setup["~orpc"].inputSchema!

function Setup() {
  const t = useTranslations()
  const { token } = Route.useSearch()
  const { dark, setAppearance, reset } = useTheme()
  const form = useForm(Schema, {
    token: token ?? "",
    name: "",
    email: "",
    password: "",
    siteName: "",
    palette: "graphite",
    mode: "system",
  })
  const { values, errors, set } = form
  const setup = useMutation(
    api.public.system.setup.mutationOptions({
      onSuccess: async () => {
        reset() // previewing changed the personal preference; follow the site default again
        await unwrap(auth.signIn.email({ email: values.email, password: values.password }))
        location.assign("/")
      },
    }),
  )
  return (
    <AuthCard title={t("setup.title")} description={t("setup.intro")}>
      <form noValidate onSubmit={form.submit((v) => setup.mutate(v))}>
        <FieldGroup>
          {!token && (
            <TextField
              label={t("setup.token")}
              hint={t("setup.tokenHint")}
              value={values.token}
              error={errors.token}
              onChange={(v) => set("token", v)}
            />
          )}
          <TextField
            label={t("setup.siteName")}
            autoFocus
            value={values.siteName}
            error={errors.siteName}
            onChange={(v) => set("siteName", v)}
          />
          <TextField
            label={t("setup.adminName")}
            autoComplete="name"
            value={values.name}
            error={errors.name}
            onChange={(v) => set("name", v)}
          />
          <TextField
            label={t("common.email")}
            type="email"
            autoComplete="username"
            value={values.email}
            error={errors.email}
            onChange={(v) => set("email", v)}
          />
          <PasswordField
            label={t("common.password")}
            autoComplete="new-password"
            value={values.password}
            error={errors.password}
            hint={t("common.validation.tooShort", { min: "8" })}
            onChange={(v) => set("password", v)}
          />
          <Field>
            <FieldTitle>{t("setup.palette")}</FieldTitle>
            <PaletteSwatches
              value={values.palette}
              dark={dark}
              label={(id) => t(`appearance.palette.${id}`)}
              onChange={(palette) => {
                set("palette", palette)
                setAppearance({ palette })
              }}
            />
          </Field>
          <Button type="submit" size="lg" disabled={setup.isPending || setup.isSuccess}>
            {setup.isPending && <Spinner />}
            {t("setup.submit")}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
