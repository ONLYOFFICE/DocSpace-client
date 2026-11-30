# Design

## Context

See proposal.md, "Why". The client's invite panel
(`packages/client/src/components/panels/InvitePanel/index.js`, read on
2026-11-30) runs a private invitation in this order: it checks the keys of
the invitees, sends one request per invitee, then, when somebody was
granted access, keeps the panel open and awaits `rewrapForInvitedMembers`
(`packages/shared/services/private-room/room-member-flows.ts`), which wraps
the file keys for the new members with the page's progress bar
(`OPERATIONS_NAME.roomReencryption`) and answers its notices and outcome.
The notices that name people left out carry `namesLeftOut`; the panel drops
them while it shows the result itself and toasts them when it was closed
meanwhile (`showsOutcome`). The panel then shows `InviteResult`. When
nobody was granted access it keeps the form with `notInvitedReasons`. The
SDK panel (`packages/sdk/src/app/(rooms)/_components/invite-panel/index.tsx`)
follows the same steps through `onInviteSubmitted`.

The texts that name people already take them as `{{users}}`:
Common:EncryptedInviteNoKey, Common:EncryptedInviteFailed and
Common:EncryptedSkippedKeyMismatch.

## Goals / Non-Goals

**Goals:**
- The invite panel of a private room ends as the invite panel of any room
  does, and every invitee left out is still named once.

**Non-Goals:**
- Any change to the order of the grant and the re-wrap, to the outcome
  `rewrapForInvitedMembers` answers, or to the pending-access marker.

## Decisions

1. **The panel closes once the requests of the invitation are answered,
   without awaiting the re-wrap.** The re-wrap goes on with the page's
   progress bar, as it already does when the panel is closed early, and its
   notices, the names of the people left out among them, become toasts
   when it ends. Alternative: keep the panel open with its loader until the
   re-wrap ends, then close. Rejected: the panel would sit on a loader for
   as long as the room has files, while the progress bar already shows the
   same work, and a closed page leaves the member pending either way, which
   the members list reads from the server.
2. **The refused invitees are named in a toast of their own when somebody
   was invited.** The texts of `notInvitedReasons` for the refusals of the
   server are toasted as warnings when the panel closes; when nobody was
   invited they stay above the list as today. Common:UsersInvited stays the
   re-wrap's own notice, shown when nobody was left out and every file key
   was wrapped, as today. Alternative: one toast listing every group. Rejected:
   each text is already a sentence of its own with its names.
3. **No reason is shown twice.** With no result screen the panels stop
   filtering the notices that carry `namesLeftOut`; the toasts of decision 2
   are not repeated by them, since the re-wrap names only those its own
   check left out and the requests name only those the server refused.

## Risks / Trade-offs

- [A toast can be missed where the screen stayed until closed] → the names
  that matter later are in the members list: a member left without files
  is marked pending access there, and an invitee left out is not a member,
  which the inviter sees in the list.
- [Several toasts after one invitation with many left out] → each reason is
  one toast with all its names, so at most three warnings and the success.

## Migration Plan

Client and SDK change together; no data. Rollback by revert.
