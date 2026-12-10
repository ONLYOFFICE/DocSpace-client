# Spec Delta

## Purpose

Defines how the web client makes a knowledge base as a one-time copy of an existing room: where the action is offered,
what the user is told and asked before it starts, how its progress and result are shown, and what it deliberately
leaves out.

Out of scope: the Knowledge bases list and an opened base (change `ai-chat-agents-design`, `ai-knowledge-bases`);
creating an empty knowledge base in the AI rooms section; uploading and copying single files into a base
(`file-operations`).

Implementation: the room context-menu builders of the files store and of the context options store, the dialog under
`packages/client/src/components/dialogs`, the calls in `packages/shared/api/rooms`, the secondary operations progress.

## ADDED Requirements

### Requirement: Where the action is offered

A room's menu SHALL offer "Create knowledge base" exactly when the room carries the right to be a knowledge-base
source, as the server reports it with the room. The action SHALL appear in the room's context menu in the Rooms list,
in the header menu of an opened room and in the room's menu of the Info panel, next to Duplicate. The client SHALL NOT
work the right out from the room type or the user type on its own.

#### Scenario: A room admin on a Custom room

- **WHEN** a room admin opens the menu of a Custom room that carries the right
- **THEN** the menu offers "Create knowledge base" next to Duplicate

#### Scenario: The right is absent

- **WHEN** a user opens the menu of a room that does not carry the right
- **THEN** the menu holds no "Create knowledge base" item and is otherwise unchanged

#### Scenario: Header and Info panel

- **WHEN** a room admin opens a Collaboration room that carries the right and opens its header menu, then its menu in the Info panel
- **THEN** both menus offer "Create knowledge base"

### Requirement: Rooms that are never a source

The action SHALL NOT be offered for a private room, a room kept in a third-party storage, an archived room, a room
template, or a room of the AI rooms section, whatever the user's rights. For these rooms the client SHALL NOT call the
summary or the creation operation.

#### Scenario: A private room

- **WHEN** the owner of a private room opens its menu
- **THEN** no "Create knowledge base" item is shown

#### Scenario: A knowledge base

- **WHEN** a room admin opens the menu of a knowledge base
- **THEN** no "Create knowledge base" item is shown, and Duplicate stays as it is

#### Scenario: An archived room

- **WHEN** a room admin opens the menu of a room in the Archive
- **THEN** no "Create knowledge base" item is shown

### Requirement: Summary before the start

Choosing the action SHALL open a side panel that reads the summary of the room and names its files in two groups:
"Will be copied", closed at first, and "Will not be copied", open at first, each file there with its reason. It SHALL
show no file sizes, and each group SHALL count the server's totals, not the listed files. While the summary loads, the
confirm button SHALL be disabled. Nothing SHALL be created before the user confirms.

#### Scenario: A mixed room

- **WHEN** a room admin chooses the action on a room with 40 indexable files, 6 files of an unsupported format and 1 file over the size limit
- **THEN** the panel shows "Will be copied" with 40 files, closed, and "Will not be copied" with 7 files, open, 6 of them marked "Format not supported" and 1 "File too large"

#### Scenario: Opening the files that will be copied

- **WHEN** the user opens "Will be copied"
- **THEN** it lists the 40 files by name, without a reason

#### Scenario: A long list

- **WHEN** 105 files are left out
- **THEN** "Will not be copied" lists 100 of them and a "Show more" that lists the other 5

#### Scenario: More files than the summary lists

- **WHEN** a room has 2500 indexable files and 1235 left out, and the summary lists only its first 1000 files, all of them left out
- **THEN** "Will be copied" shows with 2500 files (`eligibleCount`) though none of them is listed, and "Will not be copied" with 1235 (the sum of `skipped`), listing the 1000 files the summary named

#### Scenario: Loading the summary

- **WHEN** the summary has not been read yet
- **THEN** the panel shows a loader and its confirm button is disabled

#### Scenario: Closing the dialog

- **WHEN** the user closes the dialog without confirming
- **THEN** no knowledge base is created and no file is copied

#### Scenario: The summary cannot be read

- **WHEN** the summary request fails
- **THEN** the dialog shows the error, its confirm button stays disabled, and nothing is created

### Requirement: Name of the new knowledge base

The dialog SHALL hold a name field prefilled with the name of the source room, which the user MAY change. The confirm
button SHALL be disabled while the name is blank. The name SHALL follow the rules of a room name.

#### Scenario: Default name

- **WHEN** the dialog opens for the room "Contracts 2026"
- **THEN** the name field reads "Contracts 2026"

#### Scenario: Blank name

- **WHEN** the user clears the name field
- **THEN** the confirm button is disabled

