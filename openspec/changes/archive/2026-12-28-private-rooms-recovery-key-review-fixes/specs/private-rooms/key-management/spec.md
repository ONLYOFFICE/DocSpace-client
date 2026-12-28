## MODIFIED Requirements

### Requirement: Returned access is announced once
The system SHALL show in the client one notice (Common:RecoveryKeyAccessReturnedNotice) with the number of files, after it replaced entries issued by the organization by the user's own. A file SHALL NOT be counted in a second notice, on this device or on another. The client learns of returned access when a file opens with an issued entry: it SHALL NOT wait for an announcement of the server and SHALL NOT ask for one.

#### Scenario: Files returned and opened
- **WHEN** the user opens a room whose files were returned and their entries were replaced
- **THEN** one notice names their number

#### Scenario: Page opened again
- **WHEN** the user opens the same room again
- **THEN** no notice is shown

#### Scenario: Second recovery
- **WHEN** access is returned to the user again later
- **THEN** a notice names the files of that recovery

#### Scenario: Entries that could not be replaced
- **WHEN** the server let the user replace none of the issued entries that were opened
- **THEN** the files open and no notice is shown

#### Scenario: Recovery ends while the user's page is open
- **WHEN** an administrator returns access while the user has a private room open
- **THEN** nothing happens on the user's page until a file with an issued entry is read

#### Scenario: Files marked before the return
- **WHEN** the notice is shown while the open page holds files it marked as unreadable before the access was returned
- **THEN** these files are read again, and the open list shows the names of those that open

### Requirement: The tab names the people whose returned files rest on a former key
The system SHALL show to the portal owner and to recovery administrators of a portal with an active key the active users who hold entries issued with a former key (Common:OrganizationKeyIssuedTitle), each with the number of files and the action Common:RestoreAccess, which opens the recovery of that user as the accounts list does. The section SHALL be absent when there is none, and nothing SHALL be requested on a portal whose settings name no former key.

#### Scenario: After an ordinary change
- **WHEN** users hold entries issued with the former key
- **THEN** they are listed with Common:OrganizationKeyIssuedText, which says that these files open on the devices that trusted the former key

#### Scenario: After a change with known words
- **WHEN** the words of the former key may be known to others
- **THEN** Common:OrganizationKeyIssuedClosedText says for the whole list that some of these files may be closed and that returned access opens them, since the list names no key for a file

#### Scenario: Recovery of one of them
- **WHEN** a recovery of a listed user ended
- **THEN** the list is read again

#### Scenario: Former key never issued anything
- **WHEN** no active user holds such an entry
- **THEN** the section is not shown

#### Scenario: Profile that could not be read
- **WHEN** the profile of a listed user was not read and Common:RestoreAccess is pressed
- **THEN** the profile is read again; the recovery opens with it, or the error is shown and the action stays available
