# file-operations Specification

## Purpose

Defines how the web client creates, uploads, moves, copies, duplicates, restores, deletes and downloads files and
folders, how it settles a name clash, how long-running operations are shown, and the smaller file actions: rename,
lock, versions and marking as read.

Server counterpart: `../server/openspec/specs/file-operations` (what each operation accepts, its limits and results).
Operations called: `createFolder`, `createFile`, `renameFolder`, `updateFile`, `checkUpload`,
`createUploadSessionInFolder`, `uploadAsyncSession`, `finalizeSession`, `checkMoveOrCopyBatchItems`,
`moveBatchItems`, `copyBatchItems`, `duplicateBatchItems`, `deleteBatchItems`, `deleteFile`, `deleteFolder`,
`emptyTrash`, `getTrashFolder`, `bulkDownload`, `getOperationStatuses`, `terminateTasks`, `startFileConversion`,
`lockFile`, `getFileVersionInfo`, `changeVersionHistory`, `updateFileComment`, `restoreFileVersion` (from the editor
only; the version history restores a version through `updateFile` with `lastVersion`), `deleteFileVersions`,
`markAsRead`.

Out of scope: which actions an entry's menu offers to which user (`room-role-permissions`, `user-type-permissions`);
the list, selection and drag gestures (`files-navigation`); opening and creating documents in the editor
(`editor-integration`); the file settings that change these flows, such as storing originals or the delete
confirmation switch (`files-settings`); encrypted files (`private-rooms/file-operations`); the AI rooms (change
`ai-chat-agents-design`).

Implementation: `packages/client/src/store/uploadDataStore`, `packages/client/src/store/filesActionsStore`, the
context options store, `packages/client/src/components/GlobalEvents/CreateEvent.js`,
`packages/client/src/components/FilesSelector`, `packages/client/src/components/dialogs/{DeleteDialog,ConflictResolveDialog}`,
`packages/shared/dialogs/{conflict-resolve,download-dialog}`, `packages/client/src/components/panels/{UploadPanel,ConversionPanel}`,
`packages/client/src/pages/VersionHistory`.

## Requirements

### Requirement: Creating a folder

Creating a folder SHALL ask for its name in the open folder and create it there; an empty name SHALL be replaced by the
default name. A failure SHALL be shown as an error toast, and a refusal for an unpaid portal SHALL bring the portal into
its unpaid state.

#### Scenario: Empty name

- **WHEN** a user confirms the new folder dialog with an empty name
- **THEN** the folder is created with the default name

### Requirement: Creating a document

Creating a document, spreadsheet, presentation or PDF form SHALL ask for its name, use the default title for an empty
one, and open the editor's create page with the open folder and the chosen name, in a new tab when the user opens
files in a new tab. A Markdown file SHALL be created in the folder and opened in the Markdown plugin when it is
enabled, otherwise in the editor's viewer.

#### Scenario: New document

- **WHEN** a user creates a document named "Report"
- **THEN** the editor's create page opens for "Report.docx" in the open folder

### Requirement: Renaming

Renaming a file or folder SHALL save the new title and keep the renamed entry selected.

#### Scenario: Rename a file

- **WHEN** a user renames a file
- **THEN** the list shows the new title and the file stays selected

### Requirement: Uploading files and folders

Uploading SHALL send every file through an upload session in parts and finalize it, running at most the portal's
allowed number of sessions at a time and starting the next queued file as soon as one finishes. The upload panel SHALL
show each file's progress, and a completed upload SHALL refresh the open folder once.

#### Scenario: Four files

- **WHEN** a user drops four files and the portal allows two parallel uploads
- **THEN** no more than two sessions run at a time and all four files are uploaded

#### Scenario: All files uploaded

- **WHEN** the last file of a batch is uploaded without errors
- **THEN** a single success toast is shown and the folder is refreshed once

### Requirement: Name clashes on upload

