## ADDED Requirements

### Requirement: Shortcuts follow the platform

On a Mac, every shortcut written with Ctrl SHALL use ⌘ (Command) instead, and Ctrl+… SHALL do
nothing there; on other systems Ctrl SHALL be used as written. Menus SHALL show each shortcut the
platform's way: on a Mac with its symbols, in the Mac order and with no separators (⌃ ⌥ ⇧ ⌘, then
the key: ⇧⌘S), elsewhere as words joined by + (Ctrl+Shift+S). A shortcut without Ctrl (Shift+N,
Space) SHALL be the same key everywhere, shown the platform's way. Ctrl+click and ⌘+click in lists
are unchanged.

#### Scenario: Saving on a Mac

- **GIVEN** Studio running on a Mac, no popup open and no text field focused
- **WHEN** the operator presses ⌘S
- **THEN** the show is saved, and the browser's own save dialog does not open

#### Scenario: Ctrl on a Mac

- **GIVEN** Studio running on a Mac
- **WHEN** the operator presses Ctrl+S
- **THEN** nothing is saved

#### Scenario: Menu labels

- **WHEN** the operator opens the File menu
- **THEN** Export Showfile shows ⇧⌘S on a Mac and Ctrl+Shift+S elsewhere
