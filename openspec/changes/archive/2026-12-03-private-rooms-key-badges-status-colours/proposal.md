# Proposal

## Why

The badges of the key on Keys management (Common:NoKey, Common:KeyLocked,
Common:KeyUnlocked) carry dark text on a bright orange or green, a pair no
other badge of the portal has. The mockups of the page "DRAFT TARANTOVICH"
of the design canvas draw them as every status badge of the kit: white text
on the warning colour of the theme, and on the green for an unlocked key.
The redesign of 2026-12-02 brought the page to these mockups and left the
badges out.

## What Changes

- The three badges take the white text of the kit's badge, the warning
  colour of the theme for Common:NoKey and Common:KeyLocked, and the green
  for Common:KeyUnlocked.
- The contrast of at least 4.5:1 is no longer required of these badges: no
  colour of the palette gives it under white text, and the badges follow the
  rest of the portal.

Out of scope: the state of the key in the header of a room, which is a
control of its own.

Decisions that needed a human, taken on 2026-12-03: the badges follow the
mockup, and the contrast requirement goes.

Depends on: nothing in `../server` or the Document Server.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: the badges of the key follow the status
  colours of the portal.

## Impact

- Client: `keys-management/keyStatusBadgeColors.ts`, `KeysList.tsx` and
  `__tests__/KeysList.test.tsx`.
