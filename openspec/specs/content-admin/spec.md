# content-admin Specification

## Purpose

Lets the owner edit every piece of content in each registered project (starting with sherrao.tech), upload the resume and photos, and restore earlier versions from one private web panel on its own host, with changes going live without a code deploy. Seeded from the `content-admin` spec and the `extract-content-admin` change in the site repo; the panel reaches each project only through its signed content API.

## Requirements

### Requirement: Only the owner can use the admin panel

The admin panel, served from its own host, and every action that reads drafts, saves content, uploads files or restores revisions SHALL require a signed-in session belonging to the single allowed GitHub account. Every action SHALL check the session itself, independent of page access. A project SHALL accept content changes only through its signed content API, never from a browser directly.

#### Scenario: Visitor opens the panel

- **WHEN** someone who is not signed in opens the admin panel's host
- **THEN** they are sent to the sign-in page and no content editor is shown

#### Scenario: Another GitHub account signs in

- **WHEN** a GitHub account other than the allowed one completes sign-in
- **THEN** access is denied and no session for the admin panel is created

#### Scenario: Direct save request without a session

- **WHEN** a save, upload or restore request arrives at the panel without a valid owner session
- **THEN** it is rejected and nothing is stored

#### Scenario: Direct request to the site's content API

- **WHEN** a browser or any other caller without the panel's secret sends a save straight to the site's content API
- **THEN** it is rejected and nothing is stored

### Requirement: Every content section is editable

The panel SHALL let the owner edit every content section shown on the site: profile and site metadata, socials, "at a glance" items, products, events and their stats, stage photos, panel copy, founder works, off-hours cards and fallback films. Lists SHALL support adding, removing and reordering items.

#### Scenario: Adding a job

- **WHEN** the owner adds a product with a name, description, role and years and saves
- **THEN** the product appears on the site without a code change

#### Scenario: Reordering products

- **WHEN** the owner moves a product up the list and saves
- **THEN** the site shows products in the new order

### Requirement: Saves are validated

A save SHALL be accepted only if the whole section passes the content schema. A rejected save SHALL leave the stored content unchanged and SHALL tell the owner which fields are invalid. An accepted save MAY return warnings naming fields the owner should review; the panel SHALL show each warning beside its field, and the save SHALL still be accepted.

#### Scenario: Missing required field

- **WHEN** the owner saves an event with no name
- **THEN** the save is rejected, the name field is flagged, and the live site is unchanged

#### Scenario: Save with a warning

- **WHEN** the owner saves a section and the site returns a warning for one of its fields
- **THEN** the save is stored, and the warning is shown beside that field

### Requirement: Edits go live on the next page load

After a successful save, upload or restore, the next request for the public site SHALL show the new content, without a build or deploy.

#### Scenario: Updating the headline

- **WHEN** the owner changes the headline and saves
- **THEN** reloading the home page shows the new headline

### Requirement: Revision history and restore

Every successful save SHALL record the section's previous content with a timestamp. The panel SHALL list a section's revisions, and restoring one SHALL make it the current content, recorded as a new save.

#### Scenario: Undoing a bad edit

- **WHEN** the owner restores the revision from before their last save
- **THEN** the site shows the earlier content and the undone version is still in the history

### Requirement: Resume upload

The owner SHALL be able to upload a PDF as the current resume. Only PDF files SHALL be accepted. Earlier resumes SHALL remain available to restore.

#### Scenario: Uploading a new resume

- **WHEN** the owner uploads a new resume PDF
- **THEN** the site's resume link serves the new PDF on the next request

#### Scenario: Wrong file type

- **WHEN** the owner uploads a file that is not a PDF as the resume
- **THEN** the upload is rejected and the current resume is unchanged

### Requirement: Photo upload

The owner SHALL be able to upload images for content that shows photos (stage photos and founder works), and every photo SHALL require alt text before it can be saved.

#### Scenario: Photo without alt text

- **WHEN** the owner adds a stage photo without alt text and saves
- **THEN** the save is rejected and the alt text field is flagged

### Requirement: Placeholders and assumed facts are editable

The panel SHALL let the owner mark any placeholder-capable item as "content needed" with a hint, and mark any fact as "assumed", and clear either mark.

#### Scenario: Filling in the band card

- **WHEN** the owner clears "content needed" on the band card and enters its details
- **THEN** the site shows the details instead of the hint and "coming soon" marker

### Requirement: Career content is editable

The panel SHALL let the owner edit jobs (stints, line and the shown flag), founder works with their art, "also led" items, side project tags and papers. Lists SHALL support adding, removing and reordering items.

#### Scenario: Adding a stint

- **WHEN** the owner adds a second stint to a job and saves
- **THEN** the day job panel shows both stints for that job

#### Scenario: Invalid stint dates

- **WHEN** the owner saves a stint whose end month is before its start month, or a month not written as year and month
- **THEN** the save is rejected and the date field is flagged

### Requirement: The public site serves no admin panel

The public site SHALL NOT serve admin pages, sign-in routes or session cookies. Requests for `/admin` on the public site SHALL be answered as not found.

#### Scenario: Old admin bookmark

- **WHEN** someone opens `/admin` on the public site
- **THEN** they get the site's not-found page and no sign-in is offered

### Requirement: One panel manages every registered project

The panel SHALL list each registered project and edit its sections using the layout the project's manifest describes. Adding a project SHALL need only its registration (address and secret), not changes to the panel's editors.

#### Scenario: Two projects registered

- **WHEN** the owner signs in with two projects registered
- **THEN** the panel lists both, and each project's sections open in editors built from that project's manifest

### Requirement: Previews and links point at the project

Where content holds a site-relative path, the panel SHALL resolve it against the project's public origin for previews and links. Stored values SHALL be saved exactly as entered.

#### Scenario: Previewing an existing stage photo

- **WHEN** the owner opens the events editor and a stage photo's source is `/events/stage-1.jpg`
- **THEN** the preview loads the image from the site's origin, and saving keeps `/events/stage-1.jpg` unchanged

#### Scenario: Viewing the site

- **WHEN** the owner follows "View site" for a project
- **THEN** the project's public origin opens in a new tab

### Requirement: Unavailable projects are shown, not edited

When a project can't be reached, rejects the panel's signature, or reports a contract version the panel doesn't support, the panel SHALL show that project as unavailable with the reason, offer no editor or save for it, and keep every other project usable.

#### Scenario: Project on a newer contract

- **WHEN** a project's manifest reports a contract version the panel doesn't support
- **THEN** the project is listed as unavailable with that reason and none of its sections can be saved

#### Scenario: Project down

- **WHEN** one project's API doesn't answer
- **THEN** that project is shown as unavailable, and other projects can still be edited

### Requirement: Every declared field kind is editable

The panel SHALL edit every field kind the contract declares, including `multiselect`, which is several values from a fixed list, and `point`, which is a position set by clicking an image. A stored value the panel can't match to an option SHALL still be shown, so the owner can correct it.

#### Scenario: Choosing several values

- **WHEN** the owner ticks two options of a multiselect field and saves
- **THEN** the saved value is those two options, in the order the field declares them

#### Scenario: Setting a point on an image

- **WHEN** the owner clicks a point on an image field and saves
- **THEN** the saved point is stored as a percentage across and down the image, and clearing the point removes it from the save

#### Scenario: Stored value not among the options

- **WHEN** a multiselect field holds a value that isn't one of its options
- **THEN** the value is shown, so the owner can untick it
