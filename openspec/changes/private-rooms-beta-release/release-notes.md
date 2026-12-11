# Private rooms (beta): release notes

Draft for the documentation team, written on 2026-11-03 from the main specs
and the open changes, revised on 2026-11-06 and 2026-11-16 after reads of the
server and checks of the release stand, and on 2026-12-04 after the external
links of private rooms were merged on both sides and a run on the stand
`tests.onlyoffice.io` (build 4.1.0.12665, Document Server 10.0.5.16).
Release: `release/v4.1.0`.

Handover to the documentation team: not yet recorded.

## What ships

- Private rooms: end-to-end encrypted rooms. Files are encrypted in the
  browser before upload, and only invited members who hold an encryption key
  can read them. The interface calls them encrypted rooms.
- An "Encrypted rooms" section in the left sidebar and an Encryption tab
  in the user profile. Neither carries a Beta badge since 2026-11-30
  (`private-rooms-remove-beta-badge`); the feature is still a beta.
- External links of a private room, of a folder and of a file of one, for
  people without an account (see "External links").

## Who sees it

- **SaaS:** every user. There is no switch during the beta.
- **Standalone:** every user while the E2E rooms app is on. An administrator
  switches the feature off and on with that app in the apps settings.
  While it is off:
  - the section, the app and the private room type are gone;
  - existing private rooms are not listed anywhere; nothing is deleted,
    and they are back when the app is switched on again;
  - users who already hold a key keep the Encryption tab.
- **Embedding:** an embedded client frame (the host library's Manager
  mode) shows private rooms only when the host sets `privateRooms` in the
  frame configuration; host library 2.2.0 passes the property to the frame,
  although its types do not declare it yet. The SDK's own private pages
  under `/sdk/private` open only from pages of the portal's own origin in
  this version.

## Before users start

- **A lost key and recovery phrase mean lost files.** Nobody can decrypt the
  files without the user's key, including administrators and support. Users
  must keep the recovery phrase shown when the key is created. A user who
  resets the key stays a member of the rooms but can open nothing that was
  encrypted for the old key.
- **External sign-in links.** On a server build before commit `3b9c527a6e`
  of 2026-11-04, saving an encryption key could remove the account's link
  to Google, SSO or another external sign-in provider
  (`private-rooms-server-hardening` 12.1). The server release that carries
  that commit keeps the links; a link lost before the fix is not restored.
  Users on an older server build should set a password before they create
  a key.
- **Backup and restore.** A portal backup does not include the file keys
  of private rooms, the users' key records or the key material of external
  links (`private-rooms-server-hardening`, decision 9). A portal restored
  from a backup keeps the encrypted files, but nobody can open them any
  more, and its external links open nothing. A key exported before the
  backup does not bring that access back. Decided on 2026-11-06: the
  loss is accepted for now. The backup, automatic backup and restore
  settings show the warning while private rooms are available on the
  portal, and the restore confirmation repeats it; keeping the keys in the
  backup is a later option.

## External links

- A member who may share creates a link to a private room, a folder or a
  file. The address carries the key of the link after `#`; the server never
  receives that part. Whoever has the whole address, and the password when
  the link has one, reads everything the link covers.
- A link gives the access to view only. A link to a room or a folder needs
  a password. A link to one file may go without a password and then has an
  end date, seven days by default.
- The password of a link is not shown to anybody and cannot be changed;
  another password takes a new link.
- A link stops while its room is in the archive and works again after the
  room is restored.
- An administrator turns external links of encrypted rooms off and on for
  the whole portal (Settings, Security, Access). While they are off no link
  can be created and the existing ones open nothing.
- A link may be limited to signed-in users of the portal.
- When a manager who knew the addresses of the links leaves the room, the
  links are not named and not revoked for the others
  (`private-rooms-departing-manager-links`, waits for the server).
- The SDK creates and shows no external links in this version.

## Known limitations of this version

From the SHALL NOT requirements of `private-rooms/encryption-core`:

- Removing a member does not re-encrypt the files. After removal, access ends
  because the server refuses it; content the member already downloaded or
  decrypted cannot be revoked.
- File names are encrypted, file extensions are not.
- Unlocked keys and passphrases are not synchronised between devices. On a
  new device the user enters the passphrase or the recovery phrase.
- Once a member's key is trusted on a device, that trust is not withdrawn.
  Each device keeps its own trust list; there is no key-transparency log.
- Each user has exactly one key.
- Cryptography runs in the page itself, not in a separate worker.
- The flags and the name length in the header of an encrypted file are not
  authenticated in this version. The file content cannot be changed without
  detection.

Outside the crypto core: room and folder names are not encrypted. The
server stores and indexes them in the clear and shows them to the room's
members; letters, pushes and the audit trail name a private room "Private
room" to everyone else, in the language of the reader since the server
commit `3a9ee0a2a4` of 2026-12-02.

