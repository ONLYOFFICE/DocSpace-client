# Design

No stashed design document and no mockup is involved: the pattern is the "Encryption" tab of the profile (`keys-management/`) and the dialogs of `packages/shared/dialogs/key-generation`.

## Decision 1: the parts of the profile are reused, not copied

The badge of the kit with `getKeyStatusBadgeBackground`, the classes of the card and its grid from `KeysManagement.module.scss`, and `KeyWarningBar`. The tab already takes `FingerprintGroups` from the same folder.

## Decision 2: only strings that exist

| Place | String |
|-------|--------|
| Heading | `Common:RecoveryKeyBlockTitle`, as in the profile |
| Badge | `Common:Enabled`, `Common:Disabled` |
| Date in the card | `Common:KeyCreatedOn` |
| Reminder | title `Common:OrganizationKeyWordsReminder`, text `Common:OrganizationKeyCheckSecretText` |
| Danger block | title `Common:OrganizationKeyDisable`, text `Common:OrganizationKeyDisableLimits` |

`Common:OrganizationKeyDisableText` stays in the dialog: it names the date of the deletion, which on the tab of a working key would read as a deletion that is already planned.

`Common:Enabled` is preferred to `Common:Active`: it is the pair of `Common:Disabled`, and `Common:Active` agrees with a masculine noun in several languages.

## Decision 3: without a key nothing is added

No heading and no `Common:NoKey` badge: the description and the action that creates the key already say it, and a portal without a key keeps the tab it has.

## Decision 4: the live region holds the text, not the actions

`role="status"` stands on the text inside the bar. A number that changes is announced without the labels of the buttons beside it.
