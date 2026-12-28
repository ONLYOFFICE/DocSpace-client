## MODIFIED Requirements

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

#### Scenario: Another person chosen before the profile was read
- **WHEN** Common:RestoreAccess is pressed for one user, whose profile is still being read, and then for another
- **THEN** the recovery opens for the user pressed last; the late answer for the first one, a profile or an error, changes nothing, whether that recovery is open or closed by then
