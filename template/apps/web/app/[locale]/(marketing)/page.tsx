import type { Locale } from "@app/i18n"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@app/ui/components/accordion"
import { Button } from "@app/ui/components/button"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import type { ReactNode } from "react"
// #if ai
import { AiVisual } from "@/components/home-visuals"
// #endif
// #if posts
import { PublishVisual } from "@/components/home-visuals"
// #endif
import { ConsolePreview, RolesVisual } from "@/components/home-visuals"
import { PaletteDemo } from "@/components/palette-demo"
// #if posts
import { PostGrid } from "@/components/post-card"
// #endif
import { Link } from "@/i18n/routing"
import { pageMetadata } from "@/lib/metadata"
// #if posts
import { publicApi } from "@/lib/server"
// #endif
import { getSite } from "@/lib/server"

export const revalidate = 60

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { name, description } = await getSite()
  const { title: _, ...meta } = await pageMetadata({
    locale: (await params).locale as Locale,
    path: "/",
    title: name,
    description,
  })
  return meta
}

/** The first two are shown, the first as the main button */
const actions = [
  // #if users
  { key: "start", href: "/register" },
  // #endif
  { key: "explore", href: "/features" },
  // #if docs-embedded
  { key: "readDocs", href: "/docs" },
  // #endif
] as const
const panels = [
  { key: "roles", visual: <RolesVisual /> },
  // #if posts
  { key: "publish", visual: <PublishVisual /> },
  // #endif
  // #if ai
  { key: "ai", visual: <AiVisual /> },
  // #endif
] as const
const more = [
  // #if users
  "workspace",
  // #endif
  "files",
  "themes",
  "deploy",
] as const
const steps = ["admin", "site", "deploy"] as const
const questions = ["code", "data", "brand", "languages"] as const

const Section = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <section className={className}>
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 sm:py-24">{children}</div>
  </section>
)

/** Home page. Every project should rewrite this for its own product */
export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  const t = await getTranslations("home")
  // #if posts
  const posts = await publicApi.posts.list({ locale }).catch(() => ({ items: [], total: 0 }))
  // #endif
  const heading = "text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
  return (
    <>
      <Section>
        <div className="flex flex-col items-start gap-6">
          {/* The Chinese title contains zero-width spaces that control where it wraps */}
          <h1 className="max-w-4xl text-4xl leading-tight font-semibold tracking-tight text-balance break-keep sm:text-6xl sm:leading-[1.1]">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-muted-foreground">{t("description")}</p>
          <div className="flex flex-wrap gap-3">
            {actions.slice(0, 2).map(({ key, href }, i) => (
              <Button
                key={key}
                size="lg"
                variant={i ? "outline" : "default"}
                nativeButton={false}
                render={<Link href={href} />}
              >
                {t(key)}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <ConsolePreview />
          <PaletteDemo />
        </div>
      </Section>

      <Section className="border-t">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className={heading}>{t("featuresTitle")}</h2>
          <Link href="/features" className="text-link underline underline-offset-4">
            {t("allFeatures")}
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {panels.map(({ key, visual }) => (
            <div
              key={key}
              className="flex flex-col justify-between gap-8 rounded-xl border bg-card p-6 md:last:odd:col-span-2 md:last:odd:grid md:last:odd:grid-cols-2 md:last:odd:items-center"
            >
              <div className="flex flex-col gap-2">
                <h3 className="text-xl font-semibold">{t(`panels.${key}.title`)}</h3>
                <p className="text-pretty text-muted-foreground">{t(`panels.${key}.body`)}</p>
              </div>
              <div aria-hidden className="rounded-lg border bg-background p-4 text-sm select-none">
                {visual}
              </div>
            </div>
          ))}
        </div>
        <dl className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
          {more.map((key) => (
            <div key={key} className="flex flex-col gap-1.5">
              <dt className="font-medium">{t(`more.${key}.title`)}</dt>
              <dd className="text-sm leading-6 text-pretty text-muted-foreground">{t(`more.${key}.body`)}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section className="border-y bg-sidebar">
        <h2 className={heading}>{t("stepsTitle")}</h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {steps.map((key, i) => (
            <li key={key} className="flex flex-col gap-2 border-t border-foreground/20 pt-5">
              <span className="text-sm text-muted-foreground tabular-nums">{i + 1}</span>
              <h3 className="text-lg font-semibold">{t(`steps.${key}.title`)}</h3>
              <p className="text-pretty text-muted-foreground">{t(`steps.${key}.body`)}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* #if posts */}
      {posts.items.length > 0 && (
        <Section className="border-b">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className={heading}>{t("latest")}</h2>
            <Link href="/blog" className="text-link underline underline-offset-4">
              {t("allPosts")}
            </Link>
          </div>
          <PostGrid posts={posts.items.slice(0, 3)} heading="h3" />
        </Section>
      )}
      {/* #endif */}

      <Section>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <h2 className={heading}>{t("questionsTitle")}</h2>
          <Accordion defaultValue={[questions[0]]}>
            {questions.map((key) => (
              <AccordionItem key={key} value={key}>
                <AccordionTrigger className="py-4 text-base">{t(`questions.${key}.q`)}</AccordionTrigger>
                <AccordionContent className="max-w-prose pb-5 text-base leading-7 text-muted-foreground">
                  {t(`questions.${key}.a`)}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
        <div className="flex flex-col items-start gap-6 rounded-xl bg-primary p-8 text-primary-foreground sm:p-12 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold text-balance sm:text-3xl">{t("closing.title")}</h2>
            <p className="text-pretty opacity-80">{t("closing.body")}</p>
          </div>
          <Button size="lg" variant="secondary" nativeButton={false} render={<Link href={actions[0].href} />}>
            {t(actions[0].key)}
          </Button>
        </div>
      </Section>
    </>
  )
}
