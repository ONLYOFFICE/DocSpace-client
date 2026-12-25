# Proposal

## Why

The tab of the organization key and the "Encryption" tab of the profile show the same kind of thing: a key, its state, its fingerprint, warnings and a dangerous action. The profile draws them with a badge, a card, warning bars and a danger block; the tab of the organization key draws them as lines of text and a row of equal buttons. The step of its creation dialog is glued to the text, and the dialog is narrower than the other dialogs that show 24 words.

## What Changes

- The key gets a heading with a badge of its state and a card with the creation date and the fingerprint.
- The reminder of the words, the disabled key and the unfinished change are warning bars. The note about the password of the account is a bar without a title, as the notes of the profile are.
- The action that disables the key stands in a danger block of its own.
- The dialog that creates or replaces the key has the width of the other dialogs with 24 words, and its step stands apart from the text.
- Screenshots cover the tab in both themes, on a desktop and on a phone.

No text is added or reworded: every string is one the client has. Nothing changes in what the tab offers, to whom, or in the requests it sends.

Out of scope: the wording of the tab and the look of the lists of administrators, rooms and issued files.

Decided by the owner of the plan on 2026-12-25: the tab takes the look of private rooms before the pull request, without new texts.

No server work is needed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: "The tab of the organization key follows the look of the key screens" is added; "The date of the recovery key is shown with its fingerprint" is modified, found through `Common:RecoveryKeyCreatedOn`. The other requirements on what the tab shows and offers stay as they are.

## Breaks current behaviour

- "The date of the recovery key is shown with its fingerprint": in the tab the date stands under its label instead of in one phrase. The other places keep the phrase.
- Recovery administrators and the portal owner see the same facts and actions in another arrangement; `Common:OrganizationKeyDisableLimits` and `Common:OrganizationKeyCheckSecretText`, shown so far in dialogs only, are shown in the tab too.
- A portal without a key: the tab shows what it showed, and nothing else changes for anybody.
- Embedding hosts and plugins are not affected.
- No row of `openspec/deviations.md` is touched.

## Impact

- `packages/client/src/pages/PortalSettings/categories/security/organization-key/`.
- `packages/client/__tests__/portal-settings-organization-key*.spec.ts` and their screenshots.
