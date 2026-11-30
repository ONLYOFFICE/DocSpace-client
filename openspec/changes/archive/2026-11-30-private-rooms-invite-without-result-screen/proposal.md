# Proposal

## Why

The invite panel of a private room, in the client and in the SDK, replaces
its form with a screen of results after the send ("Invitation results":
invited, pending access, left out, with "Invite again" and "Close").
`private-rooms-invite-atomic-rewrap` added it on 2026-10-28 (its design
decision 3), when it was the only place that told the inviter who did not
get the file keys and who was left out. No other invite panel of the portal
has such a screen: an ordinary room closes the panel and says "Users
invited" in a toast.

Since then the screen's work has moved elsewhere:

- pending access is shown in the members list and read from the server,
  so it survives a reload and reaches other devices ("Pending access is
  read from the server"), which the screen never did;
- people without a key are marked in the invite form before the send
  ("People without a key are marked before the invitation is sent");
- an invitation that invited nobody keeps the form with the reasons ("An
  invitation that invited nobody keeps the invite form");
- the re-wrap of the file keys goes on after the panel is closed, with the
  page's progress bar, and its notices already name the people left out
  when the panel is not open.

What only the screen still does is name, after a mixed invitation, the
invitees who were left out or refused. The texts that do it already carry
the names (`{{users}}`), so a toast can say the same.

## What Changes

- After an invitation that granted somebody access, the invite panel of a
  private room closes as the invite panel of any room does, in the client
  and in the SDK. The re-wrap of the file keys goes on with the page's
  progress bar.
- The invitees left out or refused are named in a toast with their reason:
  Common:EncryptedInviteNoKey, Common:EncryptedSkippedKeyMismatch,
  Common:EncryptedInviteFailed, or the text of a key that could not be
  checked. As today, the end of the re-wrap says Common:UsersInvited when
  nobody was left out, or that files were left out
  (Common:EncryptedReencryptPartialFailure, Common:EncryptedReencryptFailed)
  and marks the member as pending access.
- An invitation that invited nobody keeps the form with the reasons above
  the list, unchanged.
- The result screen (`InviteResult` of the client and of the SDK), its
  "Invite again" and "Close" buttons, and Common:EncryptedInviteResultTitle
  and Common:InviteAgain in every language are removed.

Out of scope:
- The order of the grant and the re-wrap, the pending-access marker and its
  retry, the marks of people without a key in the form: unchanged.
- Invite panels of rooms that are not private.

Needs a human: the owner's review of this proposal before it is applied
(asked on 2026-11-30 whether the screen is worth keeping).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/room-membership`: "Invitees without usable keys are
  skipped with a warning" and "An invitation that invited nobody keeps the
  invite form" stop naming a result screen; "Refused invitees are named in
  the invite result" gives way to "Refused invitees are named after the
  invitation"; "The invitation result is readable" gives way to "The
  reasons kept in the invite form are readable".
- `private-rooms/sdk-surface`: "Invite panel offers people only and reports
  the invitation result" and "SDK invitations into a private room are sent
  one invitee per request" follow the client.

## Impact

- Client: `packages/client/src/components/panels/InvitePanel/index.js`,
  `sub-components/InviteResult.js` (deleted), their unit tests
  (`InviteResult.test.tsx`, `InvitePanel.privateInvite.test.tsx`), the E2E
  spec `private-room-invite.spec.ts`.
- SDK: `packages/sdk/src/app/(rooms)/_components/invite-panel/index.tsx`,
  `sub-components/InviteResult.tsx` (deleted), its unit tests, the E2E spec
  `packages/sdk/__tests__/e2e/private/private-rooms.spec.ts`.
- Shared: `rewrapForInvitedMembers` and `notInvitedReasons`
  (`packages/shared/services/private-room/room-member-flows.ts`) keep their
  outcome; the panels stop filtering the notices that name people left out.
- Common locale keys: two removed, none added.
- No server work.
