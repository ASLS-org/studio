# Design

Written for the show's content: no engine, UI or visualizer code changes. It fixes the rig, looks,
sections and live overrides before building; they were explored with visual sketches (Orbit,
Cathedral, then the pro rig with blinders, strobes and side washes).

## Context

- The visualizer is beam-centric (narrow beams in haze, gobos and prism read best); library pixel
  tubes draw as thin dots (dropped). Brightness follows light per solid angle (`fix-beam-brightness`):
  a blinder or strobe aimed at the audience at full whites out the view, so they play at 60%.
- Wheels snap during fades (`add-snap-channels`); previews show wheel colours
  (`fix-wheel-colour-previews`); a Master row hands over on its chases' start
  (`fix-master-row-handover`).
- The Sharpy's colour wheel has split ranges: values come from exact slot labels (Open 2, Red 10,
  CTO 260 96, CTB 8000 113, Blue 121).
- A group plays one chase at a time: live overrides are Layer cues in their own group, which
  shares the fixtures and hands back to the row underneath when released.
- Scenes are recorded as an operator would: values through the programmer, then Record (one scene
  per family), presets applied live so scenes stay linked.

## Goals / Non-Goals

**Goals:** a show that covers the stage and the audience's view, soft and dynamic looks that
flow into each other, a live layer to play by hand, few colours, about 40 fixtures.

**Non-Goals:** a concert rig with performer specials, colour variety, pixel mapping.

## Decisions

**Rig** (metres, audience at -Y):

| Group | Fixtures | Place | Universe |
|---|---|---|---|
| Ring | 16 Clay Paky Sharpy, Standard | circle r 5 around (0, 1), z 8, hung | Beams (1-256) |
| Floor | 8 Sharpy, Standard | line y 4, x -7 to 7 every 2, on the floor | Beams (257-384) |
| Washes | 8 Robe Robin LEDWash 600, 3rd (15 ch) | booms x ±10, y -1 and 2, z 2 and 4.5 | Stage (1-120) |
| Blinders | 6 Elation CUEPIX Blinder WW4, 7-channel | upstage truss y 7, z 8.5, x -6.25 to 6.25 | Stage (121-162) |
| Strobes | 4 GLP JDC1, Compressed Pro (14 ch) | same truss y 6.6, x ±2.5 and ±7.5 | Stage (163-218) |
| Live | all 42 | | |

Blinders and strobes face the audience (aimed at x × 0.6, y -12, z 2).

**Presets:** colour White, Cold, Tungsten, Red, Deep Blue, saved per fixture (Sharpy wheel slots,
LEDWash RGBW). Position: Home, Down, Audience (every show); Tunnel, Twist, Cone, Iris, Crown and
Crowd (ring and floor over the audience); Fan (floor); Stage and Wide (washes across the stage,
up into the haze).

**Levels:** blinders at 60% (Dimmer 153, warm-white cells at full, shutter Open); strobes at 60%
(white beam dimmer 153, duration 40, rate 200 to strobe or 0 for a burst, the colour plate off).
An Atomic 3000 was tried first: its file has no lens, so it drew as a 25° spot of 45,000 lm aimed
at the audience and whited out the view even at 35%; the JDC1's 86-148° lens spreads it.
Washes: Shutter Open 240.

**Cues** (soft waves are sines; squares only in the Climax):

- Ring: Full, Low, Orbit (sine phased round the ring), Pulse (sine, twice a bar); the five
  colours (linked); Tunnel, Twist, Cone, Iris, Crown (linked), Spiral (pan and tilt phased);
  Clean, Frost, Gobo Prism, Prism Spin.
- Floor: Full, Low, Breathe (slow sine), Chase (from the centre); White, Tungsten, Red; Up, Fan,
  Crowd (linked), Sweep (tilt from the centre); Clean, Gobo.
- Washes: Full, Low, Breathe (phased sine); Deep Blue, Cold, Tungsten, Red (linked), Drift (blue
  to cyan, 8 bars); Stage, Wide (linked); Flood, Spot (zoom).
- Blinders: Glow (15%), Swell (60%, 4-bar fade in), Hit (60%, Expo fade out); Warm (cells full).
- Strobes: Strobe (60%), Flash (a burst, fade out).
- Live (all Layer, short fades): Red Out, Cold Out, Tungsten Out, Blue Out (Ring, Floor, Washes);
  Strobe All (strobes, and the Sharpys' shutters strobing); Blinder Hit, Blinder Swell; Crowd
  (ring and floor over the audience); Tunnel; Dim (Ring, Floor, Washes at 30%); Blackout (every
  fixture at 0), last: loading a show writes its scenes' values onto the fixtures in order, so the
  show opens dark and every dimmer rests at 0 (a level written last would light the rig at open
  and become the level it rests at).

**Chases** (first tried as six 16-bar sections; chases are short loops, so: one Master row per
look, each group's chase 1, 2 or 4 bars on Loop, Quantize 1/1, stepping on the beat or the bar; a
group with nothing on a row stops when it plays). Every chase on a row has the row's colour, on one
blue-to-orange arc by energy, never a group's own: calm blue, build light blue, drive and prism
orange, hot maroon, fade dark purple. Groups are coloured by role: the Sharpy groups sibling
purples (Ring violet, Floor dark purple), Washes teal, Blinders gold (warm white), Strobes light
blue (cold flash), Live pink (the performer's); universes follow (Beams violet, Stage teal).

| Row | Colour | Ring | Floor | Washes | Blinders | Strobes |
|---|---|---|---|---|---|---|
| 0 | blue | Halo 4: Cone, White, Low, Frost | | Night 4 | | |
| 1 | light blue | Tunnel Step 2: Tunnel / Twist per bar | Rise 4 | Cool Rise 4: Deep Blue / Cold | Swell 4 | |
| 2 | orange | Twist Pulse 1: Twist / Cone per half bar, Pulse | Fan Step 1 | Red Cold 2 | Hits 2 | Accent 2 (Flash) |
| 3 | orange | Crowd Swing 2: Crowd / Tunnel, White / Red | Crowd 2 | Cold Flood 4 | Glow 2 | |
| 4 | orange | Prism 4: Iris, Gobo Prism / Prism Spin | Gobo Fan 4 | Amber 4: Tungsten / Drift | Warm Glow 4 | |
| 5 | maroon | Red Crown 2: Crown / Cone, Pulse | Red Sweep 4 | Red 2 | Pump 1 | Burst 2 (Strobe) |
| 6 | blue | Spiral 4: Spiral, Deep Blue / Cold, Orbit | | Drift 4 | | |
| 7 | maroon | Colour Run 1: White / Red per beat | Flicker 1 | Red Pump 1 | Beat 1 | Strobe 1 |
| 8 | light blue | Orbit Wave 2: Twist / Iris, Orbit | Wave 4 | Blue Wave 4 | | |
| 9 | dark purple | Fade 4: Tunnel, Tungsten, Low | | Fade 4 | | |

A cue held over the whole loop plays on across it (`fix-chase-loop-continuity`), so a look holds
and a Live override stays on top until released or stepped.

BPM 120, haze on, exposure 80.

## Risks / Trade-offs

- Frame rate with 42 fixtures in haze on Medium: checked in a real browser before finishing.
- Library data: the show depends on bundled OFL files (Sharpy, LEDWash 600, CUEPIX WW4, JDC1);
  a library update that renames them breaks the demo (`app:check --only demo` catches it).
- File size grows with recorded scenes; checked gzipped.
