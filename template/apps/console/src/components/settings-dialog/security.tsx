import { PasswordField, TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { SettingRow, settingRows } from "@app/ui/blocks/settings-dialog"
import { Button } from "@app/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@app/ui/components/dialog"
import { useMutation } from "@tanstack/react-query"
import { QRCodeSVG } from "qrcode.react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { FormDialog } from "@/components/dialogs"
import { auth, unwrap } from "@/lib/auth"
import { useMe } from "@/lib/session"

export function SecurityPanel() {
  const t = useTranslations()
  const me = useMe()
  const [open, setOpen] = useState<"password" | "enable" | "disable">()
  const close = () => setOpen(undefined)
  return (
    <div className={settingRows}>
      <SettingRow title={t("common.password")} description={t("profile.passwordHint")}>
        <Button variant="outline" size="sm" onClick={() => setOpen("password")}>
          {t("common.edit")}
        </Button>
      </SettingRow>
      <SettingRow title={t("profile.twoFactor")} description={t("profile.twoFactorHint")}>
        <Button
          variant={me.twoFactorEnabled ? "destructive" : "outline"}
          size="sm"
          onClick={() => setOpen(me.twoFactorEnabled ? "disable" : "enable")}
        >
          {t(me.twoFactorEnabled ? "profile.disable" : "profile.enable")}
        </Button>
      </SettingRow>
      {open === "password" && <PasswordDialog onClose={close} />}
      {open === "enable" && <EnableTwoFactor onClose={close} />}
      {open === "disable" && <DisableTwoFactor onClose={close} />}
    </div>
  )
}

const PasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
  repeat: z.string(),
})
function PasswordDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations()
  const form = useForm(PasswordSchema, { currentPassword: "", newPassword: "", repeat: "" })
  const { values, errors, set } = form
  const change = useMutation({
    mutationFn: (v: { currentPassword: string; newPassword: string }) =>
      unwrap(auth.changePassword({ ...v, revokeOtherSessions: true })),
    onSuccess: () => {
      toast.success(t("profile.passwordChanged"))
      onClose()
    },
  })
  return (
    <FormDialog
      title={t("profile.changePassword")}
      submitText={t("profile.changePassword")}
      pending={change.isPending}
      onClose={onClose}
      onSubmit={form.submit(({ repeat, ...v }) =>
        repeat === v.newPassword
          ? change.mutate(v)
          : form.setErrors({ repeat: t("common.validation.mismatch") }),
      )}
    >
      <PasswordField
        label={t("profile.currentPassword")}
        autoComplete="current-password"
        value={values.currentPassword}
        error={errors.currentPassword}
        onChange={(v) => set("currentPassword", v)}
      />
      <PasswordField
        label={t("profile.newPassword")}
        autoComplete="new-password"
        value={values.newPassword}
        error={errors.newPassword}
        onChange={(v) => set("newPassword", v)}
      />
      <PasswordField
        label={t("profile.repeatPassword")}
        autoComplete="new-password"
        value={values.repeat}
        error={errors.repeat}
        onChange={(v) => set("repeat", v)}
      />
    </FormDialog>
  )
}

function DisableTwoFactor({ onClose }: { onClose: () => void }) {
  const t = useTranslations("profile")
  const [password, setPassword] = useState("")
  const disable = useMutation({
    mutationFn: () => unwrap(auth.twoFactor.disable({ password })),
    onSuccess: () => {
      toast.success(t("disabledDone"))
      onClose()
    },
  })
  return (
    <FormDialog
      title={t("disableTwoFactor")}
      submitText={t("disable")}
      pending={disable.isPending}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        disable.mutate()
      }}
    >
      <PasswordField
        label={t("currentPassword")}
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
    </FormDialog>
  )
}

/** Three steps: confirm password → scan and enter the code → save backup codes */
function EnableTwoFactor({ onClose }: { onClose: () => void }) {
  const t = useTranslations("profile")
  const tc = useTranslations("common")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [setup, setSetup] = useState<{ totpURI: string; backupCodes: string[] }>()
  const start = useMutation({
    mutationFn: () => unwrap(auth.twoFactor.enable({ password })),
    onSuccess: (result) => {
      if ("totpURI" in result) setSetup(result)
    },
  })
  const verify = useMutation({
    mutationFn: () => unwrap(auth.twoFactor.verifyTotp({ code: code.trim() })),
    onSuccess: () => toast.success(t("enabledDone")),
  })

  if (setup && verify.isSuccess)
    return (
      // Backup codes are shown only once, so only the button closes this; a stray click must not lose them
      <Dialog open>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("backupCodes")}</DialogTitle>
            <DialogDescription>{t("backupHint")}</DialogDescription>
          </DialogHeader>
          <pre className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3 text-sm">
            {setup.backupCodes.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </pre>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  .writeText(setup.backupCodes.join("\n"))
                  .then(() => toast.success(tc("copied")))
              }
            >
              {tc("copy")}
            </Button>
            <Button onClick={onClose}>{t("backupSaved")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )

  const step = setup ? verify : start
  return (
    <FormDialog
      title={t("enableTwoFactor")}
      description={setup ? t("scan") : undefined}
      submitText={setup ? t("enable") : t("next")}
      pending={step.isPending}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        step.mutate()
      }}
    >
      {setup ? (
        <>
          <div className="w-fit self-center rounded-md bg-white p-3">
            <QRCodeSVG value={setup.totpURI} size={168} />
          </div>
          <TextField
            key="code"
            label={t("code")}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            value={code}
            onChange={setCode}
          />
        </>
      ) : (
        <PasswordField
          key="password"
          label={t("currentPassword")}
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
      )}
    </FormDialog>
  )
}
