## ADDED Requirements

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
