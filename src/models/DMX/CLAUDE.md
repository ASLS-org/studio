# DMX engine (src/models/DMX)

Use skill `dmx-model-change` for any change here. This file is the map.

## Object graph

```
Show (show.model.js, singleton via singletons/show.singleton.js)
├─ fixturePool  FixturePool → Fixture → Channel (runtime value per fixture)
│                Fixture.profile → shared, frozen FixtureProfile (src/models/fixtures/):
│                modes → channels { type, attribute, fine, capabilities, lookup }
├─ universePool UniversePool → Universe        (patch map, 512-byte frame; packed frames → sink)
├─ groupPool    GroupPool → Group
│                ├─ fixturePool (shared Fixture refs, via addExisting)
│                ├─ cuePool  CuePool → Cue → Scene | Effect
│                │            Scene: per-fixture channel values + Fade (Bézier in/out)
│                │            Effect: EffectPreset waves (sine/triangle/square), phase, spread
│                └─ chasePool ChasePool → Chase → CueItemPool → CueItem (bar-grid timeline)
├─ palettePool  PalettePool → Palette (named Colour, Position or Beam values per fixture)
│                aim.js: pan/tilt in degrees, aiming at a spot or a direction as the
│                visualizer draws it (OFL +pan one way, GDTF the other; invert and swap)
├─ master       Master: chase "rows" across all groups (sections: GO, Back, moveSection);
│                grand master, DBO, group factors
├─ sections     Sections (sections.model.js) → Section by row: name, colour (the palette's by
│                row until picked), kept groups; saved; a row is still chase n of every group
├─ targets.js   control targets: the playback controls by address (console, later mapping)
├─ timing.js    Timing: the Fade master's step and Snap (runtime, never saved), read by hand plays
├─ console      Console (console.model.js) → ConsolePage → ConsoleWidget (kind, target address,
│                mode, followFade, label, colour, cell rect); saved, undoable; placement checks (fits,
│                nearestFree)
├─ timeline     Timeline (timeline.model.js) → Clip (group id, chase uid, start/length/offset in
│                bars); saved, undoable; while it plays one Live animation starts each lane's
│                clip chase at a position (`Chase.cue(…, { at, loop })`, `Chase.seek`): no
│                Quantize, no fade-in from the chase's start; → TempoPoint (at, bpm; ramps
│                between points, two on a beat jump; to 0.001 BPM) sets `Live.bpm` per tick
│                while it plays (`bpmAt`, `secondsAt` / `positionAt`, inverses); `Show._bpm` is
│                the saved BPM, `tempoLocked` meanwhile; clips sit to `CLIP_GRID` (1/1024 bar);
│                → MusicLane → AudioClip (file hash, start/length/offset in seconds, gain,
│                fades, the song's bpm/downbeat/tempoConfirmed; runtime `missing`, `loading`);
│                `setSongTempo` (Apply) makes the lane follow a song. With music, the audio clock
│                leads (models/audio/audio.engine.js: `Live.useClock`, the playhead =
│                `positionAt(heard())`, heard = audio clock − reported latency − `outputDelay`);
│                → CameraShot (camera.shot.model.js: a view held in bars, its `ease` a `Fade`,
│                its drift; not in `end`); `cameraAt(position, out)` says what the camera does
│                there, without allocating; `loads` counts shows opened;
│                `positionNow()` for drawing per frame; `Show.play/pause/stop`, `transport`
├─ outputPool   OutputPool → WscGateway (plugins/wsc.connection.js) + DmxRoute (route.model.js)
└─ Live         live.model.js: singleton clock, BPM, tap tempo, animation pool
```

Enums live next to their model and are exported: `CUE_TYPES`, `CUE_STATES`,
`CUE_TRIGGER_STYLES`, `CUE_LOOP_STYLES` (cue.model.js), `LIVE_STATES` (live.model.js).

## Fixture profiles (src/models/fixtures)

- `fixture.library.js` (`FixtureLibrary.getProfile(source, manufacturer, model)`) is the only way
  to get a fixture definition; it caches one frozen profile per fixture type. Never fetch library
  JSON elsewhere.
