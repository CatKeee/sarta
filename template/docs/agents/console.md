# Console pages

Pages live in `apps/console/src/routes/_app/`; the file name is the URL. The menu entry goes in the route file's own `staticData.nav`:

```tsx
staticData: {
  nav: { title: "products", group: "content", order: 20, icon: BoxIcon, permission: "product:read" },
}
```

`title` refers to the message `<title>.title`; `group` is `content`, `people` or `system`. People without the permission don't see the entry, and get a message if they open the URL directly. Pages that don't belong in the menu, such as detail pages, leave out `nav`.

## Page layout

Every page is a `<Page>`: it fills the window and its header (title, optional tabs) stays put. A `description` hides behind the info button next to the title. What's below the header decides what scrolls.

```tsx
// List: header → filters → rows → pagination. Only the rows scroll
<Page title>
  <FilterBar
    query={query}
    search={<SearchInput />}
    filters={[
      choiceFilter(label, value, options, (status) => go({ status })),
      periodFilter(label, search, go),
    ]}
    filtered
    onReset
    actions={<ListAction onClick>New</ListAction>}
  />
  <DataTable query={query} columns={columns} paging={{ page, pageSize, onChange }} filtered />
</Page>

// Anything else. narrow is for forms and text
<Page title back="/posts">
  <PageBody narrow>…</PageBody>
  <PageFooter>…</PageFooter>
</Page>

// Tabs: each one holds either of the above
<Page title tabs={{ value, onChange, items }}>
  <PageTab value="a"><PageBody>…</PageBody></PageTab>
</Page>
```

Only the header and the footer have a dividing line; don't add one under the filters. Content starts at the left edge, forms too; only the workbench is centered and `headless`. `actions` on `<Page>` is for buttons about the whole page, such as "Publish" in an editor.

On phones the filters move into a drawer and table rows become cards, both from the same props. The first column is the card's title; a column with the key `actions` stays at the right edge.

## What already exists

| You need | Use |
|---|---|
| Page frame, tabs, back button | `Page`, `PageBody`, `PageFooter`, `PageTab`; keep the current tab in `?tab=` |
| Lists, pagination, loading and empty states | `DataTable`; for rows that aren't a table, `ListArea` |
| Something else that fills the page and scrolls | `ScrollPane` in `@app/ui/blocks/scroll-pane`; `DataTable`, `ListArea` and `PageBody` already use it |
| Search and filters | `FilterBar`, `SearchInput`, `choiceFilter` for one value out of several, `periodFilter` for dates, `ListAction` for the "New" button |
| Form dialogs, confirmation | `FormDialog`, `useConfirm()` |
| Row actions | `RowMenu` |
| Inputs | `TextField`, `SelectField` and others in `@app/ui/blocks/fields`, with labels and errors built in |
| Passwords | `PasswordField`; add `secret` for API keys and the like, so password managers leave them alone |
| Dates | `DateField`, `DatePicker`, `DateRangePicker` in `@app/ui/blocks/date-picker`; `withTime` adds hours and minutes. A range always ends at the last moment of its last day |
| Form state and validation | `useForm(zod schema from the contract, initial values)` |
| Uploads | `ImageField` for one picture, `FileField` for one file, `MarkdownField` for text with pictures, `useUploads()` with `Dropzone` and `UploadRow` for several |
| Dates, numbers, file sizes | `useFormat()` |
| Permission checks | `useCan()` |

## Where settings go

- **Affects the whole site**: declare it in the contract's `settings`. The Settings page creates a tab and form for each `group`. A new group needs a `settings.groups.<group>` message; split a group once it passes ten or so settings.
- **Affects only the signed-in person**: add it to the personal settings dialog in `components/settings-dialog/`, one file per section, with `SettingRow` for each row. `useSettingsDialog()` opens it at a given section.

## Conventions

- Requests only use `api.admin.module.method.queryOptions()` and `.mutationOptions()`, never `fetch`.
- Failed mutations show an error by themselves, and successful ones refresh every query. No need to handle each one.
- Filters and page numbers go in the URL (`validateSearch: listSearch.extend(…)`), so they survive a refresh. Changing a filter goes back to page 1.
- Give a list the two to four filters people would look for: status, category or type, and a date. A date filter needs `listSearch.extend({ ...periodSearch })` here, `...periodInput(search)` in the request, `listQuery.extend({ ...period })` in the contract and `within(column, input)` in the query.
- Few fields: a dialog. Many fields or long text: a separate page, with `useBlocker` to protect unsaved changes.
- The home page is the workbench (`routes/_app/index.tsx`). Every staff member sees it whatever their role, so it holds things to use, not data: main actions, the few pages the person opens most, their own to-dos and account settings. It must not repeat the whole menu. Never list or count another module's records there; numbers belong on the dashboard, which needs `dashboard:read`.
- A page gets onto the workbench by itself through `staticData.nav`, once it is among the six the person opens most; until there are visits, menu order decides. `lib/visits.ts` counts them in the browser. The message `<title>.purpose` is the line under its name. `nav.action` also offers its main button: `{ label: "create", permission }` opens `?create=true`, which needs `...createSearch` in `validateSearch` and `useCreateLink(open, can(permission))` in the page.
- Dashboard stats: `dashboardStats.push({ key, permission, load })` in the module's `*.admin.ts`, with the message key `dashboard.stats.<key>`. People without that permission don't get the number.
