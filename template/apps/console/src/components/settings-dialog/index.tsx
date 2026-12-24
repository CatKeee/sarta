import { SettingsDialog } from "@app/ui/blocks/settings-dialog"
import { PaletteIcon, ShieldCheckIcon, SlidersHorizontalIcon, UserIcon } from "lucide-react"
import { createContext, use, useState, type ReactNode } from "react"
import { useTranslations } from "use-intl"
import { AppearancePanel } from "./appearance.tsx"
import { GeneralPanel } from "./general.tsx"
import { ProfilePanel } from "./profile.tsx"
import { SecurityPanel } from "./security.tsx"

export type SettingsSectionKey = "profile" | "security" | "general" | "appearance"

const Context = createContext<(section?: SettingsSectionKey) => void>(() => {})
/** Opens personal settings; open("security") goes straight to that section */
export const useSettingsDialog = () => use(Context)

/** Only for the signed-in person's own settings; site-wide ones belong on the Settings page */
export function SettingsDialogProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("profile")
  const [section, setSection] = useState<string>()
  return (
    <Context value={(next = "profile") => setSection(next)}>
      {children}
      <SettingsDialog
        title={t("title")}
        section={section}
        onSectionChange={setSection}
        onClose={() => setSection(undefined)}
        groups={[
          {
            label: t("groups.account"),
            items: [
              { key: "profile", label: t("sections.profile"), icon: <UserIcon />, content: <ProfilePanel /> },
              {
                key: "security",
                label: t("sections.security"),
                icon: <ShieldCheckIcon />,
                content: <SecurityPanel />,
              },
            ],
          },
          {
            label: t("groups.preferences"),
            items: [
              {
                key: "general",
                label: t("sections.general"),
                icon: <SlidersHorizontalIcon />,
                content: <GeneralPanel />,
              },
              {
                key: "appearance",
                label: t("sections.appearance"),
                icon: <PaletteIcon />,
                content: <AppearancePanel />,
              },
            ],
          },
        ]}
      />
    </Context>
  )
}