- Sources: `ofl.adapter.js` (bundled OFL JSON; pixel blocks expanded per cell) and
  `gdtf.adapter.js` + `gdtf.archive.js` (`.gdtf` zip). GDTF files come from `gdtf.store.js`
  (IndexedDB, imported with `FixtureLibrary.importGDTF`), then the `public/gdtf/` bundle; neither →
  `MissingFixtureError`. Adapters, `channel.types.js` and `fixture.profile.js` stay pure (no Vue,
  Three.js, `import.meta`). GDTF profiles carry a geometry tree per mode (`mode.geometry`);
  wheel images and mesh files stay beside the frozen profile (`FixtureLibrary.wheelImages` /
  `modelFiles`) and reach the visualizer through `Show.patchSnapshot`, never `showData`.
- **Channel `type` keys and `qaIndex` are stored in showfile scenes.** `channel.types.js` keeps
  the original derivation (typos included); OFL pixel channels keep `type` = their name.
- A show whose GDTF type is missing asks through `MISSING_FIXTURES_EVENT` (show.model.js), then
  keeps each missing fixture as a placeholder (`placeholderProfile`): same id, address, groups and
  raw scene values, saved back unchanged. Fixtures save `channelCount`; a mismatch on load is
  reported (`Fixture.footprintChanged`).
- `Capability.getValue()` returns one reused object per capability: read it immediately. Entities
  the data doesn't give span their whole range and are flagged `implicit`. `Capability.label` is
  the range's short name (`fixtures/capability.labels.js`, set by the adapters, never saved).
- **Cells** (`fixtures/fixture.cells.js`): parts repeating a set of channels (GDTF geometries,
  OFL pixels; pixel groups and other channels are the whole fixture). Each `Channel` has `cell`
  and `kind` (type without the cell's name: OFL pixel types differ per cell, so compare on
  `kind`). Colour and Pan/Tilt per cell go through `cell.access.js`, shared by `Fixture` and the
  scene's `FixtureValue` (`getColor(cells)`, `setPanTilt(value, cells)`; `color` / `panTilt` are
  all cells). Effects write precomputed per-cell targets (`FXFixture.targets`), never quick
  accessors.
