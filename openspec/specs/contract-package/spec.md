# contract-package Specification

## Purpose

Publishes the content API contract as a versioned package, so every project builds with the same contract the admin panel uses and can tell from the version number what an update means.

## Requirements

### Requirement: The contract is available as a package

The admin repo SHALL publish the contract as a package that exports every type, constant and function of the contract from one entry point. The package SHALL have no runtime dependencies, and SHALL work in plain Node without a TypeScript toolchain.

#### Scenario: Project uses the package

- **WHEN** a project installs the package and signs a request with it
- **THEN** the admin panel's own contract code verifies the signature, and the project's build type-checks against the package's types

#### Scenario: Plain Node script

- **WHEN** a plain JavaScript file run by Node imports the package
- **THEN** the import succeeds and the exported constants and functions are available

### Requirement: Only a tested build is published

Before a version is published, the packaged build SHALL pass the contract's known-answer signature test and SHALL export the same names as the contract's source. A build that fails either check SHALL NOT be published.

#### Scenario: Build matches the source

- **WHEN** the packaged build passes both checks
- **THEN** that build is the one published

#### Scenario: Malformed build

- **WHEN** the packaged build is missing an export or produces a different signature for the known inputs
- **THEN** the check fails and no version is published

### Requirement: Versions are published by a release

A version SHALL be published only by a release of the admin repo, and only after that release's panel has been sent to production. A published version SHALL NOT be changed or reused.

#### Scenario: Release with a contract change

- **WHEN** a release that includes a new contract version is merged
- **THEN** the panel's release goes to production first, and then the new package version is published

#### Scenario: Release without a contract change

- **WHEN** a release that doesn't change the package's version is merged
- **THEN** no package version is published

#### Scenario: Publishing fails

- **WHEN** the registry can't be reached or refuses the publish
- **THEN** the release workflow reports the failure, the panel's release stands, projects keep working on the version they have, and the same version can be published by retrying

### Requirement: The package version says what an update needs

The package SHALL follow semantic versioning for the projects that use it. The package version SHALL be separate from the contract version a project reports in its manifest, which changes only when the wire format breaks.

#### Scenario: Optional addition

- **WHEN** an optional manifest field or a new field kind is added to the contract
- **THEN** the package gets a minor version, the contract version stays the same, and a project that doesn't use the addition only bumps its dependency

#### Scenario: Wire format breaks

- **WHEN** the wire format changes in a way older projects can't follow
- **THEN** the package gets a major version and the contract version changes too

#### Scenario: Project on a contract version the panel doesn't support

- **WHEN** a project built with another major version reports a contract version the panel doesn't support
- **THEN** the panel shows that project as unavailable with that reason, and other projects can still be edited
