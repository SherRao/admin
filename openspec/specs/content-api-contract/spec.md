# content-api-contract Specification

## Purpose

Keeps the content API contract that the admin panel and each project share in one place and published from there as a package each project depends on, so that a project and the panel always agree on what a section, a field and a save result mean.

## Requirements

### Requirement: One repo owns the contract

The contract's source in the admin repo SHALL be the only place the contract is changed, and its header SHALL name the admin repo as the owner. A project SHALL take the contract from a version the admin repo published, and SHALL NOT keep its own copy of the source.

#### Scenario: Change made in a project

- **WHEN** a project needs the contract to change
- **THEN** the change is made and released in the admin repo first, and the project then moves to the version that has it

#### Scenario: Copies match

- **WHEN** two projects depend on the same version of the package
- **THEN** the contract code they install is identical byte for byte

### Requirement: Drift fails a test

Every project SHALL have a check in its CI that fails when the contract it builds with isn't a published version its dependency declaration allows. The failure SHALL name the admin repo as the place to make the change.

#### Scenario: Dependency points somewhere else

- **WHEN** a project's dependency on the contract is changed to a local path, a git address or a version its lockfile doesn't match
- **THEN** the project's CI fails

#### Scenario: Contract updated in the admin repo

- **WHEN** the admin repo publishes a new version of the contract
- **THEN** each project keeps building with the version it has, and moves to the new one in its own change

### Requirement: The panel supports a field kind before any project uses it

A field kind SHALL reach the admin panel before any project's manifest declares it. The panel SHALL render every field kind the contract declares, so that no project can add a layout the panel can't edit.

#### Scenario: New field kind added to the contract

- **WHEN** a field kind is added to the contract
- **THEN** the admin panel's editor handles that kind in the same change that adds it to the contract, and a project's layout uses the kind only after the panel has shipped

#### Scenario: Missing case in the editor

- **WHEN** a field kind in the contract has no case in the editor's field switch
- **THEN** the type checker fails the build, so the kind can't ship unhandled

#### Scenario: Manifest declares a kind this panel doesn't know

- **WHEN** a project's manifest declares a field kind this panel doesn't handle at runtime
- **THEN** the panel shows that field's label with a note that this panel can't edit it, and does not render nothing in its place

### Requirement: The panel supports reports before any project declares one

Reports SHALL reach the admin panel's contract and pages before any project's manifest declares one. Reports SHALL be
optional in the manifest, so adding them keeps the contract version, and a project whose manifest has no reports SHALL
stay valid without any change beyond moving to a version of the contract that has them.

#### Scenario: Project without reports

- **WHEN** a project on contract version 1 answers a manifest with no `reports` field
- **THEN** the panel accepts it and shows the project exactly as before

#### Scenario: Project moves to a new version

- **WHEN** a project moves to a version of the contract that adds reports and changes nothing else
- **THEN** it builds, its check on the contract passes for the new version, and its manifest is still accepted

#### Scenario: Older panel meets a project with reports

- **WHEN** a panel without report support reads a manifest that lists reports
- **THEN** it ignores them and the project's sections and flags still work
