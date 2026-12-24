"use client"

import { PasswordField, TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { Button } from "@app/ui/components/button"
import { Card, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { FieldGroup } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { z } from "zod"
import { useRouter } from "@/i18n/routing"
import { auth, unwrap } from "@/lib/auth"

const NameSchema = z.object({ name: z.string().trim().min(1).max(60) })
const PasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
})

export function AccountSettings({ name }: { name: string }) {
  const t = useTranslations()
  const router = useRouter()
  const basics = useForm(NameSchema, { name })
  const password = useForm(PasswordSchema, { currentPassword: "", newPassword: "" })
  const rename = useMutation({
    mutationFn: (v: { name: string }) => unwrap(auth.updateUser(v)),
    onSuccess: () => {
      toast.success(t("common.saved"))
      router.refresh()
    },
  })
  const change = useMutation({
    mutationFn: (v: z.output<typeof PasswordSchema>) =>
      unwrap(auth.changePassword({ ...v, revokeOtherSessions: true })),
    onSuccess: () => {
      password.reset({ currentPassword: "", newPassword: "" })
      toast.success(t("account.passwordChanged"))
    },
  })
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-8">
      <h1 className="text-xl font-semibold">{t("account.settings")}</h1>
      <Card>
        <CardHeader>
          <CardTitle>{t("account.basics")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={basics.submit((v) => rename.mutate(v))}>
            <FieldGroup>
              <TextField
                label={t("account.displayName")}
                value={basics.values.name}
                error={basics.errors.name}
                onChange={(v) => basics.set("name", v)}
              />
              <Button type="submit" className="self-end" disabled={rename.isPending}>
                {rename.isPending && <Spinner />}
                {t("common.save")}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("account.changePassword")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={password.submit((v) => change.mutate(v))}>
            <FieldGroup>
              <PasswordField
                label={t("account.currentPassword")}
                autoComplete="current-password"
                value={password.values.currentPassword}
                error={password.errors.currentPassword}
                onChange={(v) => password.set("currentPassword", v)}
              />
              <PasswordField
                label={t("account.newPassword")}
                autoComplete="new-password"
                value={password.values.newPassword}
                error={password.errors.newPassword}
                onChange={(v) => password.set("newPassword", v)}
              />
              <Button type="submit" className="self-end" disabled={change.isPending}>
                {change.isPending && <Spinner />}
                {t("account.changePassword")}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