Before uploading, the client SHALL ask the server which names already exist in the target folder. When some do, the
conflict dialog SHALL offer to overwrite, to keep both or to skip; otherwise the upload SHALL start directly.

#### Scenario: Existing name

- **WHEN** a user uploads a file whose name exists in the folder
- **THEN** the conflict dialog opens before any session starts

### Requirement: Cancelling an upload

Cancelling SHALL stop the queued files and abort the parts in flight, drop the cancelled files from the panel, announce
the cancellation in the progress bar and then in a toast, and hide the panel when nothing is left. A file whose
session finished despite the cancel SHALL be shown as uploaded.

#### Scenario: Cancel all

- **WHEN** a user cancels an upload of several files
- **THEN** no further session starts and the panel reports the cancellation

#### Scenario: Finalize completes after cancel

- **WHEN** the server finalizes a file after its cancellation
- **THEN** the file is shown as uploaded and not as failed

### Requirement: Upload errors and retry

A file that fails SHALL be marked failed while the rest continue. One error SHALL be toasted as is; several SHALL be
summed up in one toast; a quota error SHALL win with the uploaded and total counts; a password-protected file SHALL get
its own warning. Retry SHALL re-upload a failed file, or only finalize again when its parts were all stored, and a quota
retry SHALL re-upload exactly the files that failed for quota.

#### Scenario: Only finalize failed

- **WHEN** every part of a file was stored and only the finalize failed, and the user retries
- **THEN** the client finalizes the stored session instead of uploading again

#### Scenario: Quota exceeded

- **WHEN** some files fail because the storage quota is exceeded
- **THEN** the toast reports the quota with how many files were uploaded of the total, as the summary of the upload
  panel counts them, and closes once the panel is opened

### Requirement: Failed files in the upload panel

Without errors the upload panel SHALL be a plain list of files. Opened after an error, it SHALL start with a summary and
the failed files grouped by reason: password required, not enough storage, other failures, file is too large. A group
SHALL be retried or skipped as a whole, except that each protected file takes its own password; a retried file SHALL
stay in its group until it is done. An error while the list is open SHALL leave the list in place, with a way back to
the groups and one toast.

#### Scenario: Panel opened after an error

- **WHEN** some files of an upload failed and the user opens the panel
- **THEN** it shows how many files were uploaded and the failed ones by reason, not mixed into the list

#### Scenario: Stored file whose conversion failed

- **WHEN** a file is stored on the portal and only its conversion failed, for a password or for another reason
- **THEN** it is counted in its group only, and neither among the uploaded files of the summary nor among the not uploaded

#### Scenario: File over the size limit

- **WHEN** the server refuses a file for quota and the file is larger than the `file_size` limit in the portal quota that
  the user receives
- **THEN** it goes to its own group with the limit and no retry, and the rest of the queue keeps uploading

#### Scenario: Error while the list is open

- **WHEN** a file fails while the user looks at the list
- **THEN** the list stays, a Back button appears and one toast counts the files that need attention

#### Scenario: Upload cancelled during a retry

- **WHEN** the user cancels the upload while failed files are being retried
- **THEN** the retry stops, also for the files that only wait to be finalized, and those files return to their groups with
  the errors they had before it

#### Scenario: Password being checked

- **WHEN** the user sends the password of a protected file
- **THEN** the summary and the header stay as they are, and only a right password adds the file to the uploaded ones

#### Scenario: Conversion failed for another reason

- **WHEN** the check of a password ends with an error that is not about the password
- **THEN** the file stays in its group with the typed password and that error, not with "Incorrect password"

#### Scenario: Password accepted

- **WHEN** the password of a protected file is accepted and other files of the group remain
- **THEN** its row collapses smoothly instead of vanishing at once, so the rows below do not jump

#### Scenario: Upload finished without errors left

- **WHEN** the upload is over and no failed file is left
- **THEN** the title of the panel no longer says that files are being uploaded

#### Scenario: Hint of the progress button during the upload

- **WHEN** files have failed while others are still being uploaded or retried
- **THEN** the hint shows the percent and, on its own line, how many files are failed at that moment, retried files left
  out