### Requirement: Nothing suitable to copy

When the summary reports no file that will be copied, the dialog SHALL say so, list the files left out with their
reasons, and keep the confirm button disabled. The client SHALL NOT create an empty knowledge base through this action.

#### Scenario: Only images

- **WHEN** the user chooses the action on a room that holds 12 images and nothing else
- **THEN** the dialog says that the room has no files a knowledge base can take, lists 12 files under "Will not be copied" marked "Format not supported", shows no "Will be copied", and cannot be confirmed

#### Scenario: An empty room

- **WHEN** the user chooses the action on a room with no files
- **THEN** the dialog says that the room has no files a knowledge base can take and cannot be confirmed

### Requirement: The preparation is paid

The dialog SHALL tell the user, before the start, that preparing files for a knowledge base is paid like the other AI
features of the portal, without naming AI credits or who is charged: a portal paying from its wallet and one using its
own AI provider key read the same text. The notice SHALL be shown whenever at least one file will be copied.

#### Scenario: Files to copy

- **WHEN** the summary reports 40 files to copy
- **THEN** the dialog shows that the preparation is paid

### Requirement: Confirmation for a protected room

When the summary marks the room as protected (a watermark, a download restriction, or a Virtual Data Room), the dialog
SHALL say that the knowledge base does not keep that protection and that everyone with access to the base, and every
agent it is linked to, can read the copied content. It SHALL require the user to tick an explicit confirmation, and
the confirm button MUST stay disabled until it is ticked. The creation request SHALL carry that confirmation.

#### Scenario: A Virtual Data Room

- **WHEN** a room admin chooses the action on a Virtual Data Room with files to copy
- **THEN** the dialog shows the protection notice with an unticked confirmation and a disabled confirm button

#### Scenario: Confirmation ticked

- **WHEN** the user ticks the confirmation and the name is not blank
- **THEN** the confirm button is enabled

#### Scenario: A room without protection

- **WHEN** the summary does not mark the room as protected
- **THEN** no protection notice and no confirmation are shown

### Requirement: Progress of the operation

Confirming SHALL start the server operation, close the dialog and show the operation in the operations progress with
its percentage until it ends. The client SHALL read the progress from the status of the operation and SHALL NOT start
a second operation of this kind for the same user while one is running.

#### Scenario: Running

- **WHEN** the user confirms and the server reports 35 percent
- **THEN** the operations progress shows the creation of the knowledge base at 35 percent

#### Scenario: A second start

- **WHEN** the user chooses the action again while their operation is still running
- **THEN** the client does not start another one and tells the user that the knowledge base is still being created

### Requirement: An operation started somewhere else

The server keeps one operation of this kind for an account and answers a start with the running one, starting nothing.
The client SHALL read the status before a start. When the account's operation is still running and the server answers
the start with it, the client SHALL tell the user that a knowledge base is still being created, SHALL follow that
operation, and SHALL NOT report the base asked for as created.

#### Scenario: An operation started in another tab

- **WHEN** the user confirms the dialog for the room "Contracts" while their operation started in another tab is still running
- **THEN** the client says that a knowledge base is still being created, the operations progress shows that operation, and its result names the base that operation made

#### Scenario: A record left behind

- **WHEN** the status read before the start shows an unfinished operation that had made its room, and the server answers the start with an operation that has no room yet
- **THEN** the client follows the answer as the operation asked for

### Requirement: An operation found on load

When the client has loaded for a DocSpace admin or a room admin on a paid portal with AI services on, it SHALL read the status of the account's operation
and, when one is still running, SHALL show it in the operations progress and follow it to its end as an operation
started in this tab. An operation that has already ended SHALL NOT be reported again. An answer that is not a record
of the operation SHALL be taken as no operation.

#### Scenario: The page is loaded again

- **WHEN** the user reloads the page while their operation is at 45 percent
- **THEN** the operations progress shows the creation of the knowledge base, and the result is shown when it ends

#### Scenario: Nothing is running

- **WHEN** the client loads and the account has no operation, or one that has ended
- **THEN** nothing is shown

#### Scenario: AI services off or the portal unpaid

- **WHEN** the client loads on a portal with AI services off, or on an unpaid portal
- **THEN** the status is not read

#### Scenario: An answer that is not a record

- **WHEN** the status request is answered with a page or another body that is not the record of an operation
- **THEN** nothing is shown, and a start is not refused because of it

### Requirement: An operation that went silent

The client SHALL stop following an operation whose status has not changed for ten minutes and SHALL report it as
failed. The server takes such a record as left behind and lets the next start replace it.

#### Scenario: No change for ten minutes

- **WHEN** the status of a running operation stays the same for ten minutes
- **THEN** the operations progress shows an error and the user can start again

