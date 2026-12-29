# UI guide

One place for each decision, so that every screen looks and works the same.

## Where things live

| Need                                              | Use                                                        | Location                               |
| ------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------- |
| Color, font, corner radius                        | A token, such as `bg-primary` or `text-muted-foreground`   | `src/app/globals.css`                  |
| Button, input, menu, dialog, alert                | shadcn/ui component                                        | `src/components/ui`                    |
| Page inside an organization                       | `Page` (title, explanation, actions)                       | `src/components/page.tsx`              |
| Page with one task, such as login                 | `CenteredPage`                                             | `src/components/centered-page.tsx`     |
| Text field with label, help and error             | `FormField`                                                | `src/components/form-field.tsx`        |
| List whose rows open pages                        | `LinkList`, `LinkRow`                                      | `src/components/link-list.tsx`         |
| Part of a page with a heading                     | `PageSection`                                              | `src/components/page.tsx`              |
| List row, empty list, page links                  | `ListRow`, `EmptyState`, `ListPages`                       | `src/components/list.tsx`              |
| Button that opens a form or asks for confirmation | `ActionDialog` with `DialogForm` or `ConfirmForm`          | `src/components/action-dialog.tsx`     |
| Small button in a list row                        | `RowButton`                                                | `src/components/row-button.tsx`        |
| Progress of a purchase, and what to do next       | `PurchaseProgress`, `NextStep` with `src/lib/next-step.ts` | `src/components/purchase-progress.tsx` |
| Table with numbers and totals                     | `DataTable`                                                | `src/components/data-table.tsx`        |
| Facts about one record                            | `Details`                                                  | `src/components/details.tsx`           |
| State of a record                                 | `StatusBadge` with `src/lib/states.ts`                     | `src/components/status-badge.tsx`      |
| Quantity, price and VAT fields                    | `NumberField`, `PriceFields`                               | `src/components/price-fields.tsx`      |
| Files of a record                                 | `FilesSection`                                             | `src/features/files`                   |
| Comments and history of a record                  | `Comments`, `Timeline`                                     | `src/features/activity`                |
| Date                                              | `formatDate`                                               | `src/lib/dates.ts`                     |
| Checkboxes                                        | `CheckboxGroup`, `Checkbox`                                | `src/components/checkbox-group.tsx`    |
| Reason why a change failed                        | `ProblemAlert`                                             | `src/components/problem-alert.tsx`     |
| Saving a change and reloading the page's data     | `useSave` with `dataOf`                                    | `src/lib`                              |
| Role names and rules                              | `ROLES`, `describeRoles`, `roleSelection`                  | `src/lib/roles.ts`                     |
| Login, register and password pages                | Keycloak theme                                             | `keycloak-theme`                       |
| Section name, description, address                | `SECTIONS`, `organizationPath`                             | `src/lib/sections.ts`                  |
| Error text for the user                           | `describeError`                                            | `src/lib/browser-api.ts`               |

To change the look of the whole app, edit the tokens in `globals.css` and run `pnpm generate`, which also updates the Keycloak login pages. Add a component with `pnpm dlx shadcn add <name>`.

## Rules

- **Colors:** use tokens only, never `bg-teal-700` or `#123456`. Petrol (`primary`) marks the main action, and red (`destructive`) marks errors and irreversible actions. Never show meaning by color alone.
- **Text sizes:** `text-2xl` for page titles, normal size for content, `text-sm` for help and secondary text.
- **Spacing:** the parent sets it with `gap`: 2 inside a field, 3 inside a group, 6 between fields, 8 between parts of a page.
- **Actions:** one primary button per page or form; others use `outline` or `ghost`.
- **Repeats:** when a pattern appears a second time, move it into `src/components`.

- **Next step:** a page about one record says what to do next and who can do it. Forms start with what is already known, such as the quantity still to be delivered.
- **After saving:** `useSave` reloads the page. If the save opens another page, return its address from `onSaved` instead of calling the router.

## Words

- Use simple English and sentence case: "Create organization", not "Create Organization".
- A button says what happens. Its name stays the same everywhere.
- An error says what went wrong and what to do next, beside the field if it belongs to one.
- Say "organization", "short name", "log in" and "log out", not "tenant", "slug" or "sign in".

## Every screen needs

- Loading, empty and error states.
- A visible label for each field, a visible focus ring, and full keyboard use.
- A layout that works at 360 px wide.
- Confirmation before anything that cannot be undone.
- A reason when an action is blocked.

## Adding a feature

1. Write the test in `tests/`.
2. Put the page in `src/app/o/[organization]/<section>/page.tsx`. It checks access with `requireOrganization` and `requireSection`, and stays short.
3. Put forms, tables and rules in `src/features/<feature>`.
4. Read on the server with `loadForPage`; change data in the browser with `useSave` and `browserApi()`. `src/features/projects/category-dialogs.tsx` is a short example.
5. Show a button only if `can(organizationId, "project.manage")`, or another permission it needs, says so. The API still checks every change.