#### Scenario: Hint of the progress button after the upload

- **WHEN** the upload is over, with or without failed files, and the user points at the progress button
- **THEN** the hint has no upload percent, also after the failed files are skipped

#### Scenario: Last error skipped

- **WHEN** the user skips or successfully retries the last failed files
- **THEN** the panel shows the plain list again, or closes when no file is left

### Requirement: Conversion offered on upload

When uploaded files can be converted to an editable format, the client SHALL ask before converting, unless the user
chose not to be asked, in which case it SHALL convert at once. Conversion progress SHALL be shown, and a failed or
password-protected conversion SHALL be retryable for that file.

#### Scenario: Confirmation suppressed

- **WHEN** a user who turned off the conversion question uploads a convertible file
- **THEN** the file is converted without a dialog

### Requirement: What the conversion question names

The question SHALL be a side panel that lists the files to convert under `ConvertDialog:ConversionListMessage`, laid
out as the "Download as" panel: each file with its icon, its name and the format it becomes. A type with several
files SHALL be folded under a heading with that format, opened by a click. When the upload also holds files that need
no conversion, the panel SHALL say they keep their formats (`ConvertDialog:ConversionOtherFilesNote`).

#### Scenario: One file to convert next to a PDF

- **WHEN** a user uploads "Contract.doc" and "Scan.pdf"
- **THEN** the panel shows the row "Contract.doc" with ".docx", and says the other files keep their formats

#### Scenario: Many files to convert

- **WHEN** a user uploads two `.doc` files, a `.rtf`, a `.xls` and a `.ppt`
- **THEN** the panel shows a folded "Documents" heading with ".docx", and the rows of the `.xls` and the `.ppt`
  with ".xlsx" and ".pptx"

### Requirement: What the conversion question offers

The panel SHALL offer two actions only: Continue converts the files and Close cancels their upload. It SHALL change no
setting: whether a copy in the original format is kept follows the user's file settings, and the panel offers no way
to stop being asked.

#### Scenario: Continue with the copy setting on

- **WHEN** a user whose settings keep the original format presses Continue
- **THEN** the files are converted and their originals are kept, with no checkbox shown in the panel

### Requirement: Moving and copying

Move and Copy SHALL open the folder selector, check the chosen destination for name clashes and settle them in the
conflict dialog, then run the operation with its progress shown. A Form filling room SHALL accept only PDF forms and
SHALL say so for any other selection. The open folder SHALL be refreshed afterwards.

#### Scenario: Copy with a clash

- **WHEN** a user copies a file to a folder that holds a file of the same name
- **THEN** the conflict dialog asks whether to overwrite, keep both or skip before the copy runs

#### Scenario: Document into a Form filling room

- **WHEN** a user picks a Form filling room as the destination of a document that is not a PDF form
- **THEN** the selector says that only PDF forms can be moved there

### Requirement: The conflict dialog

The conflict dialog SHALL name what clashes (files, folders or both) and offer Overwrite (merge for folders), Keep both
and Skip, preselecting Overwrite. Where overwriting is not possible it SHALL offer only Keep both, preselected, and
Skip. Cancel SHALL abandon the operation.

#### Scenario: Overwrite not possible

- **WHEN** the dialog opens for a case that cannot overwrite
- **THEN** Overwrite is not offered and Keep both is selected

### Requirement: Duplicating

Duplicate SHALL create a copy of the selected files and folders next to them and show its progress.

#### Scenario: Duplicate a file

- **WHEN** a user duplicates a file
- **THEN** the duplicate operation runs and its copy appears in the folder

### Requirement: Moving to the Trash

Deleting outside the Trash SHALL move the items to the Trash after confirmation. The dialog SHALL say that the item
goes to the Trash and can be restored for 30 days, and offer "Don't ask again", whose hint points to My profile → File
management. Confirming with it ticked SHALL turn the confirmation off; cancelling SHALL change nothing. With the
confirmation off, Delete SHALL run at once.

