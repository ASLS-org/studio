## MODIFIED Requirements

### Requirement: The toolbar shows the output state
The toolbar SHALL show one output indicator: idle when no route is enabled, sending when every
enabled route's gateway is connected, connecting while one is connecting or reconnecting, busy
(gold) while a connected gateway with enabled routes has skipped frames in the last second, and
lost when a gateway with enabled routes is in error, has been reconnecting for more than 10
seconds, or is marked with an error. Lost SHALL show over busy, and busy over connecting. The
indicator SHALL use the toolbar's colours: sea green for sending, as PLAYING; gold for connecting
and busy, as PAUSED; red for lost, as STOPPED. Clicking it SHALL open the Outputs workspace.

#### Scenario: Gateway lost
- **GIVEN** every enabled route sending
- **WHEN** their gateway stops and doesn't come back within 10 seconds
- **THEN** the indicator shows lost, and clicking it opens the Outputs workspace

#### Scenario: Gateway busy
- **GIVEN** every enabled route sending
- **WHEN** a gateway starts skipping frames
- **THEN** the indicator turns gold and says a gateway can't keep up; it turns back to sending a
  second after the skipping stops

#### Scenario: Sending
- **GIVEN** every enabled route's gateway connected
- **THEN** the indicator's dot is sea green, the colour of PLAYING
