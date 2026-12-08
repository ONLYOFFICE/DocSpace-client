# Tasks

## 1. Styles of the mockup

- [x] 1.1 Fill the key state indicator with the green of the portal while the key is unlocked and with the warning colour of the theme while it is locked, its text and icon in the colour of the portal's badges (`KeyStateIndicator.module.scss`); centre the empty section of a user without a key and set its description to 13px on 20px (`EmptyEncryptedRoomsNoKey.tsx`, `EmptyPrivateRoomView.module.scss`); set the gap of the create block to 24px 32px and the line heights of its title, of the creation date, of the fingerprint label and of the auto-lock label (`KeysList.tsx`, `KeysManagement.module.scss`, `AutoLockSetting.tsx`). Verify: the unit tests of the four components green (`cd packages/client && pnpm exec vitest run src/pages/Home/Section/Header src/components/EmptyContainer src/components/AutoLockSetting src/pages/Profile/Section/Body/sub-components/keys-management`), and the indicator checked on a stand in the locked state.

## 2. Follow-ups, not part of this change

- Retake the E2E screenshots that show the key state indicator and the badges of Keys management.
