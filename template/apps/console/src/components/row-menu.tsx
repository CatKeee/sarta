import { Button } from "@app/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@app/ui/components/dropdown-menu"
import { MoreHorizontalIcon } from "lucide-react"
import { useTranslations } from "use-intl"

export interface RowAction {
  label: string
  onClick: () => void
  destructive?: boolean
  hidden?: boolean
}

/** Actions menu at the end of each table row. Hidden when there are none */
export function RowMenu({ actions }: { actions: RowAction[] }) {
  const t = useTranslations("common")
  const visible = actions.filter((a) => !a.hidden)
  if (!visible.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("openMenu")} />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-32">
        {visible.map((a) => (
          <DropdownMenuItem
            key={a.label}
            variant={a.destructive ? "destructive" : "default"}
            onClick={a.onClick}
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
