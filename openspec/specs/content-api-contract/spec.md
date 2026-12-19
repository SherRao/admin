# content-api-contract Specification

## Purpose

Keeps the content API contract that the admin panel and each project share in one place, copied identically wherever it's used, so that a project and the panel always agree on what a section, a field and a save result mean.

## Requirements

### Requirement: One repo owns the contract

The contract module, `src/lib/admin-contract.ts` in the admin repo, SHALL be the only place the contract is changed. Every other copy SHALL be byte-for-byte identical to it, including its header, and the header SHALL name the admin repo as the owner and say the file must not be edited elsewhere.

#### Scenario: Change made in a project

- **WHEN** someone edits the contract module in a project repo
- **THEN** the change is made in the admin repo first, and the project's copy is replaced with the admin repo's file

#### Scenario: Copies match

- **WHEN** the admin repo and any project repo are compared
- **THEN** their contract modules are identical byte for byte

### Requirement: Drift fails a test

Every repo that carries a copy SHALL have a test that pins the copy's SHA-256 and fails when the file differs from the pinned hash. The failure message SHALL name the admin repo as the place to make the change.

#### Scenario: Copy edited locally

- **WHEN** a project's copy of the contract module is changed without the admin repo's change
- **THEN** the project's unit tests fail, and the failure names `SherRao/admin` as the source

#### Scenario: Contract updated in the admin repo

- **WHEN** the admin repo's contract module changes
- **THEN** the pinned hash in the admin repo is updated in the same change, and each project's copy is brought up to date and its pinned hash updated in a follow-up change in that project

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
