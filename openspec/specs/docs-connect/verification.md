# docs-connect — verification

> Written 2026-11-26 on `feature/openspec-client-specs` (base `release/v4.1.0` at `f588b7668dd`). No test was run
> for this file: an E2E or unit citation means the cited test asserts the claim, not that it passed on this commit.
> The operationIds of Purpose were checked against `../server/sdk/docspace-api-spec/docspace-backend.yaml`
> (submodule `ce37da4`) by the route each client call of `packages/shared/api/docs-connect` uses.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
client E2E paths omit `packages/client/__tests__/`. Shorthands: `dc` = `docs-connect.spec.ts`, `dcs` =
`docs-connect-settings.spec.ts`, `dcb` = `docs-connect-buy-plan.spec.ts`, `page/` =
`packages/client/src/pages/PortalSettings/categories/developer-tools/DocsConnect/`, `server` =
`../server/openspec/specs/storage-and-integrations/spec.md`.

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test), **SERVER-SPEC** (the server decides it; cited from
`../server/openspec/specs`).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **Who gets Docs Connect** | | |
| User kept out by address and told why; admin gets the page | `dev-tools-access.spec.ts:212, 227, 244` | E2E-CONFIRMED |
| Server installation: no surface, no request, address refused | `dc:589` | E2E-CONFIRMED |
| SaaS only, administrators only | `packages/shared/utils/devToolsAccess.ts:88-109` | CODE-ONLY |
| Tenant operations on the server | `server`, "Access to Docs Connect tenant operations" | SERVER-SPEC |
| **Promo and trial** | | |
| Promo without an instance; trial started and panel shown; canceled subscription promo | `dc:131, 154, 186` | E2E-CONFIRMED |
| Reload after the trial starts | `page/PromoPage.tsx` | CODE-ONLY |
| Trial on the server | `server`, "Docs Connect trial" | SERVER-SPEC |
| **Tabs of the instance** | | |
| Settings by deep link | `dcs:124` | E2E-CONFIRMED |
| Locked tabs lead to Statistics | `dc:293, 532` | E2E-CONFIRMED |
| Expired trial and deactivated subscription lock; active one does not | `page/__tests__/utils.locked.test.ts:62-87` | UNIT-CONFIRMED |
| **Statistics** | | |
| Trial active, ending soon, expired; paid, with Dev Pack; scheduled changes and their cancellation; scheduled cancellation; deactivated and removal | `dc:209, 249, 270, 313, 337, 360, 399, 441, 467, 492` | E2E-CONFIRMED |
| Error screen when the instance or the wallet cannot be read | `dc:553, 570` | E2E-CONFIRMED |
| Usage for a period and the usage report | `page/TenantPanel/Statistics.tsx` | CODE-ONLY |
| Quota report on the server | `server`, "Docs Connect quota report" | SERVER-SPEC |
| **Buying and changing a plan** | | |
| Defaults and order summary; Dev Pack total; buy with credits; insufficient funds; prorated upgrade; scheduled reduction; scheduled Dev Pack disable, also with a user change; server-priced Dev Pack upgrade; top-up dialog without a card | `dcb:151, 173, 193, 222, 244, 292, 320, 356, 387, 433` | E2E-CONFIRMED |
| Price of a deactivated plan follows its previous Dev Pack | `page/__tests__/utils.price.test.ts:66-117` | UNIT-CONFIRMED |
| Dev Pack on the server | `server`, "Moving to Docs Connect Dev Pack" | SERVER-SPEC |
| **Paying for a plan safely** | | |
| Top-up once on retries, only the missing part, none while a deposit is pending; no plan change after a declined top-up or one nobody confirmed, after which nothing is charged until the balance is read, a decline in between included, and which is forgotten once it has arrived; delayed payment; canceled checkout; translated declines | `packages/client/src/store/__tests__/DocsConnectStore.buyPlan.test.ts:205-709` | UNIT-CONFIRMED |
| A declined top-up and one nobody confirmed each keep the plan and the panel, with their own notice | `packages/client/__tests__/billing-docs-connect-plan.spec.ts:408, 431` | E2E-CONFIRMED |
| **Settings of the instance** | | |
| Deep link, save, empty secret, cancel, IP rule with failed deletion rolled back, secret copied, demo code | `dcs:124, 138, 173, 185, 197, 247, 260` | E2E-CONFIRMED |
| JWT header, WOPI, anonymous access, file size limits, repeated rule, reset | `page/TenantPanel/Settings.tsx`; `page/TenantPanel/sub-components/AddRuleDialog.tsx`; `page/TenantPanel/sub-components/ResetRulesDialog.tsx` | CODE-ONLY |
| Configuration on the server: tenant name, secret and header, anonymous access, file size limit, WOPI and the address rules | `server`, "Updating the Docs Connect configuration"; `../server/web/ASC.Web.Api/ApiModels/RequestsDto/DocsCloudConfigRequestDto.cs` | SERVER-SPEC |
| **Converter limits of the instance** | | |
| Stored limits shown, unset ones empty; one limit changed and one cleared without touching the others; not sent and kept when other settings are saved; below 1 refused at the field with nothing sent; a refusal shown at the field with its maximum, the next save sent again; refusal without a reason and validation error shown as they are | `dcs:410, 422, 463, 503, 535, 576, 598` | E2E-CONFIRMED |
| All five sent, an empty one as null; the lower bound of the changed values, the maximum not checked; reading the refusal | `page/__tests__/converterLimits.test.ts:62, 86, 112, 119, 153` | UNIT-CONFIRMED |
| Limits below 1 refused, the maximum decided by Docs Connect | `server`, "Updating the Docs Connect configuration" | SERVER-SPEC |
| **Preview of the editors** | | |
| Fallback when unreachable; hint about the size limits; hint when the token cannot be signed | `dcs:288, 307, 343` | E2E-CONFIRMED |
| Which editor error means a size limit | `page/__tests__/utils.sizeLimit.test.ts:41, 56` | UNIT-CONFIRMED |
| Desktop only | `page/TenantPanel/Preview.tsx` | CODE-ONLY |
| **Using the instance for the portal** | | |
| Ready banner with Connect editors, confirmation, promo otherwise | `packages/client/src/pages/PortalSettings/categories/integration/DocumentService/index.js:254-410`; `page/TenantPanel/sub-components/ApplyToPortalDialog.tsx` | CODE-ONLY |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| Docs Connect add-on page and card of Billing; checkout return for Docs Connect | Owned by `billing` | `billing-docs-connect-plan.spec.ts`; `docs-connect-billing.spec.ts`; `billing-payment-complete.spec.ts:421, 465, 592, 618` |
| The license label inside the instance's editors | Decided by the instance, not the client | — |
| What disabling the Dev Pack sends to the server | The request zeroes only the Dev Pack line by design; its effect on the plan is the server's | `packages/shared/api/docs-connect/index.ts:505-547` |
