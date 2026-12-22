# Proposal

## Why

A comparison of the stand with the mockups of the page "DRAFT TARANTOVICH"
of the design canvas, made on 2026-12-03 after the redesign was merged,
found four places that differ in style: the key state in the header of a
room, the empty section of a user without a key, the block that offers to
create a key, and the line height of several labels of Keys management.

## What Changes

- The key state indicator of the header is a filled pill with the text and
  the icon of the portal's badges: the green of the portal while the key is
  unlocked, the warning colour of the theme while it is locked. The contrast
  of 4.5:1 and 3:1 is no longer required of it, as of the badges of Keys
  management since `private-rooms-key-badges-status-colours`.
- The empty section of a user without a key stands in the middle of the
  section and its description is 13px on a line of 20px.
- The block that offers to create a key keeps 32px between the picture and
  the text, and its title a line of 22px.
- The labels of the creation date, of the fingerprint and of the auto-lock
  take a line of 20px.

Out of scope: the other differences of the comparison (the font of the
fingerprint, the heading of a user without a key, the label of the passkey
switch), which stay as they are by the decision of 2026-12-03.

Decisions that needed a human, taken on 2026-12-03: these four places follow
the mockup.

Depends on: nothing in `../server` or the Document Server.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: the key state indicator is a filled pill
  in the status colours.

## Impact

- Client: `KeyStateIndicator.module.scss`, `EmptyEncryptedRoomsNoKey.tsx`,
  `EmptyPrivateRoomView.module.scss`, `KeysList.tsx`,
  `KeysManagement.module.scss`, `AutoLockSetting.tsx`.
- Client E2E: the screenshots that show the indicator and the badges are to
  be retaken.
