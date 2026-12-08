# Proposal

## Why

Operators want to run Studio from MIDI and OSC controllers (unit 10b, `add-control-mapping`).
Studio never speaks OSC or MIDI itself: the gateway does. But today a gateway only sends. Nothing
in WSC lets a client ask a gateway to listen, and nothing describes where an input came from.

This unit is work in the WSC spec and the gateway (`asls-server`), not in Studio. It is built
side by side with 10b.

## What Changes

- **A listen request.** A client asks a gateway to listen on a protocol, interface and port (OSC
  over UDP) or device (MIDI over USB). The gateway answers yes, or refuses with a `STATE_ERROR`.
  It stops listening when the client asks, or when the session ends.
- **Each input reaches the client as a `CONTROL_PARAM`.** Its transport descriptor says where it
  came from. New descriptor params: `OSC_PATH`, `MIDI_CHANNEL`, `MIDI_NOTE`, `MIDI_CC`.
- **Values:**
  - OSC: the value as sent (a float stays a float, an int an int, true/false a boolean).
  - MIDI: 0 to 1 (a CC or velocity divided by 127). A note off is 0.
- **The SDK** (`@asls/wsc-sdk`) builds and reads the listen request and the new params.
- **Release:** a new gateway version, which Studio bundles once 10b is ready.

## Capabilities

### New Capabilities
- `wsc-inbound`: how a client asks a gateway to listen, and how inputs come back to it. Its spec
  text goes into the WSC spec (`core/spec`, 04 to 06) when the unit is built.

### Modified Capabilities

## Out of scope

- Inputs other than OSC over UDP and MIDI over USB: MSC, MIDI over the network, HTTP, keyboard.
- Sending feedback to controllers (unit 10f).
- Passing messages from one client to another.
- More than OSC for `CONTROL_CUE` going out (unit 8).

## Impact

- **Studio:** none until the new gateway is bundled. Studio's side is unit 10b.
- **Showfile, unsaved marker, live playback, visualizer:** none.
- **WSC output:** the gateway gains listeners. Sending is unchanged.
- **Web vs Electron:** the desktop app bundles the new gateway (`WSC_VERSION`). In the browser,
  operators run it themselves.
- **Access:** the local `asls-server` clone can't fetch from its remote. That has to be fixed
  before this unit starts.

Manual: n/a in this unit: nothing in Studio changes. Unit 10b updates `rig/outputs` (What's
verified) when it bundles the new gateway.
