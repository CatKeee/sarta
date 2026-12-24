import { TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { SettingRow, settingRows } from "@app/ui/blocks/settings-dialog"
import { Button } from "@app/ui/components/button"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { FormDialog } from "@/components/dialogs"
import { auth, unwrap } from "@/lib/auth"
import { useMe } from "@/lib/session"

export function ProfilePanel() {
  const t = useTranslations("common")
  const me = useMe()
  const [editing, setEditing] = useState(false)
  return (
    <div className={settingRows}>
      <SettingRow title={t("name")} description={me.name}>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          {t("edit")}
        </Button>
      </SettingRow>
      <SettingRow title={t("email")} description={me.email} />
      {editing && <NameDialog onClose={() => setEditing(false)} />}
    </div>
  )
}

const NameSchema = z.object({ name: z.string().trim().min(1).max(60) })
function NameDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations()
  const form = useForm(NameSchema, { name: useMe().name })
  const save = useMutation({
    mutationFn: (v: { name: string }) => unwrap(auth.updateUser(v)),
    onSuccess: () => {
      toast.success(t("common.saved"))
      onClose()
    },
  })
  return (
    <FormDialog
      title={t("profile.editName")}
      pending={save.isPending}
      onClose={onClose}
      onSubmit={form.submit((v) => save.mutate(v))}
    >
      <TextField
        label={t("common.name")}
        value={form.values.name}
        error={form.errors.name}
        onChange={(v) => form.set("name", v)}
      />
    </FormDialog>
  )
}
