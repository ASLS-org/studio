## MODIFIED Requirements

### Requirement: Clear empties the programmer

**Clear** SHALL empty the programmer at once: the toolbar's **CLEAR** and Ctrl+Shift+C for every
fixture, the channels widget header's **Clear programmer** for the selected fixtures, and a
channel menu's **Clear** for that channel on the selected fixtures. The toolbar's CLEAR SHALL show
how many fixtures hold hand-set values and be greyed when there are none. Each cleared channel
SHALL show at once what playback gives it: the cue holding its family, else its rest.

#### Scenario: Clear during a cue

- **GIVEN** a Dimmer held at 60 in the programmer while an Intensity scene at 255 plays
- **WHEN** the operator presses Ctrl+Shift+C
- **THEN** the output carries 255 on the next tick

#### Scenario: The toolbar's CLEAR

- **GIVEN** three fixtures holding hand-set values
- **THEN** the toolbar reads CLEAR 3
- **WHEN** the operator presses it
- **THEN** every fixture follows playback again and CLEAR is greyed

#### Scenario: Clear the selected fixtures

- **GIVEN** two fixtures in the programmer, one of them selected
- **WHEN** the operator presses **Clear programmer** in the channels widget's header
- **THEN** the selected fixture follows playback again, the other keeps its programmer values

#### Scenario: Clear one channel

- **GIVEN** a selected fixture with its Dimmer and Red in the programmer
- **WHEN** the operator picks **Clear** in the Dimmer's menu
- **THEN** the Dimmer follows playback again and Red stays in the programmer