What a private room and its files do not offer in this version, from
`private-rooms/file-operations` and `private-rooms/room-membership`:

- An encrypted file cannot be renamed. Its name is inside the encrypted
  file, so a new name means writing the file again; decided on 2026-11-16
  to leave it out of the beta. A folder can be renamed.
- No version history, no favourites, no conversion and no "download as"
  for an encrypted file. The download is offered twice: decrypted, and as
  stored. A folder is downloaded as a decrypted archive built in the
  browser; the SDK does not download folders.
- The editors open the Office Open XML formats and PDF only: the formats
  the Document Server marks as supported for encrypted files and opens
  without a conversion. A text file, a CSV, an OpenDocument file and the
  like are kept, downloaded and shared, but do not open in an editor.
  Images, video and sound open in the media viewer.
- Forms are not filled in a private room: a PDF form opens for editing.
  A private room is not a public room or a form-filling room.
- Groups and guests cannot be members. An invited person needs an
  encryption key first.
- A folder cannot be uploaded as a tree, and a folder cannot be moved or
  copied out of a private room. A file copied out of a private room is
  stored decrypted. Files are copied, not moved, between two private rooms.
- The search covers the names of the open folder only.
- No private room on third-party storage.

AI is not available in private rooms or on encrypted files: no AI chat in
the room or the section, no vectorization and no AI agents. The server has
no clear text to work with, and every AI path of the portal would carry it
through the portal. Kept by
decision of 2026-11-06; the options for a later integration are recorded
in `private-rooms-ai-integration`.

## Editors

- **Run of 2026-12-04 on `tests.onlyoffice.io`, Document Server 10.0.5.16:**
  a text document, a spreadsheet, a presentation and a PDF form were each
  created in a private room, edited, saved, closed and opened again for
  editing with the changes in place; the text document twice. Two members
  edited one spreadsheet at the same time. A visitor of an external link
  opened a text document for viewing. The earlier failure to reopen a saved
  document (error -82, seen on 10.0.3.19 and 10.0.3.40) did not come back
  in this run. The server part of `private-rooms-editor-contract` 6.2 is
  still open, so the beta gate item 0.6 is the owner's to close.
- **Document Server build:** the stand ran `10.0.3.19` on 2026-11-06,
  `10.0.3.40` on 2026-11-16 and `10.0.5.16` on 2026-12-04, each with the
  crypto add-on (beta gate item 0.1); the build of the standalone package
  is not named yet. On a Document Server build without the crypto add-on,
  private rooms cannot be created (the server answers 403 since `b562fc3fb1`)
  and encrypted files do not open in the editor (415). The backend team's
  check of 2026-11-05: among the images on its machine only the
  developer-edition `4testing-documentserver-de` 10.0.0.158 and 10.0.0.168
  carry the add-on; the Community images 10.0.0-2 and 10.0.0-169 and the
  published 9.x images do not. Which editions will ship it is an open
  question to the Document Server team.
- **Spreadsheets and presentations** (gate item 0.2, `private-rooms-editor-contract`
  4.7). DS-17 (a second session joining a held session with pending changes
  can fail to open) and DS-19 (a presentation reopened while its session is
  held can show that session's changes twice) were seen on build 10.0.2.5
  on 2026-10-30. The run of 2026-12-04 did not repeat those two cases.
- **Desktop application:** the editor inside the desktop application asks
  for the keys of a file through a route the server does not have
  (`private-rooms-remove-dead-api-calls` 2.0, waits for the desktop
  developer).

## Open at release time

Server (`private-rooms-server-hardening`): every backend task is merged
into `release/v4.1.0`, the translations of the "Private room" and "Private
folder" labels included (4.5). Open: the manual checks on a full stand
(10.2). Still decisions, not tasks: recovery of a lost key by an
organisation (stage 3 of the recovery key of
`private-rooms-recovery-key-recipient`; in the beta a lost passphrase
and recovery phrase cannot be made good by anybody), whether private rooms
are limited by edition (decision 1), and the keys in the backup (see
"Before users start").

Server (`private-rooms-server-followups`): merged into `release/v4.1.0`
with the external links (PR !778), the title of the section in the
language of the user included (2.3). Open: the answer whether the removal
of a member's share and of that member's file keys is applied together or
not at all (1.8), and the client mirrors that wait for it (3.8) or are not
written yet (3.13).

Document Server and editor (`private-rooms-editor-contract`):

- written sign-off of the editor contract by the Document Server team (1.6)
  and its answers to the open questions (1.2);
- the content of the editor configuration's encryption entry (10.6);
- the stable document address while a session exists (6.2) and the stand
  runs that follow it (6.6, 6.8), then the removal of the client lookup
  (6.9);
- the check of the capability probe on a Document Server without the
  add-on (2.6) and of media stored encrypted inside a document (4.10);
- which editions ship the crypto add-on (see "Editors").
