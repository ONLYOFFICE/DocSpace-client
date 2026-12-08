# onboarding-tours — verification

> Written 2026-11-26 on `feature/openspec-client-specs` (base `release/v4.1.0` at `f588b7668dd`). No test was run
> for this file: an E2E or unit citation means the cited test asserts the claim, not that it passed on this commit.
> The tours call no operation of their own, so Purpose names no operationIds.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
client E2E paths omit `packages/client/__tests__/`. Shorthands: `dt` = `dashboard-tour.spec.ts`, `ft` =
`files-tour.spec.ts`, `rt` = `rooms-tour.spec.ts`, `fmt` = `forms-tour.spec.ts`, `tour/` =
`packages/client/src/components/Tour/`, `steps(Dashboard)` =
`packages/client/src/components/DashboardTour/__tests__/tourSteps.test.ts`, `steps(Files)` =
`packages/client/src/components/FilesTour/__tests__/tourSteps.test.ts`, `steps(Rooms)` =
`packages/client/src/components/RoomsTour/__tests__/tourSteps.test.ts`, `steps(Forms)` =
`packages/client/src/components/FormsTour/__tests__/tourSteps.test.ts`.

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **Starting a tour** | | |
| Never offered on its own; the help button opens the dialog; the tour it starts is the dashboard's; closing leaves the page | `dt:290, 310, 321, 333` | E2E-CONFIRMED |
| The request is spent when the tour starts and cleared when it ends | `packages/client/src/store/__tests__/DashboardTourStore.test.ts:15, 26` | UNIT-CONFIRMED |
| A section tour requested from its card starts once the section is ready; a request on a phone is dropped | `packages/client/src/pages/Dashboard/index.tsx:503-507`; `tour/usePendingTour.ts:58-90` | CODE-ONLY |
| Section tours armed by their request start once the section loads | `packages/client/__tests__/helpers/tour.ts:60-91` (used by `ft`, `rt`, `fmt`) | E2E-CONFIRMED |
| **Audiences of a tour** | | |
| Mapping of user types to audiences | `tour/__tests__/audience.test.ts:41-70` | UNIT-CONFIRMED |
| Admin, user and guest walkthroughs of each tour | `dt:172, 186, 204`; `ft:144, 156, 298, 329`; `rt:131, 143, 164`; `fmt:223, 261, 278` | E2E-CONFIRMED |
| Nothing that creates for users and guests; no create button at the close; guest without Trash | `steps(Files):313, 325, 334, 354, 380`; `steps(Rooms):190, 197, 226, 331`; `steps(Forms):187, 194, 206, 470` | UNIT-CONFIRMED |
| **Steps follow the page** | | |
| Profile step dropped after dismissal; ends on the sidebar | `dt:222, 261` | E2E-CONFIRMED |
| Missing cards and narrow screens drop their steps; top-to-bottom order | `steps(Dashboard):35-133, 210-227`; `steps(Files):421-454`; `steps(Rooms):318-344`; `steps(Forms):389-427` | UNIT-CONFIRMED |
| New menu opened and put away; hidden share button revealed; info panel opened for the member step | `ft:173, 203`; `rt:206` | E2E-CONFIRMED |
| Targets checked before the run; menus and controls opened on the way in and closed on the way out | `tour/__tests__/stepBuilders.test.ts:103-195, 333-509` | UNIT-CONFIRMED |
| **Sample content on an empty section** | | |
| Stood-in list walked and handed back; closing on the empty list for those who cannot create | `ft:366, 381, 405, 417`; `rt:249, 267, 341, 364, 384`; `fmt:310, 328, 356, 379, 401, 420` | E2E-CONFIRMED |
| Ends on the New button with own content | `ft:144`; `rt:184`; `fmt:244` | E2E-CONFIRMED |
| The section fades through the swap and comes back even when abandoned | `tour/__tests__/stepBuilders.test.ts:674, 713` | UNIT-CONFIRMED |
| **Moving through a tour** | | |
| Arrow keys and a backdrop click; the list left alone; the quick-actions strip left where it was | `ft:225, 256, 272` | E2E-CONFIRMED |
| Walking back out of the closing step | `rt:290` | E2E-CONFIRMED |
| Anchor kept inside its scroll container | `tour-scroll.spec.ts:111`; `tour/__tests__/stepBuilders.test.ts:930-1010` | E2E-CONFIRMED |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| The forms tour of the SDK's AI forms application | Owned by change `ai-chat-agents-design` with the AI applications | `packages/sdk/src/app/(forms)/_components/forms-tour/` |
| Wording of each step | i18n content, checked by the step tests | `steps(Dashboard):147`; `steps(Files):283` |
