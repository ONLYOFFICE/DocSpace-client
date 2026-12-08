---
paths:
  - "packages/client/src/pages/PortalSettings/categories/payments/**"
  - "packages/client/src/pages/PortalSettings/categories/developer-tools/DocsConnect/**"
  - "packages/client/src/pages/PaymentComplete/**"
  - "packages/client/src/components/BillingSidebar/**"
  - "packages/client/src/components/MainBar/**"
  - "packages/client/src/store/PaymentStore.ts"
  - "packages/client/src/store/ServicesStore.ts"
  - "packages/client/src/store/DocsConnectStore.ts"
  - "packages/shared/pages/backup/manual-backup/**"
  - "packages/shared/routes/Route.private.tsx"
  - "packages/shared/routes/Route.private.payments.test.tsx"
  - "packages/shared/store/CurrentTariffStatusStore.ts"
  - "packages/client/__tests__/payments.spec.ts"
  - "packages/client/__tests__/wallet-low-balance.spec.ts"
  - "packages/client/__tests__/billing-access.spec.ts"
  - "packages/client/__tests__/tariff-plan-states.spec.ts"
  - "packages/client/__tests__/unpaid-portal-requests.spec.ts"
  - "packages/client/__tests__/helpers/billing.ts"
---

# Billing access: where the rules live in the code

**What billing does is specified in `openspec/specs/billing/spec.md`**, with
the test or code behind every claim in its `verification.md`:

- who reaches Billing;
- who of the owner, the admins and the payer may do what;
- an unlinked card, the grace period (SEPA included) and an unpaid portal;
- short-balance purchases, the low balance bar and the checkout return.

Read the spec for behaviour. This file keeps only what a requirement cannot
say: which code carries each rule, and the traps in it. SaaS only. The
room-role side of permissions lives in `access-matrix.md`. Server behaviour
(how a portal enters the grace period, renewals, card fallback) is in
`../server/openspec/specs/billing` and the open server change
`delayed-payment-grace-period`.

## Route guard, not hidden links

`/billing/**` and the Stripe callback `/billing/payment-complete` use
`<PrivateRoute restricted>` (`Billing/Wrapper.tsx` and the route in
`client.js`), the same guard as `/portal-settings/**`. Keep the
`restricted` prop: `Route.private.payments.test.tsx` checks exactly that.
Menu entries (`ProfileActionsStore`, the dashboard plan line, the low-balance
bar) hide themselves with their own `isAdmin || isOwner` checks. That is
not access control: only the route guard protects the page.

## The payer is an email, not a role

`getIsPayer` (`billing/utils/paymentSelectors.ts` in `docspace-ui-kit-react`)
compares the signed-in user's email with `walletCustomerEmail` from
`GET /portal/payment/customerinfo`. Consequences for code:

- Payer info is requested only for admins and the owner (`AuthStore.ts`), so
  for everyone else `isPayer` is always false. Do not rely on it in UI a
  regular user sees.
- Before the first purchase there is no payer, so `canUpdateTariff` is true
  for any admin.
- A departed payer's email stays (`walletCustomerInfo` becomes null,
  `walletCustomerEmail` stays). That null is how the client tells a payer
  who is a portal user (shown by name) from one who is not (shown by a
  `mailto:` link to the email: the mail client opens with the address and
  nothing else, no prepared subject or body). The unknown-payer texts that
  differ for the owner and an admin exist only on the Payment method page
  (`shared/payer-information`).

## Which getter guards what

| Place | Check |
|---|---|
| Plan and manager count (`main-tariff/PriceCalculation.tsx`); Wallet page top-up buttons (`wallet/WalletContainer.tsx`) | `canUpdateTariff` |
| Overview top-up card (`overview/…/AvailableCredits.tsx`), compact wallet widget | bare `isPayer` |
| Re-link an expired or unlinked card (`payment-method/index.tsx`) | `walletCustomerStatusNotActive && isPayer` |
| Stripe customer portal, reassigning the payer (`payment-method/index.tsx`, `shared/payer-information`) | `isStripePortalAvailable` (owner or payer) |
| Buying on a short balance: storage, paid backup, Docs Connect (`services/panels/additional-storage`, `shared/pages/backup/manual-backup`, `DocsConnect/BuyPlanPanel`) | `isBalanceInsufficient && isCardLinkedToPortal && !isPayer` refuses |
| Payer-only warning, only on `/billing/wallet` and `/billing/tariff-plan` (`Billing/Wrapper.tsx`) | `isPayerInfoLoaded && !isPayer && isCardLinkedToPortal` |
| Unpaid redirects (`Route.private.tsx`); billing sidebar while unpaid (`hideWhenNotPaid` in `BillingSidebar/index.tsx`) | `isNotPaidPeriod` |
| Grace-period restrictions: no new rooms, AI agents or invites (`CurrentQuotaStore`, `ContextOptionsStore.onClickInviteUsers`) | `isGracePeriodRestricted`, the server's `restricted` flag, never bare `isGracePeriod`: a SEPA portal's grace period is unrestricted |

Disabled versus hidden: on the tariff page and the Wallet page a non-payer's
buttons stay visible but disabled; on the Overview card and the compact
wallet widget they are not rendered. Keep this split.

**Pick a getter by meaning, not by proximity:**

- `canUpdateTariff` is the tariff purchase page's check, not a general
  payer flag. It carries that page's special cases (`isNonProfit` portals
  get the page in a limited form; the first purchase stays open while there
  is no payer yet) and then reduces to `isPayer`.
- `isPayer` answers only whether the current user is the payer. Use it when
  that plain fact is all you need, alone or inside other getters.

## The payment-complete page is wired per service

`openStripeCheckout` (`billing/utils/stripe-flow.ts`) builds the success URL
`/billing/payment-complete?currency=…&amount=…&type=wallet&language=…&service=…`
plus purchase-specific params (`admins`, `storage`, `plan`, `users`, `add`,
`devpack`). Callers today: `SimpleTopUpDialog`, `StoragePlanUpgrade` and the
client `DocsConnectStore`. The page
(`billing/payment-complete/PaymentCompletePage.tsx`, mounted at
`packages/client/src/pages/PaymentComplete`) strips the query string and
warns on closing the tab while processing.

A new paid service must be wired in each of these, or its callback silently
falls back to the plain wallet texts and the wallet redirect. All of them are
in `payment-complete/PaymentCompletePage.utils.ts`:

- `PaymentFlavor` + `resolveFlavor`: which flavor the params mean;
- `getFlavorContent`: the card texts and `redirectUrl` for the flavor;
- `resolveWalletService` / `resolveWalletServicesToActivate`: the `service`
  string to the `TenantWalletService` to switch on;
- the `*_REDIRECT_URL` constants.

## Tests

The billing `verification.md` names the test of each claim. The shared mock
setup lives in `__tests__/helpers/billing.ts`. Its `useSaasBilling` takes:

- the user;
- the payer, `"none"` for a portal that never purchased;
- the tariff state, the plan and the card state;
- `isDelayedPaymentMethod` for SEPA.

`payments.spec.ts` keeps the screenshot views per role: payer, owner,
owner without a payer, admin, admin without a payer.
