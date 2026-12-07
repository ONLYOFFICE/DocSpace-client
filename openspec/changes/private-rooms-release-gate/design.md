# Design

## Context

See proposal.md. After `private-rooms-beta-release`:
- the browser-local opt-in is gone and the Private section is shown to every
  user;
- the E2E rooms app is the only switch, on standalone portals; SaaS has none;
- two surfaces carry the beta label: the Private sidebar item
  (`packages/client/src/components/ClientArticleSidebar`) and the Keys
  management tab (`packages/client/src/pages/Profile/Section/Body/index.tsx`,
  through the tab's `badge` slot).

Both show the shared Beta badge with the title Common:PrivateRoomsBetaTitle
and the text Common:PrivateRoomsBetaDescription. The release-specific work
left here is the portal setting, removing that label and publishing the
documents. The prerequisites are evidence from other changes, from the server
and from the Document Server team.

History: until 2026-11-03 this change carried the server setting and the
removal of the browser opt-in. The first revision moved both to
`private-rooms-beta-release`. The owner then shipped the beta without a
setting, because none would reach the release, and the setting came back
here. The removal of the browser opt-in stays with the beta.

The stashed `V1_RELEASE_PROGRESS.md` ("Final QA before B2B announce") and
`SDK_PRIVATE_PLAN.md` §19 ("Acceptance criteria before GA") are the only
release checklists the feature ever had. Both are unticked for the pentest,
accessibility and backend items, and are folded into the prerequisites in
proposal.md.

## Goals / Non-Goals

**Goals:**
- The prerequisites of general availability are visible as unchecked tasks
  until done.
- One switch an administrator controls, on SaaS and standalone alike.
- No beta label is left once they hold.

**Non-Goals:**
- Changing any private-room behaviour.

## Decisions

1. **The beta label goes in one commit.** The two surfaces share
   Common:PrivateRoomsBetaTitle and Common:PrivateRoomsBetaDescription, and
   the locale tests refuse an English key that no code uses. So the badges
   and the keys are removed together, in every language.
   - *Alternative:* remove them surface by surface.
   - *Why not:* every step but the last would leave the keys half-used, and the last step would carry the locale deletion anyway.

2. **The release documents stay in this change.** The beta has its own notes
   (`private-rooms-beta-release` 5.1). The general-availability notes replace
   them, list every accepted limitation, and drop the beta-only known issues
   that the prerequisites closed.

3. **The setting is the E2E rooms app (decided by the owner on
   2026-11-23).** The backend team offered the state of the app in place of
   a new setting, and since `private-rooms-server-followups` 2.5 the server
   closes private rooms by it on every installation. The client follows the
   app on every portal (`private-rooms-server-followups` 3.6) and the SDK
   private pages do the same (task 5.4), so no settings field, store getter
   or settings mock is added. Until the state of the app is read the section
   counts as available, as during the beta.
   - *Alternative:* a setting of its own on top of the app, as this decision
     read until 2026-11-23.
   - *Why not:* two switches for one feature, and the server would have to
     keep both in step.

4. **The keys routes keep the guard of the beta.** It already renders the page
   while the section is available or the user holds a key; reading the
   setting changes only what "available" means.
5. **A stored upload whose entry and whose deletion both fail is an accepted
   limitation (decided by the owner on 2026-12-04).** Criterion 1.19 asked
   that no failure leave an encrypted file on the server without the access
   entry of its uploader. `private-rooms-upload-orphan-file` (archived
   2026-11-11) closes every path but one: when the write of the entry fails
   after its retries and the deletion of the stored file fails as well, the
   file stays listed with Common:EncryptionUploadWrapFailed, which asks the
   user to remove it and upload again. That is the behaviour the main spec
   requires (`private-rooms/file-operations`, "A stored upload without the
   uploader's entry is not kept", scenario "Deletion fails"), so the
   criterion is met as that requirement states it, not as a guarantee that
   holds through two failures in a row. Nobody can decrypt the file that
   stays, and its uploader is told. Alternatives: a retry of the deletion
   from the device at the next visit of the room, not taken, since it
   covers only a user who returns on the same device and adds state kept
   on the device; a removal by the server of a stored encrypted file that
   has no entry of its uploader, which would also cover files orphaned
   earlier and is a wish for the backend, not a condition of the release.
   The release notes of task 3.2 list the limitation.

## Risks / Trade-offs

- **Prerequisite changes are archived but regressions are found later.** →
  The portal setting is the kill switch. Turning it off hides the feature;
  nothing is deleted.
- **The badge removal changes the sidebar screenshots once more.** →
  Regenerate them in the same task as the E2E update, and announce it to the
  teams that merge into the release branch.
- **The setting's default hides the section on upgraded portals.** → Proposal
  decision 3, taken with product and the server team before the setting
  lands.
- **A Document Server build changes the encrypted-editing contract
  unnoticed.** The client and doceditor E2E suites replace the Document
  Server's `api.js` with a stub that records the configuration, so they
  prove what the client hands over, not that a Document Server accepts it.
  → Proposal prerequisite 10 runs the editor check on a stand for every
  build adopted; the contract version in the configuration lets a Document
  Server that checks it refuse the file instead of opening it wrong
  (`private-rooms-editor-contract` decision 5, its sign-off in task 1.6).

## Migration Plan

1. Tick the gate criteria as their evidence arrives.
2. Once the server setting has merged, read its JSON name in `../server`
   through CodeGraph, add it to the settings type and the MSW handler, then
   land the client and SDK reads and the administrator control.
3. Remove the beta label, its texts and its E2E assertions in tasks 2.1 and
   2.2, committed on the release branch.
4. Publish the release notes and the compliance pack.
5. Rollback: revert those commits, which brings the beta label back. The
   setting does nothing without the client reads.

## Open Questions

- Proposal decision 2: whether frames and the SDK keep the host opt-in at
  general availability. Owner: feature owner. If they drop it, this change
  gains a feature-gating delta and a task for the SDK opt-in helpers.
