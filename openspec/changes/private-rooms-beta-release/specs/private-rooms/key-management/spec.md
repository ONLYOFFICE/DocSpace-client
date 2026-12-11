# Spec Delta

## ADDED Requirements

### Requirement: Keys management tab follows the Private section
The system SHALL show the Keys management tab in the profile, titled Common:KeysManagement ("Encryption"), and serve its routes, while the Private section is available or while the user holds an encryption key, and never to a guest. A user who holds a key SHALL keep the tab while the E2E rooms app is off, so they can still unlock, export, change and reset their key.

#### Scenario: Section available
- **WHEN** a user opens their profile while the Private section is available
- **THEN** the Keys management tab is shown and `/profile/keys-management` opens it

#### Scenario: App off, no key
- **WHEN** a user without an encryption key opens their profile on a portal where the E2E rooms app is off
- **THEN** no Keys management tab is shown and `/profile/keys-management` does not resolve to the page

#### Scenario: App off, key held
- **WHEN** a user who holds an encryption key opens their profile on a portal where the E2E rooms app is off
- **THEN** the Keys management tab is shown and its actions work as with the app on

#### Scenario: Guest
- **WHEN** a guest opens their profile, with the Private section available, or with a key that an account made a guest by an earlier server still holds
- **THEN** no Keys management tab is shown and `/profile/keys-management` does not resolve to the page

#### Scenario: User turned into a guest
- **WHEN** a user who held an encryption key is turned into a guest and opens their profile
- **THEN** the account holds no key, belongs to no private room, and no Keys management tab is shown

## MODIFIED Requirements

### Requirement: Key state indicator leads to the key actions
The system SHALL open from the indicator of an unlocked key a popover with the state, the auto-lock setting, Common:LockNow and a link to Keys management named Common:OpenKeysManagement. The auto-lock setting SHALL offer the same presets as Keys management and a pick SHALL apply at once in both places. Activating the indicator of a locked key SHALL raise the unlock dialog. The indicator SHALL be operable from the keyboard.

#### Scenario: Popover of an unlocked key
- **WHEN** the user activates the indicator while the key is unlocked
- **THEN** a popover shows Common:KeyUnlocked, the auto-lock setting with Common:AutoLock5m, Common:AutoLock15m and Common:AutoLock30m, Common:LockNow and the link Common:OpenKeysManagement to Keys management

#### Scenario: Preset picked in the popover
- **WHEN** the user picks 5 minutes in the popover
- **THEN** the preset applies at once and Keys management shows 5 minutes

#### Scenario: Lock from the popover
- **WHEN** the user presses Common:LockNow in the popover
- **THEN** the key is locked as Lock now of Keys management does, and the indicator shows Common:KeyLocked

#### Scenario: Locked key
- **WHEN** the user activates the indicator while the key is locked
- **THEN** the unlock dialog is raised and no popover opens

#### Scenario: Keyboard
- **WHEN** the indicator has the keyboard focus and the user presses Enter or Space
- **THEN** it acts as on a click, and Escape closes the popover and returns the focus to the indicator

## REMOVED Requirements

### Requirement: Keys management tab exists only behind the feature flag
**Reason**: Replaced by "Keys management tab follows the Private section".
**Migration**: The tab and its routes read the section availability and the user's keys instead of the browser flag.
