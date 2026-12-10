# Proposal

## Why

A Colour cue, NOW line or colour preset on fixtures that make their colour with a wheel or a colour
macro (a Sharpy, a MAC 600's wheel, a MAC Aura's macro) shows black: the previews only read colour
mixing channels (RGB, CMY, white). The visualizer already shows these colours; the cue pool and the
preset lists don't. Found in the demo show, whose Ring and Floor colour cues are all black tiles.

## What Changes

- Colour previews read a fixture's colour the way the visualizer does: its mix (RGB, CMY,
  white); a colour macro's colour when its mix is off; a colour wheel's slot colour, filtering the
  mix (white light through the slot on a fixture without mixing); an open slot or a spinning wheel
  as white.
- This applies to every colour preview: a Colour cue's picture and its value line ("Red", "2
  colours"), the chase timeline's items, the Colour **NOW** line, and the swatches of colour
  presets in the colour picker's list.
- A value between two slots (a split range such as "Open → Red") shows the slot the visualizer
  shows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `grouping`: cue rows and NOW preview colour wheels and macros.
- `palettes`: colour preset rows show a wheel preset's colour.

## Impact

- Showfile format, unsaved marker, playback, WSC output, visualizer, web vs Electron: none.
- The colour picker, Spread and Record keep reading mixing channels only (what they write).

Manual: n/a: the manual already says rows and NOW show the colour; wheel fixtures now do.

## Out of scope

- Writing wheel slots from the colour picker or Spread (picking the nearest slot), colour effects
  on wheels, and colour temperature (CTO/CTB) tints in previews.
