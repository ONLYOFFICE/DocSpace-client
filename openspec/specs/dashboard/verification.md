# dashboard — verification

> Written 2026-11-26 on `feature/openspec-client-specs` (base `release/v4.1.0` at `f588b7668dd`). No test was run
> for this file: an E2E or unit citation means the cited test asserts the claim, not that it passed on this commit.
> Rows added after `release/v4.1.0` was merged in at `b5479f67ea9` were checked on that merge.
> The page calls no operation of its own, so Purpose names no operationIds.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
client E2E paths omit `packages/client/__tests__/`. Shorthands: `da` = `dashboard-appearance.spec.ts` (a generated
matrix over role, edition, plan, AI, Developer Tools and width; its single test body runs at line 544 for every case),
`gr` = `guest-restrictions.spec.ts`, `dta` = `dev-tools-access.spec.ts`, `id` = `integrations-dialogs.spec.ts`,
`dash/` = `packages/client/src/pages/Dashboard/`.

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **Welcome header** | | |
| Plan line for a SaaS owner or admin, naming the plan; none for others or on a server installation; Community upgrade line for its admins and owner | `da:582-602` | E2E-CONFIRMED |
| Upgrade and customize offers lead to the payments page | `dash/sub-components/Header.tsx:121-150` | CODE-ONLY |
| The Community offer opens a dialog comparing Docs Enterprise and Docs Developer, with demo, support and sales links, fitting a desktop, a laptop and a phone | `upgrade-path-dialog.spec.ts:154` | E2E-CONFIRMED |
| **Profile card** | | |
| Card for everyone; rename pencil for admin and owner only; type with its help icon except for the owner | `da:566-580` | E2E-CONFIRMED |
| Set password reached with Tab and opened with Enter | `dashboard-profile-keyboard.spec.ts:58` | E2E-CONFIRMED |
| **Creating and uploading** | | |
| Guest tiles and upload link disabled with the explanation; an ordinary user without it | `gr:94, 112, 123, 144` | E2E-CONFIRMED |
| AI Chat action only with AI on and not for a guest | `da:635-644` | E2E-CONFIRMED |
| New files go to My documents | `dash/hooks/useCreateActions.tsx:85-159` | CODE-ONLY |
| **Application cards** | | |
| Three or four cards by AI; the AI Chat card; private rooms card after Forms, Encrypted rooms without a badge, its button by right | `da:646-676` | E2E-CONFIRMED |
| Subtitle names the plan for a SaaS admin only | `da:604-616` | E2E-CONFIRMED |
| Create or Open by right; position and badge; disabled card for whoever may switch the app on, none otherwise | `dash/hooks/__tests__/useModuleItems.test.tsx:70, 80, 90, 111, 112, 116, 126`; `dash/sub-components/__tests__/ModuleCard.test.tsx:54, 66` | UNIT-CONFIRMED |
| Plugin cards placed by the sections the reader may open | `dash/__tests__/utils.test.ts:48-76` | UNIT-CONFIRMED |
| **Developer Tools card** | | |
| Shown where offered, gone when limited for the reader; integrations card along with it on SaaS | `da:618-634` | E2E-CONFIRMED |
| Guest shown the section and told why; refusal as a toast; documentation still a link; User told why Docs Connect does not open | `dta:127, 151, 197, 227` | E2E-CONFIRMED |
| **Integrations card** | | |
| Steps for a platform; manage once an instance exists; room admin refused with the reason; API reference for another platform; each tile its platform | `id:129, 152, 179, 206, 228` | E2E-CONFIRMED |
| Connect link for owner and admins on SaaS only | `da:618-634` | E2E-CONFIRMED |
| **Welcome dialog** | | |
| Opens only from the help button; no help button where no tour runs | `dash/sub-components/Header.tsx:79-83, 157-164`; `.claude/rules/dashboard-matrix.md` ("Nothing has to be dismissed on arrival") | CODE-ONLY |
| **Layout of the dashboard** | | |
| Filled rows in 3, 2 and 1 columns | `da:674-677` | E2E-CONFIRMED |
| Same width with and without a scrollbar, no flicker | `dashboard-scrollbar-loop.spec.ts:108, 133` | E2E-CONFIRMED |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| Install dialogs of AI Forms, AI Arbiter and AI rooms | The AI applications' install flows belong to change `ai-chat-agents-design` | `dash/InstallModuleDialog/`, `dash/InstallAiArbiterDialog/`, `dash/EnableAiRoomsDialog/` |
| The Dashboard tour | Owned by `onboarding-tours` | `dashboard-tour.spec.ts` |
