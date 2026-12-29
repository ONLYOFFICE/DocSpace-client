# billing — verification
>
> Revision 2026-12-18 (`bugfix/wallet-deposit-failures`): a declined top-up and one nobody confirmed are told apart
> on the tariff page, the storage panel, the wallet dialog and the checkout return; their tests cited.
>
> Revision 2026-12-07 (`feature/active-addons`): the add-ons card regrouped into subscriptions and pay as you go with
> the AI spending limits; `billing-active-addons.spec.ts` cited; the moved lines of `billing-overview.spec.ts` and
> `billing-layouts.spec.ts` re-cited; the services `activeservices` can hold recorded against the server source.
>
> Revision 2026-12-03: the payer, unlinked card, grace period and short-balance rules of `.claude/rules/billing-access.md`
> moved into the spec; the SEPA tests the release merges brought are cited; all shorthand citations re-checked.

> Written 2026-11-25 on `feature/openspec-client-specs` (base `release/v4.1.0` at `f588b7668dd`). No test was run
> for this file: an E2E or unit citation means the cited test asserts the claim, not that it passed on this commit.
> The operationIds of Purpose were checked against `../server/sdk/docspace-api-spec/docspace-backend.yaml`
> (submodule `ce37da4`) by the route each client call of `packages/shared/api/portal` uses.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
client E2E paths omit `packages/client/__tests__/`. The Billing pages themselves are code of the separate ui-kit
repository, so a claim without a client test is left out of the spec rather than cited from there. Shorthands:
`access` = `billing-access.spec.ts`, `addons` = `billing-addons.spec.ts`, `pages` = `billing-addon-pages.spec.ts`,
`plan` = `tariff-plan-states.spec.ts`, `wallet` = `billing-wallet.spec.ts`, `bonus` = `billing-wallet-bonus.spec.ts`,
`complete` = `billing-payment-complete.spec.ts`, `server` = `../server/openspec/specs/billing/spec.md`, `server change` =
`../server/openspec/changes/delayed-payment-grace-period/specs/billing/spec.md` (open, not archived).

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test), **SERVER-SPEC** (the server decides it; cited from
`../server/openspec/specs`).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **Who reaches Billing** | | |
| Member to 401 from the tariff page and the checkout return; Room admin from the wallet; admin opens the tariff page | `access:57, 69, 81, 93` | E2E-CONFIRMED |
| Old payments addresses forwarded on SaaS, kept on a server installation | `packages/client/src/routes/portalSettings.js:66-83` | CODE-ONLY |
| SaaS billing left alone; admin kept in, member bounced to 401 | `packages/shared/routes/Route.private.payments.test.tsx:135, 145, 178` | UNIT-CONFIRMED |
| Server installation: admin and owner to the license page, member home, wallet closed, no loop; Community closed | `packages/shared/routes/Route.private.payments.test.tsx:85, 91, 100, 109, 115, 125` | UNIT-CONFIRMED |
| **Billing pages** | | |
| Every page on phone and tablet, and in the dark theme | `billing-layouts.spec.ts:301, 337` | E2E-CONFIRMED |
| **Only the payer manages the card and the plan** | | |
| Non-payer warned with disabled top-up and plan button; owner non-payer alike; Learn more to the payment method page | `access:121, 142, 158, 172, 187` | E2E-CONFIRMED |
| Payer acts without a warning; a known payer named, the email as plain text; departed payer: provider portal for the owner only | `access:206, 227, 248, 321, 347` | E2E-CONFIRMED |
| Tariff plan by payer, owner and admin, with and without a payer | `payments.spec.ts:443-742` | E2E-CONFIRMED |
| The payer named while a portal user, by a mailto link otherwise | `access:248, 555`; `wallet-low-balance.spec.ts:180, 208` | E2E-CONFIRMED |
| Who the payer is | `server`, "Who is the payer" | SERVER-SPEC |
| **Handing billing over** | | |
| The payer and the owner read how billing is handed over, with the link to the provider's portal; an admin gets neither | `access:248, 274, 303` | E2E-CONFIRMED |
| **Payer email that matches no contact** | | |
| The unmatched email named, billing keeps working; the owner gets the portal link, an admin is told to ask the owner | `access:321, 347` | E2E-CONFIRMED |
| **Unlinked or expired card** | | |
| The payer offered a new card from the tariff plan and the payment method page; non-payer pointed at the payer, no relink | `access:523, 555, 587, 604, 630` | E2E-CONFIRMED |
| **Overview** | | |
| Cards for payer and non-payer; empty states; free plan; grace period; unlinked card; links; top-up | `billing-overview.spec.ts:184, 228, 256, 271, 293, 342, 357, 379` | E2E-CONFIRMED |
| **Active add-ons** | | |
| Count; subscriptions and pay as you go grouped; usage against a limit or no limit; each AI service's spend without a limit | `billing-active-addons.spec.ts:207` | E2E-CONFIRMED |
| Portal limit: one AI row with the spent amount against the limit, a per-service legend and the reset date; lifetime limit; disabled limit ignored | `billing-active-addons.spec.ts:235, 265, 301` | E2E-CONFIRMED |
| Per-user limit explained with its period or as lifetime, the link opens Contacts; the portal limit wins over it | `billing-active-addons.spec.ts:319, 354, 389` | E2E-CONFIRMED |
| **Active services** | | |
| One entry per wallet service in force; the card counts four for storage, backups, AI tools and AI search | `billing-active-addons.spec.ts:207` | E2E-CONFIRMED |
| The services in force carry one of six names: `disk-storage`, `backup`, `ai-tools`, `ai-search`, `docscloud`, `docscloud-devpack`; the Docs Connect trial, whose quota has no service name, is reported as `docscloud`. They are the active additional quotas of the tariff that are wallet products or the trial, plus the services switched on by hand; the administrators plans are primary quotas, not add-ons; no BYOK entry, BYOK spend is merged into AI tools by `mergeByok` | server `Active services`; `web/ASC.Web.Api/Core/PaymentHelper.cs` [GetActiveServicesAsync, ToActiveServiceDtoAsync, GetServiceUsageWithByokMergedAsync], `common/ASC.Core.Common/Tenants/TenantWalletService.cs` [TenantWalletService], `common/ASC.Core.Common/EF/Model/Tenant/DbQuota.cs` [the wallet quotas] | SERVER-SPEC |
| **Tariff plan** | | |
| Prorated increase; scheduled decrease; locked calculator; order summary; downgrade confirmation | `plan:120, 262, 286, 313, 406` | E2E-CONFIRMED |
| Decrease refused by assigned admins or used storage; non-profit; sales request above the maximum | `plan:526, 567, 1283, 1302` | E2E-CONFIRMED |
| **Paying for a plan** | | |
| Short balance becomes a top-up; inactive card to checkout or wallet | `plan:202, 608, 733` | E2E-CONFIRMED |
| A declined top-up and one nobody confirmed each leave the plan as it was, with their own notice | `plan:1383, 1403` | E2E-CONFIRMED |
| First purchase open to any admin through the checkout; payer-only once a card is linked | `plan:817, 850, 966` | E2E-CONFIRMED |
| Checkout on the server: open to any DocSpace admin, to the payer alone once the customer has an e-mail; a plan paid from the wallet | `server`, "Billing account page and payment method" (`getCheckoutSetupUrl`); "Buying wallet services"; `../server/web/ASC.Web.Api/Api/PaymentsController.cs` (`GetCheckoutSetupUrl`) | SERVER-SPEC |
| **Moving a subscription to wallet billing** | | |
| Refund covers the plan; short refund named; confirm sends the count | `plan:1051, 1094, 1164` | E2E-CONFIRMED |
| **Payment methods that settle later** | | |
| Wallet notice and no auto top-up; top-up dialog warning; settlement notice | `wallet:243, 642, 671` | E2E-CONFIRMED |
| Purchases become top-ups; dialog closes when the checkout opens | `plan:221, 367, 884, 919, 1035`; `billing-storage-plan.spec.ts:205`; `billing-docs-connect-plan.spec.ts:245, 269, 300` | E2E-CONFIRMED |
| Transfer flow on return; activation left for later | `complete:794, 847` | E2E-CONFIRMED |
| **Grace period** | | |
| Billing open with the payer rules; Overview asks to top up and renew | `access:477, 501`; `billing-overview.spec.ts:293` | E2E-CONFIRMED |
| Restricted: the warning instead of creating rooms or AI agents and of inviting; no test turns the flag on | `packages/shared/store/CurrentQuotaStore.ts:437-465`; `packages/client/src/store/ContextOptionsStore.tsx:782-784` | CODE-ONLY |
| Unrestricted with a payment that settles later: payment awaited, no restrictions, wallet top-up, plan paid once funds arrive | `plan:777, 795`; `billing-overview.spec.ts:312` | E2E-CONFIRMED |
| Grace period of a delayed payment method and the restricted flag on the server | `server change`, "Grace period of a delayed payment method"; "Restricted flag of the tariff" | SERVER-SPEC |
| **Wallet** | | |
| No auto top-up before a first top-up; thresholds; running top-up | `wallet:222, 272, 294` | E2E-CONFIRMED |
| History, AI token usage, empty history, type, dates, contact, keyboard, Escape | `wallet:315, 334, 354, 368, 391, 419, 449, 498, 545` | E2E-CONFIRMED |
| Report follows the filter; socket refresh; spend links to Usage | `wallet:824, 858, 894` | E2E-CONFIRMED |
| Movements and reports on the server | `server`, "Wallet movements, usage and reports" | SERVER-SPEC |
| **Topping up the wallet** | | |
| A portal 502 with its own error body is not charged; a proxy 502 stays unconfirmed | `packages/shared/__tests__/multi-currency/topUpWallet.test.ts:38, 47` | UNIT-CONFIRMED |
| Amount, declined top-up, auto top-up dialog, values kept on failure | `wallet:629, 699, 736, 772, 795` | E2E-CONFIRMED |
| A declined top-up and one nobody confirmed each keep the dialog, with their own notice | `wallet:1171, 1189` | E2E-CONFIRMED |
| Upcoming payments, nothing scheduled, direct address | `wallet:567, 604, 620` | E2E-CONFIRMED |
| Top-up and automatic top-up on the server | `server`, "Wallet top-up"; "Automatic top-up settings" | SERVER-SPEC |
| **Promo credits and codes** | | |
| Credits added, expiry flag, no expiry line, spend split, unchanged without promo | `bonus:187, 217, 240, 261, 294` | E2E-CONFIRMED |
| Redeem, refusal reason, too many attempts, link a card first, unconfirmed code, footer, operation split | `bonus:310, 371, 400, 422, 455, 479, 497` | E2E-CONFIRMED |
| Promo codes on the server | `server`, "Redeeming a promo code"; "Bonus balance" | SERVER-SPEC |
| **Low balance bar** | | |
| Payer link to the simplified top-up; non-payer and departed payer; socket raises, top-up hides | `wallet-low-balance.spec.ts:130, 156, 180, 208, 241` | E2E-CONFIRMED |
| DocSpace admins only; closed for the session, back with the next low balance | `packages/client/src/components/MainBar/Bar.js:145-153, 384-407` | CODE-ONLY |
| Low balance watch on the server (its letter; the socket event the bar listens to is not in the server specs) | `server`, "Automatic top-up and low-balance watch" | SERVER-SPEC |
| **Add-ons** | | |
| List with prices; running add-ons; backups and AI on at once; AI search rules; storage from a size; switching off | `addons:88, 107, 141, 158, 178, 203, 215, 264, 348, 366, 378, 394` | E2E-CONFIRMED |
| Wallet services on the server | `server`, "Wallet services switched on per portal"; "Buying wallet services" | SERVER-SPEC |
| **Add-ons need a card and credits** | | |
| Any administrator buys what the balance covers; a short balance sends a non-payer to the payer | `pages:449, 482, 635, 1150` | E2E-CONFIRMED |
| A declined top-up and one nobody confirmed each buy no storage and keep the panel, with their own notice | `pages:1614, 1637` | E2E-CONFIRMED |
| Renewal from the wallet before the due date; a failed renewal sends the failure letter (what becomes of the service is not in the server specs) | `server`, "Automatic renewal of a wallet subscription" | SERVER-SPEC |
| Unlinked card leads to the provider | `addons:291, 311, 323`; `pages:620, 635` | E2E-CONFIRMED |
| AI warning and no backups on a short wallet; failed switch turns back | `addons:122, 417, 440, 460` | E2E-CONFIRMED |
| **Storage add-on** | | |
| Buy, running subscription, top up and buy, non-payer short of credits, deactivated, scheduled changes | `pages:338, 358, 389, 449, 482, 496, 538, 554, 580` | E2E-CONFIRMED |
| Upgrade priced; downgrade scheduled; 100 GB minimum; sales above 9999 GB; cancellation; grace period; deactivated plan | `billing-storage-plan.spec.ts:156, 244, 289, 331, 344, 388, 426, 454, 481` | E2E-CONFIRMED |
| Deactivated storage warning on the tariff page | `pages:1347, 1362, 1383` | E2E-CONFIRMED |
| **Backup, AI tools and AI search pages** | | |
| Backup counts, enabling, balance, empty wallet, top-up, report, failure, non-payer, free plan | `pages:666, 689, 709, 731, 755, 776, 784, 814, 832, 847` | E2E-CONFIRMED |
| AI tools and AI search usage, switches, warnings, non-payer | `pages:882, 903, 923, 942, 966, 977, 1004, 1017, 1050, 1070, 1082` | E2E-CONFIRMED |
| Charges listed per page | `pages:1399, 1424, 1451, 1476, 1519, 1544` | E2E-CONFIRMED |
| **Docs Connect plan** | | |
| Top up and buy; non-payer; paid, deactivated, canceled, scheduled change and cancellation | `pages:1126, 1150, 1180, 1196, 1211, 1230, 1257, 1279, 1304` | E2E-CONFIRMED |
| Sales above 999; Dev Pack minimum; unchanged edit; renewed canceled plan; deactivated paid again; checkout error | `billing-docs-connect-plan.spec.ts:135, 174, 199, 221, 342, 368` | E2E-CONFIRMED |
| Docs Connect card in Add-ons: get started, trial, expired trial, cancel dialog, paid page, canceled page, promo | `docs-connect-billing.spec.ts:110, 135, 158, 174, 191, 212, 232, 251` | E2E-CONFIRMED |
| **Usage and invoices** | | |
| Spend by service, empty period, periods, reload, by month, report, single service, rows to pages | `billing-usage.spec.ts:141, 163, 180, 210, 229, 248, 276, 297, 311` | E2E-CONFIRMED |
| Top-ups of six months, type filter, nothing matches, View invoice, top-up without an invoice, empty states, folded filter | `billing-invoices.spec.ts:156, 191, 221, 251, 268, 301, 319, 341` | E2E-CONFIRMED |
| Top-ups and invoices on the server | `server`, "Wallet top-ups and their invoices" | SERVER-SPEC |
| **Returning from the checkout** | | |
| Top-up then purchase for every product; card saved first; failures; amount and currency fallbacks; no details | `complete:161, 202, 237, 254, 274, 308, 345, 425, 454, 498, 522, 547, 574, 671, 697, 728, 751, 767, 782` | E2E-CONFIRMED |
| An account in another currency than the purchase is neither topped up nor sold anything, and is led back to review the prices; a balance that cannot be read stops the page before any charge | `complete:605, 645` | E2E-CONFIRMED |
| A declined top-up says the payment method is kept and the payment declined, leading back to the add-on; one nobody confirmed asks to check the wallet and leads to it | `complete:891, 919` | E2E-CONFIRMED |
| Without payment details to the wallet | `access:107` | E2E-CONFIRMED |
| **Unpaid portal** | | |
| Admin to the tariff page; wallet and backup reachable; owner deletion; member to unavailable; only allowed requests | `unpaid-portal-requests.spec.ts:196, 209, 222, 235, 248` | E2E-CONFIRMED |
| Sidebar of two pages; read-only wallet; hidden pages back to the tariff page | `access:372, 407, 463` | E2E-CONFIRMED |
| Not-paid admin finishes the checkout return; other pages lead to the tariff plan | `packages/shared/routes/Route.private.payments.test.tsx:157, 168` | UNIT-CONFIRMED |
| Payment gate on the server | `server`, "Payment gate while the portal is not paid"; "Tariff state of a portal" | SERVER-SPEC |
| **Payments on a server installation** | | |
| Enterprise and Developer license states; Community Edition | `payments.spec.ts:115-408` | E2E-CONFIRMED |
| Trial and enterprise views, license upload and activation, sales contact | `packages/shared/pages/Payments/Standalone/Standalone.test.tsx:67-141` | UNIT-CONFIRMED |
| Upgrade page of Community Edition | `packages/shared/pages/Payments/Bonus/Bonus.test.tsx:17, 29, 44, 66` | UNIT-CONFIRMED |
| Single tariff of a self-hosted installation | `server`, "Single tariff of a self-hosted installation" | SERVER-SPEC |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| The Docs Connect service: tenant, trial, statistics, settings, preview, its own plan panel | Owned by `docs-connect` | `docs-connect.spec.ts`; `docs-connect-settings.spec.ts`; `docs-connect-buy-plan.spec.ts` |
| AI spending limit reached in the chat | Owned by the change `ai-chat-agents-design` | `ai-chat-service-limit.spec.ts` |
| No AI request on a portal with AI switched off | Owned by the change `ai-chat-agents-design` | `ai-services-disabled.spec.ts:137, 161` |
| Billing entry of the profile menu | Owned by `app-shell` | `access:666, 680` |
| Upgrade path dialog of the dashboard | Owned by `dashboard` | `packages/shared/dialogs/upgrade-path-dialog/UpgradePathDialog.test.tsx` |
| Admin limit warning when inviting | Owned by `invitations` | `invite-quota-warning-dialog.spec.ts:145` |
| The administrators count read-only and the storage switch behind a dialog in the grace period | Shown by the ui-kit billing pages; no client test | the `@onlyoffice/apps-ui-kit` billing module |
