# Tasks

One task is one commit with its tick.

## 1. The look of the tab

- [x] 1.1 Client: heading with the badge, card, warning bars and danger block in `packages/client/src/pages/PortalSettings/categories/security/organization-key/`. Verify: unit cases "Enabled key", "Disabled key" and "Portal without a key" (`cd packages/client && pnpm exec vitest run src/pages/PortalSettings/categories/security`), and `pnpm exec tsc --noEmit -p tsconfig.json` in client.
- [x] 1.2 Client: the dialog that creates or replaces the key has the width of the dialogs with 24 words, and its step stands apart from the text. Verify: the same unit suite, and the screenshots of 1.3.
- [ ] 1.3 Client: screenshots of the tab with an enabled key in both themes on a desktop and on a phone; the existing screenshots of the tab follow the new look. Verify: `cd packages/client && pnpm test:e2e:docker:dev portal-settings-organization-key` twice, the second time without an update.

## 2. Close

- [ ] 2.1 `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Verify: no failure.
