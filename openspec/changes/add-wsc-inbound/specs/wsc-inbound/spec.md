# Spec Delta

## Purpose
Let a WSC client ask a gateway to listen for OSC and MIDI, and receive each input as a WSC
message that says where it came from. This is behaviour of the WSC spec and the gateway.

## ADDED Requirements

### Requirement: A client asks a gateway to listen
A client SHALL be able to ask a gateway to listen with a `STATE_QUERY` of type LISTEN. Its
transport descriptor names what to listen to:
- OSC over UDP on a port;
- or MIDI over USB, on all inputs.

The gateway SHALL answer with a `STATE_ANSWER` when it listens. It SHALL answer with a
`STATE_ERROR` when it can't, for example when the port is taken or the protocol isn't supported.
An UNLISTEN query SHALL stop it. A gateway SHALL stop listening for a client when that client's
session ends.

#### Scenario: Listen for OSC
- **WHEN** a client sends LISTEN for OSC over UDP on port 8000
- **THEN** the gateway answers with a `STATE_ANSWER` and listens on port 8000

#### Scenario: Port taken
- **GIVEN** another program uses UDP port 8000
- **WHEN** a client sends LISTEN for OSC on port 8000
- **THEN** the gateway answers with a `STATE_ERROR` that says the port is taken

### Requirement: Each input reaches the client
For every input it hears, the gateway SHALL send each client listening for it a `CONTROL_PARAM`.
Its address is `network.custom.input`. Its transport descriptor gives the protocol and the source:
- `OSC_PATH` for OSC;
- `MIDI_CHANNEL` with `MIDI_NOTE` or `MIDI_CC` for MIDI.

The value SHALL be:
- for OSC: the first argument as sent (float, int or boolean), or `true` when the message has
  no argument;
- for MIDI: 0 to 1, a CC value or a note's velocity divided by 127, with a note off as 0.

#### Scenario: An OSC fader
- **GIVEN** a client listening for OSC on port 8000
- **WHEN** a controller sends `/fader/1 0.7` to port 8000
- **THEN** the client receives a `CONTROL_PARAM` with the value 0.7, protocol OSC and
  `OSC_PATH` `/fader/1`

#### Scenario: A MIDI note
- **GIVEN** a client listening for MIDI
- **WHEN** a controller sends note on 36 on channel 1, velocity 127, then note off
- **THEN** the client receives 1, then 0, each with `MIDI_CHANNEL` 1 and `MIDI_NOTE` 36

### Requirement: Older clients and gateways keep working
A gateway SHALL keep forwarding streams and controls as before, whether or not any client
listens. A gateway without LISTEN SHALL refuse it with a `STATE_ERROR`, as it does for any
unknown query.

#### Scenario: No listener
- **GIVEN** a client that never sends LISTEN
- **THEN** the gateway sends it nothing more than before