#### Scenario: Dialog text

- **WHEN** a user presses Delete on a file in My documents
- **THEN** the dialog says the file will be moved to Trash and can be restored for 30 days

#### Scenario: Don't ask again

- **WHEN** the user confirms with "Don't ask again" ticked and later deletes another file
- **THEN** the second file is deleted without the dialog

#### Scenario: Cancel with the box ticked

- **WHEN** the user ticks "Don't ask again" and cancels
- **THEN** the setting is not changed and the next Delete asks again

### Requirement: The delete dialog counts what is deleted

The delete dialog SHALL name and count only the items the user has the right to delete, whether they are files,
folders, websites of a knowledge base or rooms: the others are left in place.

#### Scenario: Selection with items the user cannot delete

- **WHEN** a user deletes ten selected files and has the right to delete three of them
- **THEN** the dialog says that three files will be moved to Trash

### Requirement: Deleting for good

Deleting in the Trash, or where entries do not go to the Trash, SHALL warn that the deletion is permanent and name the
item or count the items. Emptying the Trash SHALL clear the Trash of the section being viewed, or the whole Trash when
the view has no section, with its progress shown.

#### Scenario: Several items

- **WHEN** a user deletes three items for good
- **THEN** the dialog uses the plural permanent wording

#### Scenario: Empty the Trash of a section

- **WHEN** a user empties the Trash while viewing the Trash of one section
- **THEN** only that section's Trash is cleared

### Requirement: Restoring from the Trash

Restore SHALL open the folder selector so that the user picks where the items return, and Restore all SHALL do the same
for every item of the Trash.

#### Scenario: Restore one file

- **WHEN** a user chooses Restore for a file in the Trash
- **THEN** the folder selector opens to pick its destination

### Requirement: Operation progress

Long-running operations (move, copy, duplicate, delete, empty Trash, download, mark as read) SHALL show their progress
until the server reports them finished. After a deletion the toast SHALL link to the Trash of the section the items came
from; after a move it SHALL link to the destination folder. When the user stops a deletion, the list SHALL be reloaded
instead of pruned.

#### Scenario: Deletion toast

- **WHEN** a deletion from Rooms completes
- **THEN** the toast's link opens the Trash of Rooms

### Requirement: Downloading

Downloading one file SHALL open its download address. Downloading several items or a folder SHALL build an archive on
the server with its progress shown and then download it. Download as SHALL let the user pick a format per file type and
ask for the passwords of protected files, keeping Continue disabled until each is given or the file is left out.

#### Scenario: One file

- **WHEN** a user downloads a single file
- **THEN** the browser receives the file's address

#### Scenario: Protected file in Download as

- **WHEN** a password-protected file is chosen for conversion and its password field is empty
- **THEN** Continue stays disabled

### Requirement: Locking a file

Lock and Unlock SHALL set and clear the lock of a file for the users who may lock it.

#### Scenario: Lock

- **WHEN** a user locks a file
- **THEN** the file is shown as locked

### Requirement: Versions of a file

The version history SHALL list the versions of a file with their authors, dates and comments, and SHALL let users with
the right restore a version, edit a version's comment and delete versions. The file's menu SHALL let them close the
current revision as a version (`Files:FinalizeVersion`).

#### Scenario: Restore a version

- **WHEN** a user restores an earlier version
- **THEN** a new version with that content becomes the current one

### Requirement: Marking as read

Mark as read SHALL clear the new marks of the selected entries and show its progress.

#### Scenario: Room with new files

- **WHEN** a user marks a room with new files as read
- **THEN** the mark-as-read operation runs with its progress shown

### Requirement: Retry of a document creation from a protected file

When a document is created from a password-protected file in a third-party folder, a retry after entering the password
SHALL create it in the same third-party folder.

#### Scenario: Third-party folder

- **WHEN** the creation asks for the source's password and the user enters it
- **THEN** the retry targets the same third-party folder
