## ADDED Requirements

### Requirement: The show saves its console
A showfile SHALL hold the show's console: its pages in order, each with its name and its widgets
(kind, target address, mode, label, colour, cell position and size). A showfile without a
console SHALL open with one empty page named Main, without being marked unsaved. The demo show
SHALL open with a console page using its cues, chases, Master rows and masters.

#### Scenario: Save and reopen
- **GIVEN** a console with two pages and bound widgets
- **WHEN** the show is saved and reopened
- **THEN** the pages, widgets, their places and their bindings are the same
