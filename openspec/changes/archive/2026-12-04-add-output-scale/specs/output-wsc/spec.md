## ADDED Requirements

### Requirement: Only changes are sent
Through each enabled route whose gateway is connected, the system SHALL send its universe's frame
on every engine tick in which one of the universe's 512 values changed, and SHALL send it
unchanged at least once a second otherwise. A route SHALL send its frame at once when it starts
sending: switched on, its gateway connected or reconnected, or its settings changed.

#### Scenario: A static universe
- **GIVEN** an enabled route on a connected gateway, and nothing on its universe changing
- **WHEN** the gateway listens for 5 seconds
- **THEN** it receives the universe's frame at least 5 times and at most 6 times

#### Scenario: A fader moving
- **GIVEN** the same route
- **WHEN** the operator drags a fixture's Dimmer fader on that universe
- **THEN** each tick that changes the value sends a frame carrying it

#### Scenario: Gateway reconnected
- **WHEN** the route's gateway reconnects
- **THEN** the universe's current frame is sent on the next tick, without waiting for a change

### Requirement: A busy gateway skips frames instead of falling behind
When a gateway can't take more frames (Studio's queue to it is full, or its keepalive answer is
more than 250 ms late), the system SHALL skip the frames it would send to that gateway instead of
queueing them, and SHALL send each skipped universe's newest frame once the gateway takes frames
again. A frame the connection refuses SHALL count as skipped and SHALL NOT stop the other
universes or gateways from sending that tick. Routes on other gateways SHALL be unaffected.

#### Scenario: Overloaded gateway
- **GIVEN** a gateway that receives more frames than it can forward
- **WHEN** the show keeps sending for a minute
- **THEN** what the gateway forwards stays within about 1.5 seconds of the show instead of falling
  further behind, the indicator shows busy, and the session stays connected

#### Scenario: Two gateways, one busy
- **GIVEN** two connected gateways, one of them busy
- **WHEN** the next tick sends
- **THEN** the other gateway receives its frames as usual

### Requirement: A universe can go to several gateways
A universe's routes MAY go through different gateways (redundancy): each route SHALL send the
same frame through its own gateway, and one gateway being lost or busy SHALL NOT affect the
others.

#### Scenario: Backup gateway
- **GIVEN** a universe with one route through gateway A and one through gateway B, both connected
- **WHEN** gateway A stops
- **THEN** gateway B keeps receiving the universe's frames

## MODIFIED Requirements

### Requirement: Output keeps running while the show is paused or stopped
The system SHALL keep the gateway's copy of each routed universe current, through each enabled
route whose gateway is connected, while the show is playing, paused or stopped: frames go out as
values change, and at least once a second when nothing changes. Pausing freezes playback values;
it does not stop output.

#### Scenario: Pause during an effect
- **GIVEN** an enabled route of a universe on a connected gateway, while a dimmer effect plays
- **WHEN** the operator pauses the show
- **THEN** the gateway keeps receiving the frame at least once a second, with the dimmer values
  frozen where they were

#### Scenario: Edit while stopped
- **GIVEN** the show is stopped and a universe has an enabled route on a connected gateway
- **WHEN** the operator sets a fixture's Dimmer fader to 255
- **THEN** the next frame sent carries 255 on that fixture's Dimmer channel

### Requirement: Each frame carries the values of its tick
Each frame the system sends SHALL be the one produced after every running scene, effect and chase
has updated for that engine tick (about 60 per second), regardless of the order in which cues and
routes were started.

#### Scenario: Cue started after the stream
- **GIVEN** a universe that started streaming before any cue
- **WHEN** a scene setting Dimmer to 255 with no fade starts
- **THEN** the first frame sent after the scene's first tick already carries 255

### Requirement: Channel packets follow WSC
Each frame sent through an enabled route SHALL be one `STREAM_CHANNELS` packet carrying the
universe number, start channel 1 and the 512 channel values, with the TR and GW flags set and a
transport descriptor naming the route's protocol, interface, destination and parameters. An
Art-Net universe number SHALL be sent as its 15-bit port-address (Net × 256 + Subnet × 16 +
Universe).

#### Scenario: Art-Net packet
- **GIVEN** an enabled route: Art-Net over UDP to `10.0.0.20:6454`, universe 0.1.2
- **WHEN** the gateway receives the next packet
- **THEN** it is a valid `STREAM_CHANNELS` with TR and GW set, universe 18, start channel 1, 512
  values, and a UDP transport to `10.0.0.20:6454`

### Requirement: A gateway shows its state
A gateway's row SHALL show its state (a dot) and its round-trip time in ms while connected. Its
page SHALL say whether it is connected, connecting, trying again (with the attempt number) or not
connected, and show the system information the gateway sends (hostname, platform, uptime, CPU
load) while connected. While connected, its page SHALL also show its **Traffic**, updated every
second: the universes routed to it and how many of them are changing, the frames sent per second,
and the frames skipped per second, in amber when not zero.

#### Scenario: Connected gateway
- **GIVEN** a connected gateway
- **WHEN** the operator selects it
- **THEN** its page says it is connected with its round-trip time and shows the gateway
  computer's hostname, platform, uptime and CPU load

#### Scenario: Traffic of a static show
- **GIVEN** a connected gateway with 4 routed universes and nothing changing
- **WHEN** the operator opens its page
- **THEN** Traffic reads 4 universes, 0 changing, about 4 frames sent per second, 0 skipped

### Requirement: A gateway keeps a log
A gateway's page SHALL end with its log, filling the rest of the page: one line per event in
plain words with its time, newest at the bottom (connecting, connected, lost or unreachable once
per outage, refused packets, frames being skipped and keeping up again, disconnected), errors in
red.

#### Scenario: Restarted gateway
- **GIVEN** a connected gateway
- **WHEN** the gateway stops, then comes back
- **THEN** its log adds one "Connection lost" line, then "Connected to 127.0.0.1:4515"

#### Scenario: Overload in the log
- **GIVEN** a connected gateway
- **WHEN** it can't keep up for a few seconds, then catches up
- **THEN** its log adds one line saying frames are being skipped, then one saying it is keeping
  up again

### Requirement: The toolbar shows the output state
The toolbar SHALL show one output indicator: idle when no route is enabled, sending when every
enabled route's gateway is connected, connecting while one is connecting or reconnecting, busy
(amber) while a connected gateway with enabled routes has skipped frames in the last second, and
lost when a gateway with enabled routes is in error, has been reconnecting for more than 10
seconds, or is marked with an error. Lost SHALL show over busy, and busy over connecting. Clicking
it SHALL open the Outputs workspace.

#### Scenario: Gateway lost
- **GIVEN** every enabled route sending
- **WHEN** their gateway stops and doesn't come back within 10 seconds
- **THEN** the indicator shows lost, and clicking it opens the Outputs workspace

#### Scenario: Gateway busy
- **GIVEN** every enabled route sending
- **WHEN** a gateway starts skipping frames
- **THEN** the indicator turns amber and says a gateway can't keep up; it turns back to sending a
  second after the skipping stops
