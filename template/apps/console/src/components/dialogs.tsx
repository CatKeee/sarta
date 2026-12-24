import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@app/ui/components/alert-dialog"
import { Button } from "@app/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@app/ui/components/dialog"
import { FieldGroup } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { createContext, use, useState, type FormEvent, type ReactNode } from "react"
import { useTranslations } from "use-intl"

/** Form dialog. Open it by rendering it conditionally ({open && <X/>}), so each time starts fresh */
export function FormDialog({
  title,
  description,
  onClose,
  onSubmit,
  pending,
  submitText,
  wide,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  onClose: () => void
  onSubmit: (event: FormEvent) => void
  pending?: boolean
  submitText?: string
  wide?: boolean
  children: ReactNode
}) {
  const t = useTranslations("common")
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent
        className={
          wide ? "max-h-[90dvh] overflow-y-auto sm:max-w-2xl" : "max-h-[90dvh] overflow-y-auto sm:max-w-md"
        }
      >
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <FieldGroup>{children}</FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              {submitText ?? t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface ConfirmOptions {
  title: string
  description?: string
  confirmText?: string
  destructive?: boolean
  action: () => Promise<unknown>
}
const Context = createContext<(options: ConfirmOptions) => void>(() => {})
/** Ask before dangerous actions: confirm({ title, action: () => remove.mutateAsync({ id }) }) */
export const useConfirm = () => use(Context)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("common")
  const [options, setOptions] = useState<ConfirmOptions>()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const run = async () => {
    setPending(true)
    try {
      await options?.action()
      setOpen(false)
    } catch {
      // The global mutationCache shows the error; keep the dialog open so it can be retried
    } finally {
      setPending(false)
    }
  }
  return (
    <Context
      value={(next) => {
        setOptions(next)
        setOpen(true)
      }}
    >
      {children}
      <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{options?.title}</AlertDialogTitle>
            {options?.description && <AlertDialogDescription>{options.description}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
            <Button
              variant={options?.destructive === false ? "default" : "destructive"}
              disabled={pending}
              onClick={() => void run()}
            >
              {pending && <Spinner />}
              {options?.confirmText ?? t("delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Context>
  )
}
