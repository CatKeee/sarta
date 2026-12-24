# UI

- **Colors** only use semantic variables: `background` `card` `muted` `border` `primary` `destructive` `link`. At most one primary button per screen. To change palettes, edit `packages/ui/src/theme/palettes.ts` and run `pnpm --filter @app/ui palettes`.
- **Text**: body is `text-sm`, secondary information `text-muted-foreground`. Headings stand out by size and weight, not color. Number columns get `tabular-nums`.
- **Hierarchy** comes from spacing and borders, not shadows, gradients or decoration. No cards inside cards, no icon on every heading.
- **Corners and size** follow the user's settings. Use the components' own `size` and don't hard-code them.
- **Cover every state**: skeletons while loading, empty states that say what to do, a retry on errors, disabled buttons while submitting.
- **Accessibility**: icon buttons have an `aria-label`, inputs have labels, everything works with the keyboard, and focus styles stay.
- **Phone width** (375px) must not scroll sideways; tables may scroll within their own area.
- **Wording**: buttons name the action ("Publish", not "OK"); errors give the reason and the next step. No empty marketing phrases.
