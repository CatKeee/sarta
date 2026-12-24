import type { Metadata } from "next"
import { Logo } from "@/components/logo"
import { Preferences } from "@/components/preferences"

export const metadata: Metadata = { robots: { index: false } }

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-sidebar">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Logo />
        <Preferences />
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-4 pb-24">
        {children}
      </main>
    </div>
  )
}
