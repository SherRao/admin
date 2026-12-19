# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Saves are validated

A save SHALL be accepted only if the whole section passes the content schema. A rejected save SHALL leave the stored content unchanged and SHALL tell the owner which fields are invalid. An accepted save MAY return warnings naming fields the owner should review; the panel SHALL show each warning beside its field, and the save SHALL still be accepted.

#### Scenario: Missing required field

- **WHEN** the owner saves an event with no name
- **THEN** the save is rejected, the name field is flagged, and the live site is unchanged

#### Scenario: Save with a warning

- **WHEN** the owner saves a section and the site returns a warning for one of its fields
- **THEN** the save is stored, and the warning is shown beside that field
