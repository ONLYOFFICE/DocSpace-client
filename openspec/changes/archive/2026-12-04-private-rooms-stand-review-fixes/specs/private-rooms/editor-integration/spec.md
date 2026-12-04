# Spec Delta

## ADDED Requirements

### Requirement: Editor page names a format the editor does not open encrypted
When the editor reports error -606 for an encrypted file, the page SHALL show Common:PrivateRoomFormatNotSupported as the description of the error instead of the editor's own text. The rest of the error page is as "Editor error of an encrypted file offers a reload" describes. The page SHALL NOT offer to convert the file or to save it in another format.

#### Scenario: Format refused by the editor
- **WHEN** the editor reports error -606 for an encrypted file
- **THEN** the page shows Common:SomethingWentWrong with Common:PrivateRoomFormatNotSupported and no editor component

#### Scenario: Another editor error
- **WHEN** the editor reports another error for an encrypted file
- **THEN** the description is the editor's own, as before

#### Scenario: Plain file
- **WHEN** the editor reports error -606 for a file that is not encrypted
- **THEN** the editor stays mounted and the page adds nothing
