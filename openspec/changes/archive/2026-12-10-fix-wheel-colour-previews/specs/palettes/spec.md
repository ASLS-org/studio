## ADDED Requirements

### Requirement: Colour preset rows show wheel colours
A colour preset's row SHALL show its colour as the fixtures it saves would show it, wheel slots and
colour macros included, when the preset has no colour mix of its own.

#### Scenario: A preset saved from Sharpys
- **GIVEN** a colour preset "Tungsten" saved from Sharpys with their wheel on CTO 260
- **THEN** its row's swatch is a warm amber, not black
