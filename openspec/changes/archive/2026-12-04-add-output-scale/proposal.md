# Proposal

## Why

A bench (epic `show-control`, 2026-12-02) showed up to 256 universes all arriving through the
bundled gateway, but from about 300 the gateway queues everything: the stage falls 1 to 3 seconds
behind, then the session is lost, and nothing tells the operator. Studio sends every universe
every tick, changed or not, and never drops a frame, though WSC says streams drop rather than
queue.

## What Changes

- **Only changes are sent.** A universe goes out on the tick its values change, and unchanged at
  least once a second so receivers keep it. A route that starts sending (switched on, gateway
  connected) sends at once.
- **A busy gateway skips frames instead of falling behind.** When the browser's queue to a
  gateway is full, or its keepalive answer is late, Studio skips frames to it; the next frame
  sent carries the newest values. A failed send counts as skipped and never stops the tick.
- **Traffic on the gateway's page:** universes routed (and how many are changing), frames sent per
  second, frames skipped per second. Log lines when skipping starts and stops.
- **A fifth OUTPUT state, busy** (amber): "A gateway can't keep up: frames are being skipped".
- **Two gateways for one universe** (redundancy) checked and documented: it already works.

## Out of scope

- WSC fixes (unreliable stream channel, newest frame per universe in the gateway, `send()` not
  throwing): upstream wishlist in the epic.
- sACN priority, input merge, node discovery: unit 10d, waiting on gateway support.
- A cap below the tick rate (44 per second): at ~60 ticks a second it would mean 30 frames with
  jitter.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `output-wsc`: frames sent on change plus a refresh, busy gateways skip frames, Traffic on the
  gateway page and its log, the busy OUTPUT state, a universe on two gateways.

## Impact

- Showfile format: none. Unsaved marker: none (traffic is never saved).
- Live playback/timing: the send stays in the frame phase; it compares each universe's frame with
  the last one (no allocation) and sends fewer packets.
- WSC output: fewer packets; a busy gateway gets frames skipped instead of queued.
- Visualizer: none. Web and Electron alike.

Manual: `rig/outputs` (what is sent, Traffic, two gateways), `getting-started/interface#toolbar`
(busy state), `reference/troubleshooting` (amber OUTPUT), `reference/limitations` (gateway
limit measured).
