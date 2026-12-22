## MODIFIED Requirements

### Requirement: The question that closes key setup names key setup
The system SHALL title the confirmation asked when key setup is closed with Common:KeySetupDiscardTitle and SHALL label its confirming action Common:KeySetupDiscardConfirm. The other key dialogs SHALL keep Common:UnsavedChanges and SHALL label the confirming action Common:CloseButton.

#### Scenario: Closed on the recovery phrase step
- **WHEN** the user closes key setup while the recovery phrase is shown
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle, carries Common:KeySetupDiscardRecovery and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Closed on the passphrase step with typed input
- **WHEN** the user closes key setup on the passphrase step after typing
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Passphrase change dialog
- **WHEN** the user closes the passphrase change dialog after typing
- **THEN** the confirmation is titled Common:UnsavedChanges and is confirmed with Common:CloseButton

### Requirement: Key state is shown in the header of a private room
The system SHALL show in the header of a private room, and of a folder inside one, an indicator of the state of the user's key with a text, Common:KeyUnlocked or Common:KeyLocked. The state SHALL NOT be told by colour alone. When the header is too narrow for the text, the indicator SHALL show its icon only and SHALL keep the text as its accessible name and its tooltip; the indicator SHALL NOT be cut by the edge of the header. The indicator SHALL NOT be shown to a user without a key or while the key list is not known.

#### Scenario: Unlocked key
- **WHEN** a user with an unlocked key opens a private room
- **THEN** the header shows the indicator with Common:KeyUnlocked

#### Scenario: Key locks while the room is open
- **WHEN** the key is locked by the idle timeout or by Common:LockNow while the room is open
- **THEN** the indicator shows Common:KeyLocked without a page reload

#### Scenario: Narrow header
- **WHEN** a private room is open in a header too narrow for the text of the indicator, as with the Info panel open on a small screen
- **THEN** the indicator shows its icon only, whole, with Common:KeyLocked or Common:KeyUnlocked as its accessible name and tooltip, and the navigation button truncates its label

#### Scenario: User without a key
- **WHEN** a user whose key list holds no key, or is not known, opens a private room
- **THEN** no indicator is shown

#### Scenario: Room that is not private
- **WHEN** the user opens a room that is not private
- **THEN** no indicator is shown

### Requirement: Key state indicator is coloured by the state
The system SHALL draw the key state indicator as a rounded pill filled with a colour that follows the state of the key: the green of the portal while the key is unlocked, the warning colour of the theme while it is locked. The text and the icon of the indicator SHALL have the text colour of the portal's badges, in the light and in the dark theme. The icon SHALL follow the state: an open padlock while the key is unlocked, a closed one while it is locked.

#### Scenario: Unlocked and locked differ
- **WHEN** the key is locked while a private room is open
- **THEN** the indicator changes its colour together with its text

#### Scenario: Readable in both themes
- **WHEN** the indicator is shown in either state, in the light or in the dark theme
- **THEN** its text and its icon have the text colour of the portal's badges

#### Scenario: Same icon
- **WHEN** the state of the key changes
- **THEN** the indicator keeps its padlock, which opens or closes together with the text

### Requirement: Passphrase strength gate
The system SHALL require a new passphrase of at least 12 characters, show its strength as a grade, and SHALL refuse passphrases that match a common pattern (keyboard rows, sequences, brand names), at key creation, after a recovery with the recovery phrase and at a passphrase change alike, and SHALL name the refusal of a common pattern as the error of the passphrase field in each of them. The strength line SHALL show the grade alone and SHALL NOT advise adding a capital letter, a digit or a punctuation character.

#### Scenario: Too short
- **WHEN** the user enters an 11-character passphrase
- **THEN** the confirm button stays disabled

#### Scenario: Common pattern
- **WHEN** the user enters a passphrase built from a keyboard row or the product name
- **THEN** it is rejected as weak even if it is long enough

#### Scenario: Common pattern at key creation
- **WHEN** the user enters a passphrase of 12 or more characters built from a common pattern, such as one holding "admin", in the key setup dialog
- **THEN** the passphrase field is marked invalid with Common:PassphraseCommonPattern as its error, and Common:ContinueButton stays disabled

#### Scenario: Passphrase change
- **WHEN** the user enters a new passphrase built from a common pattern in the passphrase change dialog
- **THEN** the new passphrase field is marked invalid with Common:PassphraseCommonPattern as its error, and the change MUST NOT be submitted

#### Scenario: Strength line shows a grade only
- **WHEN** the user types a new passphrase without a capital letter, a digit or a punctuation character
- **THEN** the strength line shows Common:PassphraseStrengthLabel with one grade and no advice to add a character of any kind
