"use client"

import type { ApiOutputs } from "@app/contract"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import { useFormatter, useTranslations } from "next-intl"
import { useEffect, useState } from "react"

type Artifact = Pick<
  NonNullable<ApiOutputs["public"]["releases"]["latest"]>["artifacts"][number],
  "id" | "platform" | "arch" | "size" | "url"
>
const names = { macos: "macOS", windows: "Windows", linux: "Linux" } as const

export function DownloadList({ artifacts }: { artifacts: Artifact[] }) {
  const t = useTranslations()
  const f = useFormatter()
  const [platform, setPlatform] = useState<string>()
  // Browsers can't reliably tell Apple silicon from Intel, so recommend by system only and let people pick the architecture
  useEffect(
    () =>
      setPlatform(
        /Windows/.test(navigator.userAgent)
          ? "windows"
          : /Mac/.test(navigator.userAgent)
            ? "macos"
            : /Linux/.test(navigator.userAgent)
              ? "linux"
              : undefined,
      ),
    [],
  )
  return (
    <ul className="divide-y rounded-lg border">
      {artifacts
        .toSorted((a, b) => Number(b.platform === platform) - Number(a.platform === platform))
        .map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4">
            <span className="font-medium">{names[a.platform]}</span>
            <span className="text-sm text-muted-foreground">
              {a.arch} · {f.number(a.size / 1048576, { maximumFractionDigits: 1 })} MB
            </span>
            {a.platform === platform && <Badge variant="secondary">{t("downloads.recommended")}</Badge>}
            <Button
              className="ml-auto"
              variant={a.platform === platform ? "default" : "outline"}
              nativeButton={false}
              render={<a href={a.url} download />}
            >
              {t("common.download")}
            </Button>
          </li>
        ))}
    </ul>
  )
}