### Requirement: A lost answer about the progress

A read of the status that fails SHALL NOT end the following of the operation by itself. The client SHALL report the
operation as failed only after three reads in a row have failed.

#### Scenario: One answer about the progress is lost

- **WHEN** a read of the status fails once while the operation is running, and the next read succeeds
- **THEN** the operations progress goes on showing the operation and no error is shown

#### Scenario: The status cannot be read

- **WHEN** three reads of the status in a row fail
- **THEN** the operations progress shows the error and no knowledge base is opened

### Requirement: Result of the operation

When the operation ends without an error the client SHALL show `Files:KnowledgeBaseFromRoomCreated` with the name of
the new knowledge base and SHALL refresh the count of AI rooms used by the tariff. The client SHALL NOT navigate: the
name in the message SHALL be a link that opens the base in the AI rooms section. When the operation reports files
that were not copied, the message SHALL be `Files:KnowledgeBaseCreatedFilesSkipped` with their number.

#### Scenario: All files copied

- **WHEN** the operation ends and reports 40 copied files and none skipped
- **THEN** the success message names the knowledge base and the user stays where they are

#### Scenario: Opening the base

- **WHEN** the user follows the name of the knowledge base in the message
- **THEN** the knowledge base opens under the AI rooms section

#### Scenario: Some files skipped

- **WHEN** the operation ends for a room of 40 suitable files and 7 the summary left out, and the copy of 2 files failed
- **THEN** the message names the knowledge base and says that 9 files were not copied

#### Scenario: A base this tab did not name

- **WHEN** an operation that was started in another tab or found on load ends
- **THEN** the message carries the name read from the new knowledge base

### Requirement: Files counted as not copied

The server counts as not copied every file of the room that the summary leaves out and every file whose copy failed,
so the plain message SHALL be shown only for a room where each file was copied.

#### Scenario: A room with files of an unsupported format

- **WHEN** the operation ends for a room where every suitable file was copied and 3 files were left out for their format
- **THEN** the message says that 3 files were not copied

### Requirement: A failed operation

When the start is refused or the operation ends with an error, the client SHALL show the error the server gave, SHALL
NOT navigate, and SHALL leave the user in the place they were. A refusal for the tariff limit of AI rooms SHALL be
shown as that limit.

#### Scenario: Tariff limit reached

- **WHEN** the start is refused because the portal reached its limit of AI rooms
- **THEN** the client shows the limit message and creates nothing

#### Scenario: The operation fails midway

- **WHEN** the operation ends with an error after the start
- **THEN** the operations progress shows the error and no knowledge base is opened

### Requirement: A start refused while indexing is off

The server refuses a start for a missing right and for indexing that is turned off with the same answer. On that
refusal the client SHALL read the portal's AI configuration again and, when it reports indexing as off, SHALL show
`Common:KnowledgeRoomCreationNeedsVectorizationAdmin` to a DocSpace admin and
`Common:KnowledgeRoomCreationNeedsVectorizationUser` to others instead of the server's text.

#### Scenario: Indexing turned off meanwhile

- **WHEN** indexing was turned off after the menu was opened, the start is refused, and the AI configuration read again reports indexing as off
- **THEN** a room admin sees the text of `Common:KnowledgeRoomCreationNeedsVectorizationUser` and stays in the room

#### Scenario: The right was taken away meanwhile

- **WHEN** the start is refused and the AI configuration read again reports indexing as on
- **THEN** the client shows the error the server gave and creates nothing

### Requirement: The copy is a one-time snapshot

The client SHALL present the result as an independent knowledge base. It SHALL NOT show a link between the base and
its source room, SHALL NOT offer to update the base from the room, and SHALL NOT change the source room in any way.

#### Scenario: The source room afterwards

- **WHEN** the operation has ended
- **THEN** the source room holds the same files, folders, members and settings as before

#### Scenario: A file added later

- **WHEN** a file is added to the source room after the knowledge base was made
- **THEN** the knowledge base does not get it and the client offers no action to bring it over

### Requirement: What is not carried over

The action SHALL NOT offer to carry over the members, the links, the logo, the tags, the quota or the settings of the
source room, and SHALL NOT offer to pick single files or folders, to keep the folder structure, or to link the new
base to an agent. The new knowledge base SHALL have its creator as its only member.

#### Scenario: A room with members and a link

- **WHEN** a knowledge base is made from a Public room with five members and an external link
- **THEN** the new base lists only its creator as a member and has no link

#### Scenario: Files in folders

- **WHEN** a knowledge base is made from a room whose files sit in nested folders
- **THEN** the opened base lists the copied files in its root with no folders
