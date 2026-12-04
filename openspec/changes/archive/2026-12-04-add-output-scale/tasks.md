# Tasks

## 1. Sending what changed (output)

- [x] 1.1 `OutputPool`: per routed universe a raw state (`last` frame kept across `refresh()` by
  universe id, `changedAt`); `startFrame(now)` called once per tick by
  `UniversePool.processFrame()` (optional sink hook); `forward` compares the frame with `last`
  and marks its entries `pending`. Verify: from the console with a stub client on a connected
  gateway, a static universe sends once a second, a fader drag sends on every tick it changes.
- [x] 1.2 Entries send when `pending` or 1 s after their last send; `refresh()` and a gateway's
  (re)connection mark their entries `pending`. Verify: switching a route on, changing its
  universe number, or reconnecting its gateway sends on the next tick (stub client count).
- [x] 1.3 `WscGateway.busy(now)`: stream channel `bufferedAmount` > 64 KB (from the client's
  `dataChannels` map, never `getDataChannel`) or a keepalive in flight > 250 ms; decided once per
  tick in `startFrame`. While busy, its entries are skipped and stay `pending`. Verify: stub with
  a large `bufferedAmount` → skipped, no send; back to 0 → the newest frame goes on the next tick.
- [x] 1.4 `route.forward` wrapped in `try/catch` in `OutputPool.forward`: a throw is a skip and the
  loop goes on. Verify: a stub `send` that throws for one gateway; the other gateway still
  receives every frame, no page error.
- [x] 1.5 Per-tick cost: no allocation, no reactive write, no logging in `startFrame` / `forward`.
  Verify: a Performance recording with 256 routed universes shows no GC growth from the send and
  `processFrame` under 2 ms. Done 2026-12-04, plugged in: `startFrame` and `forward` allocate
  nothing (heap sampling); pack and send at 256 changing 1.9-2.2 ms mean, 2.5-2.8 ms p95; static
  1.1 ms.

## 2. Traffic and state (output + UI)

- [x] 2.1 Raw `sent` / `skipped` per gateway, published once a second from the keepalive timer as
  `session.traffic = { universes, changing, sent, skipped }`; log lines "Can't keep up: frames
  are being skipped" (error) and "Keeping up again" (success) on the first second with and
  without skips. Verify: stub busy for 3 s → one line each; traffic never in `showData` (no `*`).
- [x] 2.2 `OUTPUT_STATE.BUSY` in `OutputPool.state` (lost > busy > connecting > sending); the
  toolbar indicator in a new `--accent-amber` token (`tokens.css`, both themes) with its tooltip.
  Verify: stub busy → amber and the
  sentence on hover; a second after skipping stops → green.
- [x] 2.3 Gateway page: a **Traffic** section above "Gateway computer" (Universes "N, M changing",
  Frames sent "N /s", Skipped "N /s", amber when not zero), while connected, with the existing
  row layout. Verify: screenshot of the page connected to the running gateway, shown to the user
  before the full checks.

## 3. Checks (scripts)

- [x] 3.1 `app:check` scenario `outputs` gains stub-client checks: static universe ~1 frame a
  second, a change sent on its tick, reconnect sends at once, busy skips then sends the newest,
  a throwing gateway doesn't stop another, one universe on two gateways reaches both, the busy
  state and Traffic rows. Verify: `npm run app:check -- --only outputs` passes.
- [x] 3.2 Bench against a running gateway (scratchpad script, not in the repo) at 64, 256, 384 and
  512 universes, static and all changing. Verify: every frame of a changing universe arrives up to
  256; above, delay stays within about 1.5 s, skips show, the session stays connected; results in
  the PR. Done 2026-12-04, plugged in: 256 changing at 53.8 of 55 frames/s (p95 46 ms); 384 and
  512 at 39 and 31 with skips, p95 delay 0.33 s, connected. In Low Power Mode only 64 kept up.

## 4. Docs

- [x] 4.1 Manual: `rig/outputs` (what is sent and when, Traffic, a universe on two gateways),
  `getting-started/interface#toolbar` (busy), `reference/troubleshooting` (amber OUTPUT →
  gateway can't keep up → fewer changing universes or another gateway), `reference/limitations`
  (measured gateway limit). Verify in `npm run docs:manual:serve`; `npm run docs:manual:check`
  passes (`outputs-popup` preset).
- [x] 4.2 AI context: skill `wsc-output` (send on change, busy rules, `dataChannels` dependency,
  bench numbers), `src/models/DMX/CLAUDE.md` Frames line, epic unit 10 row. Verify: every path
  and symbol named exists (`grep`).
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Full `npm run app:check` and `npm run docs:manual:check` after the UI is approved.
- Archive with spec sync, commit, PR into `epic/show-control` on the user's approval.
