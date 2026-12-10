# Proposal

## Why

The show Studio first opens with (also the **ASLS Demo** template) is 16 identical heads, one used
group, cues "Cue 0" to "Cue 9" and one chase. It shows little of Studio, nothing keeps it current,
and the app check relies on its contents, so it can't change without breaking unrelated checks.

## What Changes

- **A new demo show: a professional light show you can play.** A symmetrical rig lighting the
  stage and the audience, soft and dynamic moments, few colours:
  - **Ring:** 16 Clay Paky Sharpy in a circle at 8 m. **Floor:** 8 Sharpy in a line upstage.
  - **Washes:** 8 Robe LEDWash 600 on side booms. **Blinders:** 6 Elation CUEPIX WW4 (60%) and
    **Strobes:** 4 GLP JDC1 (60%) on an upstage truss, facing the audience.
  - Ten Master rows of short looping chases (1, 2 or 4 bars at 120 BPM) stepping looks on the
    beat or the bar, each row in one colour by energy; blinders and strobes only on the peaks.
  - A **Live** group sharing every fixture, with Layer cues to play by hand over any row
    (colour overrides, strobe, blinder hit and swell, beams over the crowd, tunnel, dim).
  - Presets: White, Cold, Tungsten, Red, Deep Blue, Home, Down, Audience, aimed shapes.
- **The demo is kept working:** an app check opens it, plays every cue, row and override
  without an error or an unsaved mark. A change that adds a feature users should find adds it
  to the demo (a definition-of-done line).
- **The checks get their own test show:** today's demo moves to `scripts/app/check.showfile.json`,
  served in place of the demo during the checks, and is kept matching what the checks need.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `showfile`: the demo show Studio opens with, what it holds, and that it plays cleanly.

## Impact

- Showfile format: none. A browser with a saved show keeps it; the new demo opens on first run or
  from File → New Showfile → ASLS Demo.
- Unsaved marker, playback, WSC output, web vs Electron: none (no gateway). Visualizer: 42
  fixtures in haze, frame rate checked in a browser.

Manual: `programming/palettes` (what the demo comes with), `rig/showfiles` (the ASLS Demo
template).

## Out of scope

- The manual's own demo show and its live previews.
- Pixel tubes (drawn as thin dots) and template thumbnails; a generator script.
