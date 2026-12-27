# project-reports Specification

## Purpose

Lets the owner read numbers and lists a project reports about itself, such as how many accounts it has or every
record it holds, through the same signed API and owner-only panel used for content.

## Requirements

### Requirement: A project's reports are listed

The panel SHALL list every report a project's manifest declares, with its title and description, on the project's
overview and in its sidebar, alongside its sections and flags. A project that declares no reports SHALL look as it
did before. A project that declares no sections SHALL NOT be described as having edits that go live.

#### Scenario: Project with reports

- **WHEN** the owner opens a project whose manifest declares an "Overview" and an "All tabs" report
- **THEN** both are listed on the overview and in the sidebar, and each opens its report page

#### Scenario: Project with only reports

- **WHEN** a project's manifest declares reports but no sections and no flags
- **THEN** its overview lists the reports and says nothing about editing or history

#### Scenario: Malformed report list

- **WHEN** a project's manifest declares a report with no title, or a key that isn't lowercase letters, digits and
  dashes
- **THEN** the project is shown as unavailable with the reason "invalid", like any other malformed manifest

#### Scenario: Section keyed like the reports page

- **WHEN** a project's manifest declares a section keyed `reports`
- **THEN** the project is shown as unavailable with the reason "invalid"

### Requirement: A report shows figures and a table

A report page SHALL read the report from the project each time it is opened, and show its figures (a label, a
value, and an optional hint) and, if it has one, its table with the column headings the project gave. Values SHALL be
shown exactly as the project sent them. Nothing from a report SHALL be stored by the panel.

#### Scenario: Viewing an overview report

- **WHEN** the owner opens a report whose answer has the figures "Accounts: 1,204" and "Tabs: 3,871"
- **THEN** the page shows both figures with those labels and values, under the report's title

#### Scenario: Report with no table

- **WHEN** a report's answer has figures and no table
- **THEN** only the figures are shown

#### Scenario: Empty table

- **WHEN** a report's table has columns and no rows
- **THEN** the page says the report has no rows yet

#### Scenario: Unknown report

- **WHEN** the owner opens a report key the manifest doesn't declare, or the project answers not found for it
- **THEN** the panel shows its not-found page

#### Scenario: Malformed report answer

- **WHEN** the project answers a report with something that isn't a report (a figure without a value, a row with a
  different number of cells than there are columns)
- **THEN** the page shows the project as unavailable with the reason "invalid", and other pages of the panel keep
  working

#### Scenario: Project down while viewing a report

- **WHEN** the project's manifest loaded but the report request doesn't answer
- **THEN** the page shows the project as unavailable with the reason "unreachable"

### Requirement: A figure can open another report

A figure MAY name another of its project's reports. The panel SHALL then make the figure a link to that report's page,
opening in the same tab, whose accessible name includes that report's title. A figure naming a report the manifest
doesn't declare, or the report being shown, SHALL appear without a link.

#### Scenario: Opening the list behind a figure

- **WHEN** a figure "Accounts: 1,204" names the project's `accounts` report and the owner clicks it
- **THEN** that report's page opens in the same tab

#### Scenario: Using the keyboard

- **WHEN** the owner tabs to a linked figure
- **THEN** it shows a focus outline, and Enter opens the report

#### Scenario: Report not declared

- **WHEN** a figure names a report the manifest doesn't declare
- **THEN** the figure shows its label and value without a link, and the rest of the report shows as usual

#### Scenario: Malformed figure

- **WHEN** a figure's report is something other than text
- **THEN** the page shows the project as unavailable with the reason "invalid"

#### Scenario: Project down when the link is followed

- **WHEN** the owner follows a figure's link and the project doesn't answer
- **THEN** the page shows the project as unavailable with the reason "unreachable"

### Requirement: Report links stay on the project

A table cell MAY be a link. The panel SHALL render it as a link only when its address is on the project's public
origin from the manifest, and SHALL open it in a new tab without sending a referrer. A link anywhere else SHALL be
shown as plain text.

#### Scenario: Opening a record

- **WHEN** a cell links to `https://tab.example/e/abc123` and the project's origin is `https://tab.example`
- **THEN** the cell is a link that opens that address in a new tab, and the link says it opens in a new tab to
  screen readers

#### Scenario: Link off the project

- **WHEN** a cell links to `https://elsewhere.example/x` for a project whose origin is `https://tab.example`
- **THEN** the cell shows its text with no link

#### Scenario: Script link

- **WHEN** a cell's address is `javascript:alert(1)`
- **THEN** the cell shows its text with no link

### Requirement: Report tables are paged

The panel SHALL ask for a report's table a page at a time, with a limit and an offset, and SHALL offer a link to the
next page when the project says there are more rows and to the previous page after the first. A page number in the
address that isn't a whole number SHALL show the first page.

#### Scenario: Paging through a long table

- **WHEN** a report has more rows than fit on one page and the owner follows the next page link
- **THEN** the panel asks the project for the next page's offset and shows those rows, with a link back

#### Scenario: Last page

- **WHEN** the project answers a page and says there are no more rows
- **THEN** no next page link is shown

### Requirement: Only the owner reads reports

Every report page SHALL check the owner itself before reading anything from the project, as every other page does.

#### Scenario: Signed-out visitor opens a report

- **WHEN** someone who isn't signed in opens `/p/<project>/reports/<key>`
- **THEN** they are sent to sign in, and no request is made to the project

#### Scenario: Direct request to a project's report

- **WHEN** a browser or any other caller without the panel's secret asks a project's API for a report
- **THEN** the project refuses it as unauthorized, as it does for sections
