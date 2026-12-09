# Spec Delta

## ADDED Requirements

### Requirement: Editor of a linked file opened without its secret names the whole link
The editor SHALL show Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint, and no editor component, for an encrypted file whose address carries the key of an external link but not its secret, when the caller is not a member of the room. It SHALL NOT offer to create or unlock a key on that page. A member of the room, the owner included, SHALL keep the key flow of a member.

#### Scenario: Signed-in user without a key opens the file from Shared with me
- **WHEN** a signed-in user who is not a member of the room and has no key opens an encrypted file from Shared with me, at an address with the key of the link and without the part after the hash sign
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint, no dialog titled Common:EncryptedFileNoKeyTitle opens, and no editor component is mounted

#### Scenario: Signed-in user with a key opens the file without the secret
- **WHEN** a signed-in user who is not a member of the room and has a key opens the same address
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint instead of Common:EncryptedFileNoAccessYet

#### Scenario: Visitor without an account opens the file without the secret
- **WHEN** a visitor who is not signed in opens the same address while the session of the link is still open
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint instead of Common:SomethingWentWrong

#### Scenario: Member opens the file without the secret
- **WHEN** a member of the room, or its owner, opens an address with the key of a link and without the part after the hash sign
- **THEN** the key flow of a member runs with the member's own key, and the page shows the editor or the message of the state that flow ends in

#### Scenario: Whole address
- **WHEN** the address carries the key of the link and its secret
- **THEN** the file opens with the key of the link, as for any visitor of the link

### Requirement: The page of a linked file opened without its secret leads to Documents
The page of a linked file opened without its secret SHALL offer a signed-in user who is not a guest the button Common:GoToSection, naming Common:Documents, which opens the Documents section of the portal. It SHALL NOT offer a button to a guest or to a visitor without an account.

#### Scenario: Signed-in user leaves the page
- **WHEN** a signed-in user who is not a guest presses the button on that page
- **THEN** the Documents section of the portal opens

#### Scenario: Guest or visitor without an account
- **WHEN** the page is shown to a guest or to a visitor who is not signed in
- **THEN** it shows the header and the hint and no button
