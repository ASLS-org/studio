# Design

## Context

Sending today (`@asls/wsc-client` / `@asls/wsc-sdk` 2.2.0): `Live.onFrame` →
`UniversePool.processFrame()` packs each universe's reused `frame` (`Uint8Array(512)`) and calls
`OutputPool.forward(universeId, frame)`, which walks the raw `_sending` entries
(`{ route, gateway }`, rebuilt by `refresh()`) and calls `route.forward(client, frame)` on every
connected gateway: one `STREAM_CHANNELS` packet (`{ universe, startChannel: 1, values }`, flags
TR + GW, the route's transport) per route per tick. `WscClient.send()` serializes it onto the
`WSC!DC:STREAM_CHANNELS` data channel, opened with the WebRTC defaults (reliable, ordered), and
throws when the browser's buffer for it is full.

Bench (epic, 2026-12-02): Studio's side costs 1.3 ms per tick at 256 universes; the bundled
gateway saturates near 9 MB/s (~300 universes every tick) and queues inside itself, so the
browser's `bufferedAmount` stayed small (≤ 205 KB) while the delay reached 1 to 3 s. Its
keepalive answers were delayed by the same backlog, until the session was lost.

## Goals / Non-Goals

**Goals:** send only what changed (plus a 1 s refresh); never queue to a busy gateway; never let
one send stop the tick; show traffic and overload; keep the per-tick path allocation-free.

**Non-Goals:** changes to `@asls/wsc-*` or the gateway (upstream wishlist); a rate cap below the
tick; sACN priority, input, discovery (unit 10d); anything saved.

## Decisions

1. **Change detection in `OutputPool`, per universe.** `refresh()` keeps one raw state per routed
   universe: `last` (`Uint8Array(512)`, kept across refreshes by universe id) and `changedAt`.
   A new `OutputPool.startFrame(now)` is called once per tick by `UniversePool.processFrame()`
   before the loop (the sink's optional hook). `forward(universeId, frame)` compares `frame` with
   `last` (stops at the first difference, then `last.set(frame)`): ≤ 512 compares per universe,
   ~0.1 ms at 256 universes, no allocation. *Alternative:* `packFrame` flags its writes: touches
   the packing hot path and the masters; rejected.
2. **Per route: `pending` and `sentAt`** on the raw `_sending` entry. A changed universe sets
   `pending` on its entries. An entry sends when `pending` or `now - sentAt >= 1000`; a send
   clears `pending` and sets `sentAt`; a skip leaves `pending`, so the newest frame goes next.
   `refresh()` (route switched on, settings changed) and a gateway's (re)connection set
   `pending` on its entries: they send on the next tick.
3. **Busy, per gateway, decided once per tick** (in `startFrame`, before any send, so one tick's
   own burst never counts): `WscGateway.busy(now)` is true when
   - the stream channel's `bufferedAmount` exceeds `BUSY_QUEUE_BYTES` = 64 KB (what the
     previous ticks left unsent; read from the client's `dataChannels` map, label
     `WSC!DC:STREAM_CHANNELS`, never `getDataChannel`, which would open one), or
   - a keepalive is in flight for more than `LATE_MS` = 250 ms (`_query.sentAt`; answers take
     1 to 5 ms when the gateway keeps up). This is the only signal of a backlog inside the
     gateway.
   While busy, every entry on that gateway is skipped (counted). *Alternative:* adaptive rate
   (halve when late): more tuning for a case the upstream fix removes; rejected for now.
4. **A refused send is a skip.** `route.forward` is wrapped in `try/catch` in `OutputPool.forward`:
   the entry stays `pending`, the skip is counted, the loop goes on. No logging per tick.
5. **Traffic counters are raw, published once a second.** Each gateway keeps raw `sent` and
   `skipped` counts. Its existing 1 s keepalive timer (runs only while connected) publishes
   `session.traffic = { universes, changing, sent, skipped }` (reactive, never saved): `changing`
   counts its universes with `changedAt` in the last second. Nothing reactive is written per tick.
6. **Skipping in the log:** at publish, the first second with skips adds "Can't keep up: frames
   are being skipped" (error); the first second without after that adds "Keeping up again"
   (success).
7. **`OUTPUT_STATE.BUSY = 'busy'`:** `OutputPool.state` returns it when an active, connected
   gateway's `session.traffic.skipped > 0`; order lost > busy > connecting > sending. The toolbar
   colours it `--accent-amber`, a new token with a value per theme (`--accent-orange` is almost
   `--accent-red`, the lost colour; connecting keeps `--accent-gold`; the token stays out of the
   colour palette), tooltip "A gateway can't keep
   up: frames are being skipped".
8. **Traffic on the gateway page** (`outputs.side.gateway.vue`): an `outputs-row section="Traffic"`
   above "Gateway computer", with label/value rows like that section: Universes ("4, 0
   changing"), Frames sent ("4 /s"), Skipped ("0 /s", amber when not zero, using the log's
   error/warning colour class pattern). Shown while connected. No change to the flow's rows.
9. **Redundancy** needs no code: `refresh()` already lists one entry per route, each with its own
   gateway; the busy and pending state is per entry, so one gateway can't hold another back.

## Risks / Trade-offs

- **Keepalives every 1 s detect a gateway backlog late**: under sustained overload the delay can
  reach about 1.25 s before skipping starts, then drains; it no longer grows without bound and
  the session stays up. The upstream fix (newest frame per universe in the gateway) removes it.
  The bench at 384 and 512 universes verifies the bound.
- **`dataChannels` is internal to `@asls/wsc-client` 2.2.0.** If it is missing, `busy` falls back
  to the keepalive signal only; the skill `wsc-output` notes the dependency.
- **Receivers that time out quickly:** a 1 s refresh is within Art-Net and sACN practice
  (sACN's loss timeout is 2.5 s).
- **A skip on a static universe** delays its refresh by one tick at most: harmless.
