# Spec Delta

## ADDED Requirements

### Requirement: A failed download from the media viewer of a visitor is reported
The system SHALL show Common:PrivateLinkDecryptFailed when a file a visitor downloads from the media viewer of a link cannot be decrypted, and SHALL NOT save a file in that case.

#### Scenario: Download from the viewer cannot be decrypted
- **WHEN** a visitor downloads an image from the media viewer and its decryption fails
- **THEN** Common:PrivateLinkDecryptFailed is shown, no file is saved, and the viewer stays open

### Requirement: A folder of a link that cannot be read keeps the way back
The system SHALL keep Common:Back on the page of a visitor when a folder below the item of the link cannot be read, next to Common:LinkNoLongerAvailable, so that the folder above opens again.

#### Scenario: Subfolder cannot be read
- **WHEN** a visitor opens a subfolder and its listing fails
- **THEN** Common:LinkNoLongerAvailable is shown with Common:Back, and Common:Back opens the folder above

#### Scenario: Item of the link cannot be read
- **WHEN** the listing of the folder the link points at fails
- **THEN** Common:LinkNoLongerAvailable is shown, and no Common:Back is offered since nothing is above
