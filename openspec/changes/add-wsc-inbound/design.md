# Design

## Context

This work happens in the `asls-server` repo (WSC spec, SDK and gateway), not in Studio. Today:

- **Status requests:** `STATE_QUERY` has one type, KEEPALIVE. The gateway refuses any other
  type with a `STATE_ERROR` (`state.gateway.js`).
- **Transport descriptor params** are raw bytes (up to 255 each). The only keys are PRIORITY,
  TTL, BAUD_RATE, SEQUENCE and IFACE_IDX.
- **OSC:** the gateway only sends OSC (`osc.udp.js`, its own encoder). It never reads it.
- **MIDI:** the gateway can't read MIDI. `midi.driver.js` has no input, and the gateway has no
  MIDI library.
- **Sessions:** each client is a peer (`peer.js`). The gateway sends a peer only status answers
  and errors.
- **The local clone** is at `v2.2.0-rc.2` plus 9 commits, and can't fetch its remote. The
  latest release is `v2.2.0`.

Studio's side (unit 10b) uses the shapes chosen here.

## Goals / Non-Goals

**Goals:** LISTEN and UNLISTEN, OSC over UDP in, MIDI over USB in, the new params, and an SDK
release.

**Non-Goals:** choosing one MIDI device, other input protocols, a capability query.

## Decisions

1. **LISTEN reuses `STATE_QUERY`.**
   - New query types: LISTEN (`0x0010`) and UNLISTEN (`0x0011`).
   - The query sets TR = 1 and carries a transport descriptor saying what to listen to:
     - OSC: protocol OSC, interface UDP, IPv4 address `0.0.0.0` and the port;
     - MIDI: protocol MIDI, interface USB, no address (all inputs).
   - The answers are the ones the gateway already sends:
     - a `STATE_ANSWER` when it listens, with JSON data `{ listening: { protocol, port } }`.
       Clients tell it apart from a keepalive answer by that data, because WSC has no query id
       yet (wishlist);
     - a `STATE_ERROR` when it can't, with a new error code `LISTEN_FAILED` (`0x000C`) and a
       message saying why ("Port 8000 is in use").

   Why not a new message type: a status query already has the request-and-answer flow, and
   older gateways already refuse unknown query types cleanly.
2. **New params in the transport descriptor:**

   | Param | Code | Holds |
   |---|---|---|
   | `OSC_PATH` | `0x06` | the path, as UTF-8 text |
   | `MIDI_CHANNEL` | `0x07` | 1 byte, 1 to 16 |
   | `MIDI_NOTE` | `0x08` | 1 byte, 0 to 127 |
   | `MIDI_CC` | `0x09` | 1 byte, 0 to 127 |

   This follows spec 04's rule: the address says what a message is for, and protocol details go
   in the transport descriptor.
3. **Inputs are sent with the address `network.custom.input`.** It's a fixed word that only
   means "an input the gateway heard". The client decides what it drives.
4. **Values:**
   - **OSC:** the first argument keeps its type (F32, I32 or BOOL). A message with no argument
     sends BOOL true.
   - **MIDI:** sent as F32 from 0 to 1. A note on sends velocity / 127, a note off sends 0, and
     a CC sends value / 127.
5. **Listeners are shared.** The gateway opens one UDP socket per port and one MIDI input set,
   for all the clients asking for them. Each input goes to every client listening for it. A
   socket or input closes when its last client stops.
6. **MIDI library:** a maintained native module (`@julusian/midi`). It has to be packaged into
   the gateway's binaries (`scripts/build.js`). If a target can't package it, LISTEN for MIDI is
   refused on that target. OSC still works there.
7. **Spec text** goes into `core/spec` 04 (the query types and inputs), 05 (the params) and 06
   (listening ends with the session). The SDK gets the constants and helpers, and both release
   as 2.3.0.

## Risks / Trade-offs

- **[Native MIDI module in packaged binaries]** → The build is checked on macOS, Linux and
  Windows. If a target fails, MIDI is refused there, with an error that says so.
- **[A busy controller]** → Each input is one small packet on the control channel, with no
  queue. Controllers send at most a few hundred messages a second.
- **[Port 8000 taken]** → The `STATE_ERROR` says so, and the client shows it.

## Migration Plan

New gateway 2.3.0. Older clients never send LISTEN and see no change. Studio bundles 2.3.0 in
unit 10b's follow-up.