- Channels start at `profileChannel.defaultValue` (runtime only, never saved): GDTF's home value,
  OFL's `defaultValue` (DMX value in its `dmxValueResolution` or a percentage, spread over coarse
  and fine bytes), else 0; OFL Pan and Tilt always at the centre (127, fine 128: 0°, 0°). It is
  also where Intensity rests. Loading a scene writes the values it uses (active entries)
  onto its fixtures, so a show opens with its heads where their scenes last put them; unused
  entries stay in the scene only (also on Undo and Spread's Cancel). Effects write nothing until
  they play (`FXChannel.built`).

## Invariants

- **Shows on the device (show.store.js, IndexedDB `asls-shows`):** the saved show, the recovery
  copy of unsaved changes (written 2 s after edits settle and on `beforeunload`, cleared by a save
  or Discard) and versions (each Ctrl+S, discarded changes, the show before a restore; 10 per show
  name). Don't raise its database version: an older Studio in another tab blocks the upgrade.
  - `persistLocally()` is async and rejects with a short reason; the caller tells the operator.
    `_savedSnapshot` and `savedAt` change only once written.
  - `loadFromData` never saves. Opening (file, template, version) is `openShow`: load, save, and on
    a failure the previous show loaded back with its unsaved changes. Startup's `loadSaved` leaves
    the save as it is (saving again would drop the recovery copy).
  - `carryOver` reads the save of a Studio that used localStorage, only while the store holds none.
  - Records go to IndexedDB as plain objects, never Vue proxies.
- **Exported shows (show.package.js, `.asls`):** a zip of `show.json` (the showfile), the imported GDTF
  files the show patches and its songs. The showfile itself never holds them.
  - Opening adds the files first (`Show.installFiles`), then `openShow`: with no room, the show open
    isn't touched. A file missing or damaged in the zip is asked for, as with a `.json`.
  - Exporting must work when the storage doesn't: it is what a failed save tells the operator to do.
  - A blob the browser has no room for only fails when read: `write` reads each step back. Read
    archives through their index (`unzipSync`), never fflate's stream: a `.gdtf` is itself a zip.
- **Serialization:** every persisted model exposes `get showData()`. `Show.showData` aggregates
  them; `Show.loadFromData()` rebuilds in this order: fixtures → universes (patch) → groups
  (fixtures, cues, chases) → outputs (gateways, then routes; a route missing its universe or
  gateway is dropped). References are serialized as ids and resolved through pools.
- **Undo (history.js):** recorded, never observed: no proxies, nothing per tick.
  - Saved fields are accessors whose setter starts `if (History.on) History.record(this, 'key')`
    (read through the getter, written back through the setter; the first value per step wins).
    A field holding several (route `settings`, fixture `parked`, scene `channelValues`) is
    one virtual accessor. Never edit a saved object in place (`Fade.setPoint`, not `cp.x =`).
  - Structural edits (pool add, delete, move; patch, repatch, mode; scene, effect and chase
    lists) run in `History.change(undo, redo, fn, label)`: nothing `fn` writes is recorded,
    so a larger edit made of them isn't replayed twice. Deletes stop and detach, never wipe
    (Undo puts the same object back); only a load frees (`History.loading`).
  - Constructors call `History.created(this)`: a new object records nothing until the step ends.
    Each model names itself for step labels (`static get historyName`).
  - Steps end at each gesture (toolbar) or `History.step(label, fn)`; loads pause and clear it.
    `History.revision` moves with each step kept, undone or redone: the toolbar compares the
    show with its save only then (serialising costs ~80 ms; a playing press records nothing).
  The unsaved `*` compares `Show.showData` with the last save (`Show.refreshSaveState()`), so keep
  playback/runtime state out of `showData`.
- **Reactivity:** `$show` is deeply reactive. Wrap render objects stored on models (3D instances)
  in `markRaw` where they are created.
- **Output remap:** `Universe.packFrame` writes each address from
  `channels[channel.outputSource]`, as `255 - value` when `channel.outputInvert`; `Fixture.setupOutput`
  sets both from `invertPan` / `invertTilt` / `swapPanTilt` (saved). Programmed values never change.
- **Programmer and Park (programmer.js):** two runtime fields per `Channel`, `programmed` and
  `parked` (DMX or `null`), applied only in `Universe.packFrame` (parked, else programmed, else
  `value.DMX`; `Channel.output` is the same). Playback keeps writing `value` underneath, so Clear
  is `programmed = null`. Hand edits go through `Programmer.run(fixtures, write)`: while
  `Programmer.writing`, `Fixture.setChannel` stores into `programmed` (checked before
  `Claims.writer`). Park is `Fixture.park` / `unpark`, saved as `showData.parked` (index → value);
  the programmer is never saved and `Programmer.reset()` runs on show clear. The UI reads
  `Programmer.state` (reactive id lists), not the channels; `Programmer.snapshot` / `restore`
  put back values and links (Spread's Cancel). **Record** (`record.js`) writes the values on
  stage of a group's fixtures into scenes (one per family, `writeEntry`) in one `History.step`,
  then clears those channels; it plays nothing.
- **Palettes (palette.model.js, palettes.js):** copy, then link. A scene's `FixtureValue` keeps
  real values plus `palettes` (`{family: paletteId}`, saved only when not empty); applying or
  updating a palette writes its values into linked entries (`Palettes.update`, one step), so
  playback never reads palettes. `valuesFor(fixture)`: its own saved values, else a saved
  fixture's of the same type (`Palette.typeOf`), else `lookFor` (the model-free `look`: rgb mix,
  angle via `cell.access`, an aimed Position look `{ aim: {x, y, z} }` worked out per fixture
  with `aim.js`, beam kinds; `fillLook` builds a missing one on load), else null.
  `update` replaces only the models it saves. Scene editor edits unlink their
  family; `Programmer.links` remembers what was applied live, and Record keeps a link while the
  held values still equal the palette's (`Palettes.heldPalette`).
- **Masters (master.model.js):** applied in `Universe.packFrame` too, never written to channels
  (they'd leak into fades, kept values and the rest). `Master.prepare()` runs once per tick
  (`UniversePool.processFrame`) and sets each group's raw `output.factor` (knob, Blackout,
  Isolate) and `grand` (grand master, DBO). Cues reach their group's factor as `cue.output`
  (`CuePool`), tokens as `token.output`. `scaledLevel` scales a channel marked `scale`
  (`Fixture.setupScales`: `'level'` dimmers, else additive colour on a dimmerless fixture;
  shutters never) by its slot's group (blended while fading) × grand, the programmer by grand
  only, 16-bit pairs as one value; parked channels skip it. Masters are runtime only (never in
  `showData`).
- **Raw references:** what playback walks holds raw fixtures (`toRaw`): the fixture pool, a
  universe's patch, scene values, effect waves. A proxy stored there sends every channel write of
  the tick through Vue (ten times slower). `Show.genShowFile` reads the raw show for the same reason:
  it runs after every click and key.
- **Frames:** `Live.onFrame(fn)` callbacks run after the animations on every tick, also while
  paused or stopped. `UniversePool` uses one to pack each universe's persistent `frame`
  (`Uint8Array(512)`) and hand it to `UniversePool.sink` (the output pool, raw), which sends it on
  the universe's enabled routes when it changed, else once a second, and skips a busy gateway
  (skill `wsc-output`). Output, and later the visualizer, read
  frames, never channel objects.
- **Live:** `Live.add(updateFn, quantize = 0, fps = 60, onReady)` returns an id. With `quantize`
  (in beats, fractions allowed) the callback starts on the next multiple of that many beats of
  Live time. Chases store their Quantize as an option index and convert it with
  `CHASE_QUANTIZE_BEATS`. Always pair it with `Live.remove(id)`.
  **Live time is tempo time:** `Live.time` advances `dt × bpm / REFERENCE_BPM` (120) a tick, and
  `beatDuration` / `barDuration` are fixed (500 / 2000 ms of Live time), so a BPM change only
  changes the clock's speed and nothing playing jumps. Never compare `Live.time` or `barDuration`
  with real time (`performance.now`): seconds on screen come from the BPM (`Timeline.secondsAt`).
- **Fades:** `Fade.getValue(time, duration)` solves the Bézier for time (x(t) = time fraction,
  Newton then bisection, no allocation) and plays y(t), so playback matches the drawn curve.
  Presets are indexed in `FADE_PRESETS` order (stored in showfiles): append, never reorder.
  Control point Y may overshoot (−1 to 2); scenes clamp each written value to 0–255 (the universe
  frame is a `Uint8Array`, which would wrap).
- **Merge (claims.js, families.js):** cues never write channels directly while they play.
  - **Families.** `familyOf(channel)` sorts channels by GDTF attribute into Intensity, Colour,
    Position, Beam (else -1: newest writer wins). `Fixture.setupFamilies()` gives each fixture one
    raw **slot** per family. Family sets are arrays of 4 booleans (lint forbids bitwise ops).
  - **Tokens.** Each play (`cue(true)`, a chase item entering in `playItem`) takes a raw token
    (`Claims.take(cue, { layer, temporary, stamp, chase })`): its rank is `(stamp, seq)`, the
    **press** (`Claims.press()`: a cue played, a flash held, a chase or Master row started; a
    chase's items pass its `press`, so steps and loops never outrank a later press) then take
    order; no priority. Plus fade state (`factor`, `releasing`) and a `values` Map of what the cue
    last wrote. `Cue.play` wraps `update(t)` in `Claims.open/close`; `Fixture.setChannel` then
    only stores values (`Claims.write`), so skipped ticks keep them.
  - **Layers per fixture.** `close()` places a token in each slot it writes (`slot.layers`,
    sorted by rank, oldest first) and in its group's `familyStacks` (UI only: NOW, Covered);
    `release()` takes it out. On each fixture the last press wins, whatever its group. A layer is
    opaque when held at full (factor 1, not releasing) or an owner. A Replace token turns off a
    cue it covers on every fixture once faded in (`pendingOff` → `Cue.letGo`); Layer and Temporary
    tokens never do, and a chase's tokens are only turned off by their own chase's.
  - **Settle.** `Live.update` calls `Claims.settle()` after the animations: per live slot, fold
    the layers above the topmost opaque one, `v += (value - v) * factor`, from its value (or the
    base). Snap channels (`channel.snap`: wheels, prism, shutters, macros; `families.js` `snapOf`,
    set by `Fixture.setupSnaps`, runtime) take the highest showing layer's value. Nothing is
    remembered between ticks, so starts, stops and reversals never jump.
  - **Base and kept.** With no opaque layer, the base is rest: Intensity → `restValue` (the
    channel's start value, fixed), the others `fromValue`, the kept value. A slot is `kept` when
    no layer but releasing ones and owners is left: `fromValue` freezes at the stage (`keptFrom` =
    the cue that left, for NOW), and Intensity's base decays to rest along what's still fading out
    (`slot.k0`). `fromStage` re-solves `fromValue` so the stage doesn't move when a slot leaves
    kept or its layers re-rank (the fold is linear in its base). A slot nobody holds leaves
    `liveSlots`; there is no reset.
  - **Owners.** A chase that begins places an owner token (`Claims.own`, ranked with its press,
    `reach` = its Replace lanes' fixtures): it joins a slot as an opaque layer valued at the base
    once one of its items is at full there, so an earlier chase never shows between its steps.
    `Group.handOver` stops, per fixture through `reach`, chases pressed earlier once nothing of
    them shows (`Claims.stopWhenHidden`, `pendingStops`). Released when the chase stops.
  - **Re-press.** `Claims.raise(token)` re-ranks a releasing token as pressed now; covered, its
    factor restarts at 0 (it fades in from the stage). `covered` / `coverOf` are read by the UI.
  - **No direct writes.** Writes with no writer (scene editing, loading) go straight to the
    channel; the universe view writes into the programmer, so hand values never become the rest.
  - **16 bits.** `Claims.write` drops writes to fine channels: a 16-bit value arrives as one
    fractional value on the coarse channel (effects, the programmer, `Scene.update` with
    `coarse + fine / 255` via `FixtureValue` entries' runtime `fine` link).
  - **Programming is blind.** A click on a cue only opens it; only `cue()` and chase items play.
    There is no preview token.
  - **One family per cue.** `Cue.family` (saved key, one of `FAMILY_KEYS`) is its cue pool column.
    `Group.loadCues` splits an older cue (no family, or `LOOK_FAMILY` `'custom'`) into one cue per
    family it uses (`familyData(keeps)` on scenes and effects; the first part keeps the id and
    the channels of no family) and `Group.addChase(data, parts)` copies its lanes.
  - **Progress.** `Cue.progress` (a scene's fade factor, an effect's pass) fills its row;
    `stopProgress` records it when a play stops (stop, fade-out start, One Shot end, item let
    go): a kept cue's row shows it.
  - **Chips** read `cue.heldFamilies` (set on events), `usedFamilies` (from content),
    `holdsItem`; NOW (`views/utils/cue.now.js`) reads `group.familyStacks[f][0]`, else the slots'
    `keptFrom`. `Claims.reset()` runs on show clear; `CuePool.delete` stops and releases.
- **Cue fades:** every `Cue` has `fadeIn` / `fadeOut` (`Fade`, `duration` in bars, 0 = none;
  `Cue.buildFade`; an older scene's Fade In takes its saved Duration).
  - Every cue fades, scenes and effects in either Mode (`relative`, labelled Replace/Layer in
    the UI); a Replace cue turns off what it covers once faded in.
  - `Cue._update` computes one `fadeFactor` per tick (`computeFadeFactor`). The token carries it
    (`factor`, `releasing`), and the merge does the blending. Scenes and effects write plain
    values.
  - `cue(false)` with a Fade Out sets `IDLE` at once and keeps the Live animation until the
    release ends (`stopNow`).
  - A fade is a position on its curve (`fadeX0`, from `Fade.positionOf(level)`): a stop or a
    re-press midway goes on from the level reached, over the time left from there.
  - Scenes stay on until turned off (`endsAfterDuration` false). A One Shot effect ends at its
    Duration, fading out first when it has a Fade Out.
  - `cue()` on a running cue stops it, whatever the argument (the cue pool toggles with
    `cue(true)`).
  - A timed play (`cue(state, { timed })`, from `Targets` only: console keys, targets' Release)
    reads `Timing.bars()` when it starts (`handIn`) and when it is let go (`handOut`);
    `computeFadeFactor` uses `handInMS` / `handOutMS` (`null`: the cue's own). The cue pool, the
    group pool's Release and held presses (`held`: flashes, Hold keys) keep the cue's own fades,
    unless the key follows the master (`ConsoleWidget.followFade` → `hold({ timed })`).
    Items never read `Timing` (`itemFades`).
- **Chase items:** chases of a group play together, so item state lives **per lane**, never on the
  cue: each `CueItemPool` gets a raw `play` (`Cue.newPlay(chase)`: claim, active, time, length,
  carry, out, cut). `Chase.update` calls `CueItem.update(t, continues, runsOn, play)` →
  `Cue.playItem(..., play)` for the item under the playhead, and `cue.endItem(play)` once the
  item is left (faded out: released; else its token keeps its families until taken, the chase
  stops, or NOW naming it is clicked). The cue keeps its `plays`; `chaseActive`, `holdsItem`,
  `claims` and `itemClaim` are getters over them; `play(token, t, factor, releasing)` passes the
  fade state. Tokens carry their `chase` (NOW names it).
  - An item token a later Replace item of its chase turns off (`Cue.letGo`) sets its play's
    `cut`: the item stays off until the cue's next item (re-taking at once made two overlapping
    Replace items swap every tick).
  - The factor comes from `itemFades(lengthMS)`, the fades shrunk to fit; `play.out` marks the
    item's fade-out as releasing.
  - Items never call `cue()`. The timeline's item preview uses the same `itemFades`.
  - In a Loop chase an item reaching the end and its cue's item at tick 0 play as one
    (`Chase.runsOn` / `continues`): same claim, no fade at the join, time carried (`play.carry`),
    so a whole-loop look holds and an override on top stays on top. The wrap tick plays from 0.
  - A chase stopped, by hand or at a One Shot end, releases its lanes' plays and its owner; the
    cues' own plays by hand go on. `Group.release()` / `Show.release()` turn off cues played by
    hand (Release).
- **Pools:** `addRaw`, `addExisting`, `getFromId` (throws), `delete`, `clearAll`, plus a `listable`
  getter that shapes data for `uk-list`. New pools follow the same API.
- **Ids:** numeric and unique per pool. Getters coerce with `Number(id)`. A fixture or universe
  loaded from a show keeps its saved id (references point to it); new ones get the highest id + 1.
  A universe's id never changes after that (routes refer to it; the number sent is the route's).
  Addresses (`chStart`) are 0-based in the engine and showfiles; views show them 1–512
  (`views/utils/dmx.js`). Move patched fixtures only through `UniversePool.repatch(moves)` (checks
  the whole result, then unpatches and patches), never by writing `chStart`. Loading
  skips universe/group references to missing fixtures and reports the count.
  `Show.deleteFixture` finds the universe by membership and never stops halfway.
  Cues and chases also have a permanent `uid` (`models/utils/uid.js`, saved; made in the
  constructor when the data has none; never changed or reused: a chase's `id` is its row and
  changes when dragged). A copy of a cue's data for a new cue (`familyData`) must drop the `uid`.
- **Control targets (targets.js):** the show's playback controls (cues, chases, Master rows,
  group knob, Isolate, Blackout, grand master, DBO, Play/Pause, Tap, BPM) by address
  (`lighting.cue.<uid>`, `lighting.chase.<uid>`, `lighting.group.<id>.level`,
  `lighting.master.row.<n>`, `lighting.bpm`…), derived from the show on each read (no registry).
  `press` / `release` / `set` drive them through the same model methods as the app's buttons
  (`Cue.toggle`, `hold` / `letGoHold`, `Group.toggleChase`, `Master.cueRow`, `Show.togglePlay`,
  `tapTempo`): put a button's rule in the model, never in its widget. `Targets.onDrive` bumps the
  live ticker (set in `main.js`). `read` gives `active`, `value` and `waiting` (a chase or Master
  row pressed before its Quantize or the transport: `Chase.waiting`, runtime only). A cue target
  is its hand play only (`state`, `handCovered`, `toggle`), never what its chase items play; a
  press on a covered target toggles it as any other; the cue pool keeps `trigger()`. A held press
  is momentary (`hold` / `letGoHold`: `heldPlay`, the release stops only what the press
  started). `lighting.fade` is a level in `steps` (with `reset`, `read` adds `text`),
  `lighting.fade.snap` a held trigger.

## Known debt (don't copy these patterns)

- `show.model.js` is flagged `@todo Refactor whole class`. Keep additions minimal and well placed.
- `modifier.model.js` is marked for removal. Don't build on it.
- Several `console.log` calls remain; new code reports errors via `throw` or `EventBus.emit('app_error', err)`.
