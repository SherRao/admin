## ADDED Requirements

### Requirement: The panel supports reports before any project declares one

Reports SHALL reach the admin panel's contract and pages before any project's manifest declares one. Reports SHALL be
optional in the manifest, so adding them keeps the contract version, and a project whose manifest has no reports SHALL
stay valid without any change beyond updating its copy of the contract module.

#### Scenario: Project without reports

- **WHEN** a project on contract version 1 answers a manifest with no `reports` field
- **THEN** the panel accepts it and shows the project exactly as before

#### Scenario: Project copy updated

- **WHEN** a project replaces its copy of the contract module with the version that adds reports and changes nothing
  else
- **THEN** it builds, its pinned-hash test passes with the new hash, and its manifest is still accepted

#### Scenario: Older panel meets a project with reports

- **WHEN** a panel without report support reads a manifest that lists reports
- **THEN** it ignores them and the project's sections and flags still work
