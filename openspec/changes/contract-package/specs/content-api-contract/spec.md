# Spec Delta

## MODIFIED Requirements

### Requirement: One repo owns the contract

The contract's source in the admin repo SHALL be the only place the contract is changed, and its header SHALL name the admin repo as the owner. A project SHALL take the contract from a version the admin repo published, and SHALL NOT keep its own copy of the source. A project that hasn't moved to the package yet SHALL keep its copy byte-for-byte identical to a version of the admin repo's source, and SHALL NOT edit it.

#### Scenario: Change made in a project

- **WHEN** a project needs the contract to change
- **THEN** the change is made and released in the admin repo first, and the project then moves to the version that has it

#### Scenario: Copies match

- **WHEN** two projects depend on the same version of the package
- **THEN** the contract code they install is identical byte for byte

### Requirement: Drift fails a test

Every project that uses the package SHALL have a check in its CI that fails when the contract it builds with isn't a published version its dependency declaration allows. A project that still carries a copy SHALL keep the test that pins the copy's SHA-256 until it moves to the package. Either failure SHALL name the admin repo as the place to make the change.

#### Scenario: Copy edited locally

- **WHEN** a project that still carries a copy changes it without the admin repo's change
- **THEN** the project's unit tests fail, and the failure names `SherRao/admin` as the source

#### Scenario: Dependency points somewhere else

- **WHEN** a project's dependency on the contract is changed to a local path, a git address or a version its lockfile doesn't match
- **THEN** the project's CI fails

#### Scenario: Contract updated in the admin repo

- **WHEN** the admin repo publishes a new version of the contract
- **THEN** each project keeps building with the version it has, and moves to the new one in its own change

### Requirement: The panel supports reports before any project declares one

Reports SHALL reach the admin panel's contract and pages before any project's manifest declares one. Reports SHALL be
optional in the manifest, so adding them keeps the contract version, and a project whose manifest has no reports SHALL
stay valid without any change beyond moving to a version of the contract that has them.

#### Scenario: Project without reports

- **WHEN** a project on contract version 1 answers a manifest with no `reports` field
- **THEN** the panel accepts it and shows the project exactly as before

#### Scenario: Project copy updated

- **WHEN** a project moves to a version of the contract that adds reports, by bumping the package or replacing the copy
  it still carries, and changes nothing else
- **THEN** it builds, its check on the contract passes for the new version, and its manifest is still accepted

#### Scenario: Older panel meets a project with reports

- **WHEN** a panel without report support reads a manifest that lists reports
- **THEN** it ignores them and the project's sections and flags still work
