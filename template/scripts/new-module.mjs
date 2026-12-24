// pnpm new:module <module> <resource> [Chinese name]   e.g. pnpm new:module products product 产品
// Creates a working CRUD module: contract, table, API, tests, console page and messages. Then adjust the fields
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const [name, resource, chinese] = process.argv.slice(2)
if (!/^[a-z][a-z0-9]*$/.test(name ?? "") || !/^[a-z][a-z0-9]*$/.test(resource ?? "") || name === resource) {
  console.error(
    "Usage: pnpm new:module <module, plural> <resource, singular> [Chinese name]\nExample: pnpm new:module products product 产品",
  )
  process.exit(1)
}
const Type = resource[0].toUpperCase() + resource.slice(1)
const Page = name[0].toUpperCase() + name.slice(1)
const label = chinese || Page
const api = `apps/api/src/modules/${name}`
const messages = (locale) => `packages/i18n/src/messages/${locale}`

const files = {
  [`packages/contract/src/modules/${name}.ts`]: `import { z } from "zod"
import { adminApi, idInput, listOutput, listQuery, ok } from "../base.ts"

export const permissions = ["${resource}:read", "${resource}:create", "${resource}:update", "${resource}:delete"] as const

export const ${Type} = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})
export const ${Type}Input = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(""),
})

export const admin = {
  list: adminApi("${resource}:read")
    .route({ method: "GET", path: "/admin/${name}" })
    .input(listQuery)
    .output(listOutput(${Type})),
  create: adminApi("${resource}:create")
    .route({ method: "POST", path: "/admin/${name}" })
    .input(${Type}Input)
    .output(${Type}),
  update: adminApi("${resource}:update")
    .route({ method: "PUT", path: "/admin/${name}/{id}" })
    .input(${Type}Input.extend({ id: z.string() }))
    .output(${Type}),
  remove: adminApi("${resource}:delete")
    .route({ method: "DELETE", path: "/admin/${name}/{id}" })
    .input(idInput)
    .output(ok),
}
`,
  [`${api}/${name}.table.ts`]: `import { id, index, str, table, time } from "../../core/db/columns.ts"

export const ${name} = table(
  "${name}",
  {
    id: id(),
    name: str().notNull(),
    description: str().notNull().default(""),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: time()
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [index("${name}_created_idx").on(t.createdAt)],
)
`,
  [`${api}/${name}.repo.ts`]: `import { desc, eq } from "drizzle-orm"
import { contains, countRows, db, paginate } from "../../core/db/index.ts"
import { ${name} } from "./${name}.table.ts"

/** Only the repo touches the database; no business rules here */
export type ${Type}Values = Pick<typeof ${name}.$inferSelect, "name" | "description">

export function list(input: { page: number; pageSize: number; q?: string }) {
  const where = input.q ? contains(${name}.name, input.q) : undefined
  return paginate(
    input,
    (l, o) => db.select().from(${name}).where(where).orderBy(desc(${name}.createdAt), ${name}.id).limit(l).offset(o),
    db.select(countRows).from(${name}).where(where),
  )
}
export const insert = async (values: ${Type}Values) => (await db.insert(${name}).values(values).returning())[0]!
export const update = async (id: string, values: Partial<${Type}Values>) =>
  (await db.update(${name}).set(values).where(eq(${name}.id, id)).returning())[0]
export const remove = async (id: string) => (await db.delete(${name}).where(eq(${name}.id, id)).returning())[0]
`,
  [`${api}/${name}.service.ts`]: `import { found } from "../../core/errors.ts"
import * as repo from "./${name}.repo.ts"

/** Business rules live here. No HTTP: only throw appError */
export const list${Page} = repo.list
export const create${Type} = repo.insert
export const update${Type} = async (id: string, input: repo.${Type}Values) => found(await repo.update(id, input))
export const remove${Type} = async (id: string) => found(await repo.remove(id))
`,
  [`${api}/${name}.admin.ts`]: `import { os } from "../../core/rpc.ts"
import * as service from "./${name}.service.ts"

export const handlers = {
  list: os.admin.${name}.list.handler(({ input }) => service.list${Page}(input)),
  create: os.admin.${name}.create.handler(({ input, context }) => {
    context.audit({ target: input.name })
    return service.create${Type}(input)
  }),
  update: os.admin.${name}.update.handler(({ input: { id, ...values }, context }) => {
    context.audit({ target: values.name })
    return service.update${Type}(id, values)
  }),
  remove: os.admin.${name}.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await service.remove${Type}(input.id)).name })
    return { ok: true as const }
  }),
}
`,
  [`${api}/${name}.test.ts`]: `import { beforeAll, expect, test } from "vitest"
import { admin, prepare, signIn, staffWith } from "../../../test/helpers.ts"

beforeAll(prepare)

test("create, read, update, delete", async () => {
  const { api } = await signIn(admin.email)
  const row = await api.admin.${name}.create({ name: "First" })
  expect((await api.admin.${name}.update({ id: row.id, name: "Renamed" })).name).toBe("Renamed")
  expect((await api.admin.${name}.list({ q: "renamed" })).total).toBe(1)
  await api.admin.${name}.remove({ id: row.id })
  await expect(api.admin.${name}.remove({ id: row.id })).rejects.toMatchObject({ code: "NOT_FOUND" })
})

test("view-only staff can't make changes", async () => {
  const { api } = await staffWith(["${resource}:read"])
  await expect(api.admin.${name}.list({})).resolves.toBeTruthy()
  await expect(api.admin.${name}.create({ name: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" })
})
`,
  [`apps/console/src/routes/_app/${name}.tsx`]: `import type { ApiOutputs } from "@app/contract"
import { ${Type}Input } from "@app/contract/modules/${name}"
import { TextareaField, TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { BoxIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { DataTable, FilterBar, ListAction, listSearch, SearchInput } from "@/components/data-table"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"

export const Route = createFileRoute("/_app/${name}")({
  staticData: {
    nav: { title: "${name}", group: "content", order: 20, icon: BoxIcon, permission: "${resource}:read" },
  },
  validateSearch: listSearch,
  component: ${Page}Page,
})
type ${Type} = ApiOutputs["admin"]["${name}"]["list"]["items"][number]

function ${Page}Page() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const { page = 1, pageSize, q } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [editing, setEditing] = useState<${Type} | "new">()
  const query = useQuery(
    api.admin.${name}.list.queryOptions({ input: { page, pageSize, q }, placeholderData: keepPreviousData }),
  )
  const remove = useMutation(
    api.admin.${name}.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  return (
    <Page
      title={t("${name}.title")}
    >
      <FilterBar
        query={query}
        filtered={!!q}
        onReset={() => void navigate({ search: { pageSize } })}
        actions={
          can("${resource}:create") && (
            <ListAction onClick={() => setEditing("new")}>{t("${name}.create")}</ListAction>
          )
        }
        search={
          <SearchInput
            value={q}
            placeholder={t("${name}.searchPlaceholder")}
            onChange={(v) => void navigate({ search: { pageSize, q: v } })}
          />
        }
      />
      <DataTable
        query={query}
        paging={{ page, pageSize, onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }) }}
        filtered={!!q}
        columns={[
          { key: "name", header: t("common.name"), cell: (r) => <span className="font-medium">{r.name}</span> },
          { key: "description", header: t("common.description"), cell: (r) => r.description },
          { key: "updatedAt", header: t("common.updatedAt"), cell: (r) => f.dateTime(r.updatedAt) },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  { label: t("common.edit"), hidden: !can("${resource}:update"), onClick: () => setEditing(r) },
                  {
                    label: t("common.delete"),
                    hidden: !can("${resource}:delete"),
                    destructive: true,
                    onClick: () =>
                      confirm({
                        title: t("common.confirmDelete", { name: r.name }),
                        description: t("common.irreversible"),
                        action: () => remove.mutateAsync({ id: r.id }),
                      }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {editing && <Editor row={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </Page>
  )
}

function Editor({ row, onClose }: { row?: ${Type}; onClose: () => void }) {
  const t = useTranslations()
  const form = useForm(${Type}Input, { name: row?.name ?? "", description: row?.description ?? "" })
  const onSuccess = () => {
    toast.success(t("common.saved"))
    onClose()
  }
  const create = useMutation(api.admin.${name}.create.mutationOptions({ onSuccess }))
  const update = useMutation(api.admin.${name}.update.mutationOptions({ onSuccess }))
  return (
    <FormDialog
      title={t(row ? "${name}.edit" : "${name}.create")}
      submitText={t("common.save")}
      pending={create.isPending || update.isPending}
      onClose={onClose}
      onSubmit={form.submit((v) => (row ? update.mutate({ id: row.id, ...v }) : create.mutate(v)))}
    >
      <TextField
        label={t("common.name")}
        value={form.values.name}
        error={form.errors.name}
        onChange={(v) => form.set("name", v)}
      />
      <TextareaField
        label={t("common.description")}
        value={form.values.description ?? ""}
        error={form.errors.description}
        onChange={(v) => form.set("description", v)}
      />
    </FormDialog>
  )
}
`,
  [`${messages("zh-CN")}/${name}.json`]: `${JSON.stringify({ title: label, create: `新建${label}`, edit: `编辑${label}`, searchPlaceholder: "搜索名称" }, null, 2)}\n`,
  [`${messages("en")}/${name}.json`]: `${JSON.stringify({ title: Page, create: `New ${resource}`, edit: `Edit ${resource}`, searchPlaceholder: "Search by name" }, null, 2)}\n`,
}

const taken = Object.keys(files).filter((f) => existsSync(path.join(root, f)))
if (taken.length) {
  console.error(`These files already exist, so nothing was changed:\n${taken.join("\n")}`)
  process.exit(1)
}
for (const [file, content] of Object.entries(files)) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  writeFileSync(path.join(root, file), content)
}
// The roles page shows resource names
for (const [locale, text] of [
  ["zh-CN", label],
  ["en", Type],
]) {
  const file = path.join(root, messages(locale), "permissions.json")
  const json = JSON.parse(readFileSync(file, "utf8"))
  json.resources[resource] ??= text
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`)
}
const run = (command, args) => {
  if (
    spawnSync(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" }).status !==
    0
  )
    process.exit(1)
}
run("node", ["scripts/gen.mjs"])
run("pnpm", ["exec", "oxfmt", ...Object.keys(files).filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"))])
console.log(`
Created module ${name}. Next:
  1. Adjust the fields: contract → table → repo → page → messages
  2. pnpm db:generate --name add-${name}
  3. pnpm verify`)
