# Timing and Playback

Studio runs every cue and chase on one clock, set in **BPM**. Durations are counted in **bars**,
not seconds, so a whole show speeds up or slows down with the tempo and stays in time. This page
explains the units; how to set the tempo and play the show is in
[Playing a show](/programming/playback).

## Beats and Bars

| Unit | Length |
| --- | --- |
| Beat | 60 ÷ BPM seconds: 0.5 s at 120 BPM |
| Bar | 4 beats: 2 s at 120 BPM, 4 s at 60 BPM |

Effect and chase durations are whole numbers of bars; fade times are in bars too, in steps of a
hundredth. An effect's **Freq** counts waveform cycles per
duration, so its speed follows the tempo too.

| At 120 BPM | Lasts |
| --- | --- |
| A scene with a **Fade in** of 1 bar | 2 s fade |
| An effect with **Duration** 2 and **Freq** 1 | one cycle every 4 s |
| A chase with **Duration** 4 | 8 s per pass |

**In the demo show** (120 BPM): *Warm wash* and *Sunset* fade in over 1 bar, 2 s. *Rainbow* runs
over 2 bars, one hue cycle every 4 s. *Ballyhoo* has **Freq** 2 over 2 bars: two circles in 4 s,
twice as fast. The chase *Story* lasts 8 bars, 16 s. At 60 BPM, every one of those takes twice as
long, and the cues still change on the same beats.

## Changing the Tempo

The tempo is the show's **BPM**, set in the toolbar, with **Tap Tempo** or from the console. While
the timeline plays with a [tempo lane](/programming/timelines#the-tempo-lane), the lane sets it
instead, and the show gets its own BPM back when the timeline stops.

Whenever the tempo changes while things play, by hand or along the tempo lane, everything goes on
from where it is at the new speed. A chase carries on from the bar it is at, an effect from the
point of its cycle, a fade from the level it reached. Nothing jumps. At 120 BPM, a chase 2 bars
into a 4-bar pass that drops to 60 BPM plays its third bar in 4 s instead of 2.

## Starting on the Bar

When you start a chase, its **Quantize** decides when it actually begins: on the next bar
(**1/1**), so chases started a little early or late still land together on the downbeat, on the
next half bar, beat or half beat (**1/2**, **1/4**, **1/8**), or at once (**None**). At 120 BPM,
**1/1** waits up to 2 s and **1/4** up to half a second. The setting is a chase's
([Chases](/programming/chases#chase-settings)).

## How Cues End

A scene fades in, then stays on until you turn it off, which fades it out (see
[Fade In and Fade Out](/programming/scenes#fade-in-and-fade-out)). An effect's **Loop Style**
decides what happens at the end of its duration:

| **One Shot** | **Loop** |
| --- | --- |
| Runs its duration once, stops | Repeats until stopped (the default) |

Fades start from what the fixtures show and end on what takes over: see
[How a scene fades](/programming/scenes#how-a-scene-fades) and
[Fading in and out](/programming/effects#fading-in-and-out).

While you play, the **Fade master** can retime the cues you turn on and off from the console
(faster, slower, or at once) without editing them; the cue pool, chases and the hits you hold keep
their own fades. See
[Timing changes live](/interface/console#timing-changes-live).

## What Plays Together

Every channel belongs to a **family**: **Intensity** (dimmer, shutter, strobe), **Colour**
(colour mixing, colour wheels, colour temperature), **Position** (pan and tilt) or **Beam** (zoom,
focus, gobos, prisms, iris, frost). A cue sets one family: the cue pool has a column per family,
and each column's **NOW** says where it comes from. Channels of no family (speeds, control) follow
the last press.

One rule decides who shows: **on each fixture, each family goes to what you pressed last**,
whatever group it comes from. A press is playing a cue, holding a flash, starting a chase or a
section. There is no priority to set. A cue that reaches only some fixtures of its group (blinders
only, in a group of washes and blinders) leaves the others to what already plays there.

- **A chase is one press.** It counts from when you press it, even when it waits for its
  **Quantize**, and its steps never count as new presses: a chase looping back never takes over
  from a cue you played after starting it. While it plays, a chase **holds the families its
  items play**, between its steps too.
- **Chases of a group play together.** A colour chase over a movement chase gives you both. A
  chase stops by itself once a chase started after it holds its families on every fixture it
  reaches, so starting one full look over another switches looks, on the new one's **Quantize**.
  A **section** starts a chase in every group at once and stops the others in each of those
  groups: a section change.
- **Letting go reveals what's underneath.** A chase covered by cues you played over it keeps
  running underneath. Stop them and it shows again, where it has got to. **Release**
  ([Group Controls](/programming/playback#group-controls)) stops every cue you played by hand in a
  group, giving it back to its chases.
- **Replace or Layer.** A cue's **Mode** says what happens to the cue it takes over. **Replace**
  turns that cue off once it has faded in over it on every fixture; it doesn't come back.
  **Layer** plays over it and gives its families back when you stop it. A chase is never turned
  off by a cue: it is only covered.
- **Turning a cue off** hands each fixture's family to what is still playing under it there, else
  lets it rest.
- **Fading looks mix.** While cues fade over each other, each brings the stage toward its own look
  by how far its fade has gone: a dim look under a blinder swell stays as it was until the swell
  is up, and comes back as the swell fades out. Wheels and shutters switch at once, to the newest
  look showing.
- **Fades start where the stage is and take the time left.** Stop a cue 10% into its Fade In and
  it fades out in about a tenth of its Fade Out; press it again while it fades out and it goes
  back up over the rest of its Fade In. Nothing jumps, however fast you press. A cue you press
  again after something else covered it is a new press: it fades in again, on top, from what the
  stage shows.
- **A family nobody holds rests.** Intensity goes back to where the fixture started (its dimmer
  at 0, its shutter as its file sets it), whatever a recorded or opened scene left there;
  colour, position and beam stay as they were when their last
  cue stopped (even half way through a fade, or on an effect's last step) until another cue takes
  them, and NOW reads "kept:" with that cue.
- **Flashes.** A **Temporary** cue covers what it reaches while you hold it, then hands it back; it
  never turns a cue off.
- **Above every cue:** what you set by hand in the universe view (the
  [programmer](/programming/playback#the-programmer)), and above that,
  [parked](/programming/playback#parking-a-channel) channels.
- **Then the masters:** each group's knob, **Isolate** and **Blackout** scale what its cues send,
  and the grand master and DBO scale everything, on the way out. They never change what the cues
  hold ([Group Controls](/programming/playback#group-controls)).

**In the demo show:** start *Warm wash* in Intensity, Colour and Position. Start *Rainbow* in
Colour (Replace): it takes the colour, and *Warm wash*'s colour, left with nothing, turns off; its
level and aim play on. Start *Ballyhoo* in Position (Replace): the heads move, and *Warm wash*'s
aim turns off. Stop *Ballyhoo*: nothing holds Position any more, so the heads stay where it left
them ("kept: Ballyhoo").

- Pausing freezes every cue and chase where it is; output keeps running.
