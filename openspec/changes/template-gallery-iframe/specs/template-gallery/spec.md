# Spec Delta

## MODIFIED Requirements

### Requirement: Opening the gallery

The Template gallery SHALL open from the main button and the create menu of a folder where it is available, and
SHALL show the catalog page of the gallery address the portal settings give, in the user's interface language or in
English where the catalog has no such language. Opened from the Forms section or inside a form room it SHALL ask
the catalog for PDF templates alone. Without a gallery address in the portal settings, no entry SHALL offer it.

#### Scenario: Forms section

- **WHEN** a user opens the Template gallery from the Forms section
- **THEN** the catalog shows PDF templates only and offers no other file type

#### Scenario: No gallery configured

- **WHEN** the portal settings give an empty gallery address
- **THEN** neither the main button nor the create menu offers `Common:TemplateGallery`

### Requirement: Creating from a template

Choosing a template in the catalog SHALL ask for the name of a new file of its type in the folder the gallery was
opened from and then open it in the editor. Opened from the Forms section, it SHALL open the dialog of a form space
built around the template and create nothing before it is confirmed. The same SHALL hold when the portal runs inside
ONLYOFFICE Desktop: the template SHALL NOT open in a Desktop tab of its own.

#### Scenario: Template in a folder

- **WHEN** a user picks a document template in the gallery opened in a folder and confirms the name
- **THEN** a file of that type is created in that folder from the template and opened in the editor

#### Scenario: Template in the Forms section

- **WHEN** a user picks a PDF template in the gallery opened from the Forms section
- **THEN** the form space dialog opens and no file is created

#### Scenario: Portal inside ONLYOFFICE Desktop

- **WHEN** a user of the portal opened in ONLYOFFICE Desktop picks a template in the gallery opened in a folder
- **THEN** the name dialog opens and no Desktop tab opens with the template

## ADDED Requirements

### Requirement: Keys around the catalog

The hotkeys of the files list SHALL NOT act behind the gallery, and keys pressed inside the catalog SHALL belong to
the catalog. Esc pressed while the focus is outside the catalog SHALL close the gallery. Esc pressed inside the
catalog SHALL NOT close the gallery; its close button and a click outside it do.

#### Scenario: Esc inside the catalog

- **WHEN** a user presses Esc while the focus is inside the catalog
- **THEN** the gallery stays open

#### Scenario: Esc outside the catalog

- **WHEN** a user presses Esc while the focus is on the gallery's close button
- **THEN** the gallery closes

### Requirement: Catalog availability

On every opening the gallery SHALL ask the server whether the gallery answers before it shows the catalog, and
SHALL show the error screen with `FormGallery:ErrorViewDescription` when the server says it does not. A catalog
that has not reported it is ready within 15 seconds SHALL be replaced by the error screen with
`FormGallery:ErrorViewDescriptionNetworkError`, never left as an empty frame.

#### Scenario: Gallery the server cannot reach

- **WHEN** the server answers that the gallery does not answer
- **THEN** the error screen with `FormGallery:ErrorViewDescription` is shown and no catalog is loaded

#### Scenario: Catalog that does not load

- **WHEN** the catalog has not reported it is ready 15 seconds after the gallery opened
- **THEN** the error screen with `FormGallery:ErrorViewDescriptionNetworkError` is shown

### Requirement: Gallery in an empty form room

The empty view of a form room and of a folder inside it SHALL offer `Common:FromTemplateGallery` to those who may
add forms there, after the two uploads, when the portal settings give a gallery address. It SHALL open the gallery
for that folder, so that a picked PDF template is created there.

#### Scenario: Empty form room

- **WHEN** a room administrator opens an empty form room on a portal with a gallery address
- **THEN** the empty view offers `Common:FromTemplateGallery` after the uploads, and choosing it opens the gallery
  with PDF templates only

#### Scenario: No gallery configured in a form room

- **WHEN** the portal settings give an empty gallery address
- **THEN** the empty view of a form room does not offer `Common:FromTemplateGallery`

### Requirement: PDF templates only for forms

Where the gallery serves forms, opened from the Forms section or inside a form room, a picked template that is not a
PDF SHALL NOT be used: it SHALL be reported with `FormGallery:OnlyPdfFormTemplates`, nothing SHALL be created and the
gallery SHALL stay open.

#### Scenario: Spreadsheet in the Forms section

- **WHEN** a user picks a spreadsheet template in the gallery opened from the Forms section
- **THEN** `FormGallery:OnlyPdfFormTemplates` is reported, no dialog opens and the gallery stays open

### Requirement: Messages of the catalog

The gallery SHALL act only on a message that comes from its own catalog frame and from the origin of the gallery
address, and only on the message types it knows; every other message SHALL be ignored and SHALL NOT create a file
or open a dialog.

#### Scenario: Message from another origin

- **WHEN** a page of another origin posts a template-opening message to the client while the gallery is open
- **THEN** no file is created and no dialog opens

#### Scenario: Catalog sandbox

- **WHEN** the catalog frame is shown
- **THEN** it is sandboxed: the catalog runs its scripts on its own origin, opens new tabs that are not sandboxed and downloads files, but cannot navigate the portal page

### Requirement: Theme of the catalog

The catalog SHALL NOT follow the portal's dark theme or accent colour: it is shown in its own light palette in
every portal theme.

#### Scenario: Dark theme

- **WHEN** a user with the dark theme opens the Template gallery
- **THEN** the gallery frame and its close button follow the dark theme, and the catalog inside it is light

## REMOVED Requirements

### Requirement: Filtering templates

**Reason**: The catalog page has its own search, type tabs, purpose and category filters and catalog language
switch; the client no longer filters a template list of its own.
**Migration**: Use the search and filters inside the catalog.

### Requirement: Template details

**Reason**: The catalog shows its own template card; the details panel read the fields of the old CMS contract.
**Migration**: Click a template in the catalog to see its card.

### Requirement: Submitting to the gallery

**Reason**: The templates site no longer accepts submissions.
**Migration**: None in the product; templates reach the catalog through the templates team.

### Requirement: Keyboard in the gallery

**Reason**: The tiles, tabs and filter panel the keys moved through are gone; inside the catalog its own keys apply.
**Migration**: Replaced by "Keys around the catalog".

### Requirement: Loading and errors

**Reason**: The client no longer loads or pages a template list; only the catalog frame loads.
**Migration**: Replaced by "Catalog availability".
