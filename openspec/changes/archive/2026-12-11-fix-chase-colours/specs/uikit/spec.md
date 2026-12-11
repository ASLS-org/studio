## MODIFIED Requirements

### Requirement: Select inputs show and move the selection
An open select input SHALL mark its current value in the option list and keep it in view. With the
select focused:
- Up and Down SHALL open the list, then move the marked option.
- Enter SHALL choose the marked option and close the list.
- Escape SHALL close the list without changing the value.
- Typing a letter SHALL mark the next option that starts with it.

Choosing with the pointer SHALL work as before. A value changed by the app (another item opened
whose value differs) SHALL only change what the select shows: only the operator's choice SHALL
change the item.

#### Scenario: Change a chase's quantize with the keyboard
- **GIVEN** a chase's **Quantize** select showing 1/4, focused
- **WHEN** the operator presses Down, Down, then Enter
- **THEN** the list opened with 1/4 marked, the mark moved to 1/1, and the chase's quantize is
  1/1

#### Scenario: Escape keeps the value
- **GIVEN** an open select with another option marked by the arrows
- **WHEN** the operator presses Escape
- **THEN** the list closes and the value is unchanged

#### Scenario: Opening another group
- **GIVEN** the group view of Ring, its Color select showing Violet
- **WHEN** the operator clicks Floor in the group pool
- **THEN** the Color select shows Floor's colour, and neither group's colour nor its chases'
  colours change
