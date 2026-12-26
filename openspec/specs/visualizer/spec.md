# visualizer Specification

## Purpose

Defines what the 3D visualizer shows and how operators select and place fixtures in it, so the view
always matches what the hardware receives and fixture placement stays reliable.

## Requirements

### Requirement: The view shows the output values
The system SHALL render every patched fixture from the DMX values its universe outputs (0-255 per
channel), within one rendered frame of those values changing, whether they come from playback or
from operator edits, and whether the show is playing, paused or stopped.

#### Scenario: Effect on a dimmer
- **GIVEN** a group of moving heads with a dimmer effect looping at 120 BPM
- **WHEN** the show plays
- **THEN** each fixture's beam intensity in the 3D view follows its Dimmer channel value

#### Scenario: Fader edit while paused
- **GIVEN** the show is paused
- **WHEN** the operator drags a fixture's Pan fader in the universe view
- **THEN** the fixture's head turns in the 3D view as the fader moves

### Requirement: Selection highlights fixtures in the view
The system SHALL highlight in the 3D view exactly the fixtures selected in the panel in view
(the universe fixture pool, the group's fixture pool, or the scene's fixtures), and SHALL attach
the move/rotate gizmo to them when the selection asks for it. The highlight SHALL be an orange
outline around each selected fixture's body, 2 px wide on screen at any distance, with smooth
edges and no fill over the body; where another body hides it, the outline SHALL still show,
fainter. At Guides quality no outline SHALL be drawn: the selected fixtures show through their
labels and the gizmo. When the panel in view changes, or a selected fixture is deleted, the highlight and the
gizmo SHALL follow at once: no fixture SHALL stay highlighted from a panel that is no longer in
view.

#### Scenario: Select two fixtures
- **WHEN** the operator selects two fixtures in the universe fixture pool
- **THEN** both are outlined in orange in the 3D view and the gizmo is attached to them

#### Scenario: Same width near and far
- **GIVEN** a selected fixture
- **WHEN** the operator zooms out until it is a few pixels tall
- **THEN** its outline is still 2 px wide

#### Scenario: Hidden behind another fixture
- **GIVEN** a selected fixture behind another fixture from the camera's point of view
- **THEN** its outline shows through the front fixture, fainter than where it is in plain view

#### Scenario: Switch from a universe to a group
- **GIVEN** fixture 3 selected in universe 0, and group 1 whose remembered selection is
  fixtures 5 and 6
- **WHEN** the operator opens group 1
- **THEN** fixtures 5 and 6 are highlighted, and fixture 3 no longer is

#### Scenario: Delete a highlighted fixture
- **GIVEN** fixtures 3 and 5 selected and highlighted
- **WHEN** the operator deletes fixture 3
- **THEN** only fixture 5 stays highlighted

#### Scenario: Guides quality
- **GIVEN** the quality at Guides and labels on Selected
- **WHEN** the operator selects fixture 3
- **THEN** fixture 3 has no outline, its label shows in orange, and the gizmo attaches to it

### Requirement: Placement edits stay in sync
The system SHALL apply a fixture move or rotation made with the gizmo to the fixture's saved
position and rotation, and a value typed in the position tool to the 3D view, in centimetres and
whole degrees.

#### Scenario: Move with the gizmo
- **GIVEN** a selected fixture at X = 0 m
- **WHEN** the operator drags it with the gizmo to X = 2 m
- **THEN** the position tool shows X = 2, and the fixture stays at X = 2 after save and reload

#### Scenario: Type a rotation
- **WHEN** the operator types 90 in the position tool's rotation Z field
- **THEN** the fixture rotates to 90 degrees around Z in the 3D view

### Requirement: Beams light the stage as projectors
The system SHALL light the floor and set pieces with each fixture's beam, shaped by its field angle
and coloured and scaled by its colour and intensity (Dimmer 0-255), with every patched beam lit at
once. A beam at intensity 0 SHALL cast no light. The in-air beam cones stay as they are drawn today.

#### Scenario: Pan moves the light on the floor
- **GIVEN** a moving head aimed at the floor with its dimmer at 255
- **WHEN** the operator drags its Pan fader
- **THEN** the spot of light on the floor follows the beam in the 3D view

#### Scenario: Zoom widens the footprint
- **WHEN** a fixture's zoom goes from its narrowest to its widest field angle
- **THEN** its footprint on the floor grows to match the beam cone

#### Scenario: Forty beams at once
- **GIVEN** 40 patched moving heads, all with the dimmer at 255
- **WHEN** they are aimed at the floor and the walls
- **THEN** every one of them lights the surface it hits

### Requirement: Gobos show on lit surfaces
The system SHALL project the selected gobo of each fixture's gobo wheel into its light on surfaces,
at every quality level that lights surfaces. Wheel slots SHALL map to a built-in set of gobo
patterns by slot number; an open slot gives a plain round spot. Gobo rotation SHALL turn the
pattern, and focus or frost SHALL blur it.

#### Scenario: Select a gobo
- **WHEN** the operator sets a fixture's Gobo Wheel channel to its third slot
- **THEN** the light on the floor shows the third built-in pattern instead of a plain spot

#### Scenario: Rotating gobo
- **WHEN** a fixture with gobo rotation runs a rotation value
- **THEN** the projected pattern turns on the floor at a matching speed

#### Scenario: Frost
- **WHEN** a fixture's frost goes from 0 to 255
- **THEN** the projected pattern goes from sharp to blurred

### Requirement: Quality levels
The system SHALL offer four quality levels: Guides (unlit stage with beam guides), Low (light on the
floor only), Medium (light on every surface at reduced resolution) and High (light on every
surface at full resolution). Changing the level SHALL take effect without reloading the show.

#### Scenario: Switch level during playback
- **GIVEN** a show playing
- **WHEN** the operator changes the quality from High to Low
- **THEN** the floor footprints stay lit, the walls and set pieces are no longer lit, and playback
  continues without a pause

#### Scenario: Guides level
- **WHEN** the quality is Guides
- **THEN** the stage shows no beam light and every beam shows its guide

### Requirement: Adaptive quality
With the quality setting on Auto, the system SHALL choose the starting level from the device's
graphics capabilities, and SHALL lower the resolution, then the level, when frames take longer than
the refresh interval for a sustained period, and raise them again after a sustained period of spare
time, without switching back and forth.

#### Scenario: Software renderer
- **GIVEN** a browser that renders WebGL in software
- **WHEN** the visualizer starts with quality on Auto
- **THEN** it starts at the Guides or Low level

#### Scenario: Heavy rig on a weak machine
- **GIVEN** quality on Auto and a rig whose frames no longer fit the refresh interval
- **WHEN** this lasts for several seconds
- **THEN** the visualizer lowers its resolution or level until frames fit again

#### Scenario: No flicker between levels
- **GIVEN** quality on Auto and a frame time close to the refresh interval
- **WHEN** the visualizer runs for a minute
- **THEN** it does not switch level more than once in either direction

### Requirement: Quality setting is per device
The system SHALL provide a Quality setting (Auto, Guides, Low, Medium, High), a lighting resolution
scale and a render resolution (50%, 80%, 100%, default 80%) in the visualizer settings, SHALL keep
them on the device across reloads, and SHALL NOT store them in the showfile or mark the show unsaved
when they change. When the device cannot store them, the settings SHALL fall back to their defaults.

#### Scenario: Setting survives reload
- **WHEN** the operator sets quality to Low and reloads the app
- **THEN** quality is still Low

#### Scenario: Not part of the show
- **GIVEN** a saved show with no unsaved changes
- **WHEN** the operator changes the quality or the render resolution
- **THEN** the toolbar shows no unsaved marker, and opening the same showfile on another machine
  uses that machine's own settings

#### Scenario: Storage blocked
- **GIVEN** a browser that blocks site storage
- **WHEN** the visualizer starts
- **THEN** quality is Auto, the render resolution is 80%, and the visualizer works normally

#### Scenario: Render resolution
- **WHEN** the operator sets the render resolution to 100%
- **THEN** the view redraws sharper at once, without reloading the show

### Requirement: Beam guides
The system SHALL draw for each beam a guide showing its centre line from the lens to where it meets
the floor or the end of the beam, its cone edges and its footprint outline on the floor, in the
beam's colour. Guides SHALL stay sharp at any resolution scale. A Beam guides setting (Auto, On,
Off) SHALL control them; Auto shows them only at the Guides level.

#### Scenario: Guides on at High quality
- **GIVEN** quality on High
- **WHEN** the operator sets Beam guides to On
- **THEN** every beam shows its guide over the lit stage

#### Scenario: Dimmer closed
- **GIVEN** Beam guides shown
- **WHEN** a fixture's dimmer is at 0
- **THEN** its guide still shows, faintly, so its position can be set

#### Scenario: Low resolution
- **GIVEN** a resolution scale of 0.5
- **WHEN** guides are shown
- **THEN** the guide lines are as sharp as at a scale of 1

### Requirement: Render on demand
The system SHALL stop drawing new frames while nothing in the view changes (no DMX value change, no
camera move, no running visual animation such as strobe or gobo rotation), and SHALL resume within
one frame when something changes.

#### Scenario: Idle show
- **GIVEN** the show stopped, the camera still and no strobe or rotating gobo active
- **WHEN** a few seconds pass
- **THEN** the visualizer draws no new frames

#### Scenario: Wake on change
- **GIVEN** the visualizer is idle
- **WHEN** the operator drags a fixture's Dimmer fader
- **THEN** the beam's intensity follows in the 3D view as the fader moves

### Requirement: In-air beams follow the quality level
The system SHALL draw each lit beam in the air, in its colour and intensity and with its field
angle, at the Low, Medium and High quality levels, and SHALL draw no air beam at the Guides level.
Beams SHALL end where they meet the floor. At Medium and High a beam SHALL be hidden where a
fixture body stands in front of it.

#### Scenario: Low level
- **GIVEN** a moving head with its dimmer at 255 and haze density above 0
- **WHEN** the quality is Low
- **THEN** its beam shows in the air as an even haze cone from the lens to the floor

#### Scenario: Guides level
- **WHEN** the quality is Guides
- **THEN** no beam shows in the air, and the beam guides show as before

#### Scenario: Dimmer closed
- **WHEN** a fixture's dimmer is at 0
- **THEN** its beam does not show in the air at any level

### Requirement: Gobos show in the haze at High quality
At the High quality level, the system SHALL show each beam's gobo pattern in the haze as shafts
of light that match the pattern projected on the floor, turning with gobo rotation and blurring
with focus or frost. At Medium the gobo SHALL only soften the beam, and never darken a beam seen
along it; an open beam SHALL not be softened.

#### Scenario: Gobo shafts
- **GIVEN** quality High, haze density above 0 and a fixture showing a dotted gobo
- **WHEN** the camera looks along the beam
- **THEN** the beam shows separate shafts in the haze that line up with the dots on the floor

#### Scenario: Rotating gobo in the haze
- **WHEN** that fixture's gobo rotates
- **THEN** the shafts in the haze turn with the pattern on the floor

#### Scenario: Looking up a wide beam at Medium
- **GIVEN** quality Medium and a 60° blinder at full aimed at the camera, the camera inside its
  beam
- **THEN** the haze brightens smoothly toward the lens, with no darker disc around it

### Requirement: Haze settings
The system SHALL replace the Fogging settings with a Haze Density setting (0-100), saved in the
showfile: one uniform haze, without shape or motion. Density 0 SHALL hide every air beam; higher
density makes beams brighter in the air.

#### Scenario: No haze
- **WHEN** the operator sets haze Density to 0
- **THEN** no beam shows in the air, and light on the floor is unchanged

#### Scenario: Still haze
- **GIVEN** the show stopped and the camera still
- **WHEN** a few seconds pass at any quality level
- **THEN** the visualizer draws no new frames, whatever the haze density

#### Scenario: Haze saved with the show
- **WHEN** the operator sets Density to 40, saves and reloads the show
- **THEN** Density is 40

### Requirement: Older showfiles keep their fog look
The system SHALL open showfiles saved before Haze existed with haze Density 50, since their beams
always showed in the air; their fog settings are ignored.

#### Scenario: Fog disabled in an old showfile
- **GIVEN** a showfile saved with fogging disabled
- **WHEN** it is opened
- **THEN** beams show in the air with haze Density 50

#### Scenario: Demo show
- **GIVEN** the demo showfile (fog settings only)
- **WHEN** it is opened
- **THEN** haze Density is 50, and saving it writes the haze setting

### Requirement: Bloom and lens glow
The system SHALL draw a glow on the lens of each lit fixture at the Low, Medium and High levels,
sized from the lens and scaled by the beam's intensity and light output, and SHALL add a soft bloom
around bright beams and lenses at Medium and High. A lens seen from inside its own beam SHALL
glare: larger and brighter with the fixture's light output; seen from outside its beam, it SHALL
only glow dimly. A wide beam SHALL glare from anywhere in its cone, a narrow one only near its
axis. Cells that only glow SHALL get a glow sized from the cell, as bright as a lens's whatever
their light output.

#### Scenario: Lens glow
- **WHEN** a fixture's dimmer goes from 0 to 255
- **THEN** its lens glows brighter, in the beam's colour

#### Scenario: No bloom at Low
- **WHEN** the quality is Low
- **THEN** lenses glow without bloom spreading around them

#### Scenario: Pixel bar beside a moving head
- **GIVEN** a 12-cell pixel bar and a moving head, both at full white
- **THEN** each pixel glows small and bright, and the bar blends with the moving head instead of
  outshining it

#### Scenario: A blinder seen from the audience
- **GIVEN** a 60° blinder at full, aimed at the audience
- **WHEN** the camera is 20° off its axis, inside its beam
- **THEN** its face glares, larger and brighter than a Sharpy's lens seen from the same angle off
  the Sharpy's axis

#### Scenario: A narrow beam off axis
- **GIVEN** a Sharpy at full
- **WHEN** the camera moves from its axis to 20° off it
- **THEN** its lens goes from a strong glare to a dim glow

### Requirement: Air beam detail adapts first
With the quality setting on Auto at the High level, the system SHALL lower the detail of the air
beams before lowering the lighting resolution or the level.

#### Scenario: Slow frames at High
- **GIVEN** quality on Auto at High with full resolution
- **WHEN** frames stay slow for several seconds
- **THEN** the air beams lose detail first, and the resolution drops only if frames are still slow

### Requirement: Wider beams spread the same light
The system SHALL keep a beam's total light constant across its field angle: its light per solid
angle SHALL scale with 1 / tan² of its half angle, relative to a 25° beam, so zooming wider makes
its footprint and its beam in the air dimmer per area and zooming narrower makes them brighter.
Limits SHALL only apply far outside real fixtures (a factor of 0.005 to 200), so a 4° beam is
brighter per area than a 10° one and a 60° flood dimmer than a 30° wash.

#### Scenario: Zoom out
- **GIVEN** a fixture lighting the floor with its dimmer at 255
- **WHEN** its zoom goes from its narrowest to its widest field angle
- **THEN** its footprint grows and gets dimmer, and its beam in the air gets fainter

#### Scenario: Narrow beam beside a wide one
- **GIVEN** a Sharpy (3.8°, 7,950 lm) and a MAC Aura at its widest zoom, side by side at full
  pointing up in haze
- **THEN** the Sharpy's shaft is brighter per pixel than the Aura's beam, which is wider and
  fainter

### Requirement: Beams look smooth and directional
The system SHALL draw beams in the air with soft edges and without visible grain or blocky steps at
every level, brighter when looked at from in front of the fixture than from the side, and SHALL
keep overlapping beams from washing the view out.

#### Scenario: Looking into a beam
- **GIVEN** a beam in haze
- **WHEN** the camera moves from the side of the beam to in front of the fixture
- **THEN** the beam and its lens glow get brighter

#### Scenario: Low level edges
- **WHEN** the quality is Low
- **THEN** beam edges in the air are soft, without visible steps

### Requirement: Light from several beams mixes like real light
The system SHALL add the light of overlapping beams on a surface before applying the scene's tone
curve, so overlapping red, green and blue beams make white, red and green make yellow, and no
footprint shows a visible step where it overlaps another, at every level that lights surfaces.

#### Scenario: RGB overlap
- **GIVEN** three fixtures in red, green and blue whose footprints overlap on the floor
- **WHEN** the quality is Low, Medium or High
- **THEN** the overlap is white, pairs show yellow, cyan and magenta, and no layered edges show

#### Scenario: Grazing beam
- **WHEN** a fixture lights the floor at a grazing angle
- **THEN** its footprint shows in full, up to the end of the beam, without being cut

### Requirement: Exposure setting
The system SHALL provide an Exposure setting (25-400 %, default 100, saved in the showfile) that
scales the brightness of the beams in the air, their lens glow and bloom, and the light they cast
on surfaces through the scene's tone curve. 100 SHALL give the physically scaled result.

#### Scenario: Brighter view
- **WHEN** the operator raises Exposure from 100 to 200
- **THEN** beams and their footprints get brighter and still roll off smoothly instead of clipping

#### Scenario: Showfile without Exposure
- **WHEN** a showfile saved before Exposure existed is opened
- **THEN** Exposure is 100

### Requirement: Zoom follows the fixture's lens
The system SHALL turn a fixture's Zoom channel into its field angle within the fixture's lens
range: zoom values given as "narrow" / "wide" presets or percentages SHALL span the lens's
minimum to maximum angle, and zoom values given in degrees SHALL be used as the field angle.

#### Scenario: Preset zoom
- **GIVEN** a MAC Aura (lens 11-58 degrees, Zoom "wide" to "narrow")
- **WHEN** its Zoom channel goes from 0 to 255
- **THEN** its beam narrows from about 58 to about 11 degrees, never to a pinpoint

### Requirement: Every patched fixture shows in the view
The system SHALL draw every patched fixture in the 3D view, whatever its category, with a body
generated from the fixture's description: its category (moving head, can, bar, panel), its
dimensions, its pan/tilt axes and its beams or cells placed as described.

#### Scenario: OFL PAR
- **GIVEN** a patched OFL `Color Changer` with its dimmer at 255 and red at 255
- **THEN** the view shows a can sized from the fixture's dimensions, with a red beam lighting the
  floor

#### Scenario: OFL pixel bar
- **GIVEN** a patched OFL pixel bar
- **WHEN** a scene lights pixel 3 in blue and the others off
- **THEN** the bar shows its cells in a row, and only the third is blue

#### Scenario: GDTF moving head
- **WHEN** a GDTF moving head's Pan goes from 0 to 255
- **THEN** its yoke and head turn through the fixture's pan range, and the beam follows

### Requirement: Fixture bodies follow their parts
The system SHALL draw each part of a GDTF fixture with the mesh its imported file provides (glTF,
or 3DS converted on load), sized and placed to the part's model. A part without a usable mesh
(none, unreadable, or not fitting its model) SHALL use its GDTF primitive's shape (bundled base,
yoke and head; cylinder, sphere, conventional, scanner), else its role's shape.

#### Scenario: GDTF fixture described by primitives only
- **GIVEN** a patched GDTF moving head whose models name the Base, Yoke and Head primitives and no
  mesh file (for example the Fine Art FINE 380 BSW)
- **THEN** the view shows the bundled base, yoke and head parts, each sized to its model

#### Scenario: GDTF fixture with its own meshes
- **GIVEN** an imported GDTF moving head whose file holds glTF meshes for its base, yoke and head
- **WHEN** it is patched
- **THEN** the view shows the manufacturer's base, yoke and head, each sized to its model, and pan
  and tilt turn the yoke and head as with the generated parts

#### Scenario: GDTF fixture with 3DS meshes only
- **GIVEN** an imported GDTF fixture whose file holds 3DS meshes and no glTF mesh
- **THEN** the view shows those meshes, sized to their models

#### Scenario: A mesh that does not fit its model
- **GIVEN** an imported GDTF fixture with one mesh whose proportions differ from its model's
  length, width and height
- **THEN** that part is drawn with its primitive's shape and the other parts with their meshes

### Requirement: OFL moving heads keep the bundled model
The system SHALL draw OFL moving heads with the bundled moving head model's parts and proportions,
sized to their dimensions, with pan and tilt turning as before.

#### Scenario: OFL moving head
- **GIVEN** a patched OFL moving head with Pan at 160 and Tilt at 160
- **THEN** its beam points the same way as before this change, from a body sized to the
  fixture's dimensions

### Requirement: Each beam of a multi-beam fixture follows its own channels
The system SHALL drive each beam or cell of a GDTF or OFL pixel fixture from its own channels
(dimmer, colour, gobo, zoom), with fixture-wide channels applying to all of them, and SHALL show
every cell lit in its own colour on the fixture. The light a fixture casts on surfaces and in the
haze SHALL combine neighbouring cells that point the same way into a few beams, with their summed
intensity and mixed colour. Cells the fixture describes as not projecting SHALL cast no light.

#### Scenario: Beam colours
- **GIVEN** a patched multi-beam GDTF fixture
- **WHEN** a scene sets beam 1 to red and beam 2 to blue
- **THEN** the view shows a red and a blue beam from the same fixture

#### Scenario: LED wash
- **GIVEN** a GDTF LED wash with 37 cells, all at full white
- **THEN** its lens shows 37 lit cells, and it casts one beam

#### Scenario: Pixel cells
- **GIVEN** a GDTF pixel bar whose cells glow
- **WHEN** a chase lights its cells one after another
- **THEN** the cells light in sequence in the view, and they cast no beams

### Requirement: GDTF gobos show their real image
The system SHALL show a GDTF fixture's gobo wheel images on lit surfaces and, at High quality, in
the haze, in place of the built-in patterns, with rotation, focus and frost applied as for
built-in gobos.

#### Scenario: Real gobo
- **GIVEN** a GDTF fixture whose gobo wheel has images
- **WHEN** its gobo channel selects a gobo slot
- **THEN** the footprint on the floor shows that slot's image

### Requirement: Fixture model detail follows the quality level
The system SHALL draw each fixture type at the mesh detail of the quality level: low at Guides and
Low, standard at Medium, high at High, else the nearest available detail. A fixture type whose
meshes at that detail exceed the level's triangle budget (Guides and Low: 5,000; Medium: 30,000;
High: 150,000) SHALL try the next detail, then fall back to its generated parts.

#### Scenario: Standard meshes only
- **GIVEN** a patched GDTF fixture whose file holds standard glTF meshes only, 1,000 triangles in
  all
- **THEN** it shows those meshes at every quality level

#### Scenario: High detail meshes at High
- **GIVEN** a patched GDTF fixture whose file holds standard and high detail glTF meshes
- **WHEN** the quality goes from Medium to High
- **THEN** the view swaps to the high detail meshes, and back to the standard ones at Medium

#### Scenario: Meshes over the budget
- **GIVEN** a patched GDTF fixture whose only meshes total 20,000 triangles
- **THEN** it shows its generated parts at Guides and Low and its meshes at Medium and High

### Requirement: Fixture meshes swap live
Changing the quality level, by hand or on Auto, SHALL swap fixture meshes without reloading the
show and without pausing playback. A fixture SHALL never wait for its meshes to show.

#### Scenario: Switch level during playback
- **GIVEN** a show playing with modelled GDTF fixtures
- **WHEN** the operator changes the quality from Medium to Low
- **THEN** the fixtures swap their meshes and playback continues without a pause

#### Scenario: Patch before the meshes are ready
- **WHEN** a GDTF fixture with meshes is patched
- **THEN** it shows at once with its generated parts, which are replaced by its meshes as soon as
  they are read, with no error and no pause in playback

### Requirement: Fixture meshes stay on the device
The system SHALL read fixture meshes only from the GDTF files in this device's library. Meshes
SHALL never be written to a showfile, uploaded or added to the bundled fixtures. A show opened on
a device whose library holds the fixture type SHALL show that file's meshes.

#### Scenario: Save a show with modelled fixtures
- **GIVEN** a show with patched GDTF fixtures drawn with their meshes
- **WHEN** the operator saves the show
- **THEN** the showfile holds no mesh data and is the same as before this change

#### Scenario: Bundled generic fixtures
- **WHEN** a bundled generic GDTF fixture is patched
- **THEN** it is drawn with its generated parts, as before this change

### Requirement: Beams in the haze fade from the lens
The system SHALL draw a beam in the haze brightest near its lens and fading along the shaft, as
light falls off with distance from its source, starting at the lens's width: narrow beams keep a
bright shaft longer than wide ones. A beam bright enough to saturate SHALL roll off
toward white where it is brightest, instead of clipping in its colour.

#### Scenario: Shaft seen from the side
- **GIVEN** a moving head at full intensity in haze, seen from the side
- **THEN** its shaft is brightest near the lens and fades toward the floor

#### Scenario: Looking into the beam
- **GIVEN** the same moving head, seen from in front close to its axis
- **THEN** its shaft is brighter than from the side, without blowing out the whole beam

#### Scenario: Saturated neck
- **GIVEN** a strong blue beam seen from the side
- **THEN** its neck is pale and bright, and the shaft is deep blue further out

### Requirement: Brightness follows the fixture's light output
The system SHALL scale each beam's light on surfaces and in the haze by its fixture's light output
(GDTF luminous flux; OFL bulb lumens, else 15 lm per watt of its power for strobes and 30 lm per
watt for other fixtures, blinders included, else 3,000 lm), in proportion to it (relative to
5,000 lm) within a factor of 0.02 to 20, so fixtures keep their order and their ratio. The cells of
a multi-cell fixture SHALL share its light: a cell carries its own luminous flux (GDTF) or the
fixture's lumens divided by its cells (OFL).

#### Scenario: Small PAR beside a large spot
- **GIVEN** a 2,000 lm PAR and a 20,000 lm spot at the same dimmer and zoom
- **THEN** the spot's footprint and shaft are brighter than the PAR's

#### Scenario: Pixel bar
- **GIVEN** an OFL pixel bar of 12 pixels and 3,000 lm
- **THEN** each pixel lights as a 250 lm source

#### Scenario: Strobe without lumen data
- **GIVEN** an OFL strobe rated 1,200 W with no bulb lumens
- **THEN** it lights as an 18,000 lm source

#### Scenario: Blinder without lumen data
- **GIVEN** an OFL blinder rated 229 W with no bulb lumens
- **THEN** it lights as a 6,870 lm source

### Requirement: Glowing cells spill light on nearby surfaces
The system SHALL light the surfaces near a fixture's glowing cells (pixels, panels and other cells
that cast no beam) with soft, wide light, in the colour of the cells nearest to each surface (cells
grouped by neighbourhood, at most 4 groups per fixture), without drawing a beam in the haze.

#### Scenario: Pixel bar above the floor
- **GIVEN** a 12-pixel bar hanging above the floor, its left half red and its right half blue
- **WHEN** the quality is Low, Medium or High
- **THEN** the floor under it glows faintly red on the left and blue on the right, and no beam shows
  in the haze

### Requirement: Bright footprints keep their pattern
The system SHALL keep a beam's footprint on the floor and the set readable however bright the beam
is: a narrow, powerful beam's spot SHALL show its gobo and its falloff toward the rim instead of
clipping to a flat white disc, at every quality level that lights surfaces.

#### Scenario: Gobo from a Sharpy
- **GIVEN** a Sharpy at full with a gobo, aimed at the floor from 8 m
- **THEN** the gobo's pattern shows inside its spot, with dark parts darker than the lit parts

### Requirement: Bright lenses keep their colour
The system SHALL keep the colour of a beam's lens glow and bloom as bright as the beam gets: a
tungsten or coloured lens SHALL pale toward white when very bright, never shift to another hue.

#### Scenario: Tungsten ring seen into the lenses
- **GIVEN** a ring of Sharpys at full on CTO, seen looking into their lenses
- **THEN** their lens glows and bloom are warm white or amber, never orange-red

### Requirement: The camera moves only when asked
The 3D view's camera SHALL move only when the operator orbits, pans or zooms it, asks for a view
(the view gizmo, Home, Frame, a shot's eye), or follows the timeline's camera lane (see
Following the camera lane). Selecting fixtures, dragging them with the gizmo, typing a position,
switching panels and opening another show SHALL leave the camera where it is. When Studio starts,
the view SHALL open at Home, once the show's fixtures are in place.

#### Scenario: Select fixtures
- **GIVEN** the camera looking at the whole rig
- **WHEN** the operator selects fixture 3 in the universe fixture pool, then opens a group
- **THEN** the camera has not moved

#### Scenario: Drag with the gizmo
- **WHEN** the operator drags a selected fixture 2 m along X with the gizmo
- **THEN** the fixture moves and the camera stays still during and after the drag

#### Scenario: Start
- **WHEN** Studio starts with the demo show
- **THEN** the view shows the whole rig from the audience side

### Requirement: View gizmo
The 3D view SHALL show the world axes in a corner, turning with the camera, with a positive and
a negative end per axis (X left to right as the audience sees it, Y from the audience to the
back, Z up). Clicking an end SHALL turn the camera, in about half a second, to look along that
axis at the point it looks at, from the same distance. Hovering an end SHALL name its view: +Z
**Top**, −Z **Below**, −Y **Front**, +Y **Back**, −X **Left**, +X **Right**.

#### Scenario: Front view
- **WHEN** the operator clicks the gizmo's −Y end
- **THEN** the camera looks at the stage from the audience, level, at the same distance, with
  up still up

#### Scenario: Top view
- **WHEN** the operator clicks the gizmo's +Z end
- **THEN** the camera looks straight down, with the back of the stage at the top of the view

#### Scenario: Name on hover
- **WHEN** the pointer rests on the gizmo's −Y end
- **THEN** it reads **Front**

#### Scenario: No axes on the floor
- **WHEN** the operator looks at the stage origin
- **THEN** no axes are drawn there

### Requirement: Home
The visualizer header SHALL offer **Home**, **Frame** and **Hide**. **Home** (also the Home key)
SHALL move the camera, in about half a second, to the show's own Home when it has one (set in the
visualizer settings), else to look at the whole rig from the audience side, three quarters from
above; an empty stage SHALL be seen from that side at a default distance. An orbit, pan or zoom by
the operator SHALL stop the move.

#### Scenario: Home
- **WHEN** the operator clicks **Home**
- **THEN** the camera looks at the whole rig from the audience side, from above

#### Scenario: A show's own Home
- **GIVEN** a show whose Home was set from a view of the front truss
- **WHEN** the operator clicks **Home**
- **THEN** the camera goes back to that view

### Requirement: Frame
**Frame** (also the period key, and a double-click on a fixture row in the patch bay or a
fixture pool) SHALL move the camera, in about half a second and keeping its direction, so that
the selected fixtures (the double-clicked one) fill the view; with nothing selected it SHALL
frame the whole rig. An orbit, pan or zoom SHALL stop the move. The period and Home keys SHALL
not act while the operator types in a field or a popup is open.

#### Scenario: Frame the selection
- **GIVEN** fixtures 5 and 6 selected, far from the camera
- **WHEN** the operator presses the period key
- **THEN** the camera moves toward them along its current direction until both fill the view

#### Scenario: Double-click a fixture row
- **WHEN** the operator double-clicks fixture 7 in the patch bay
- **THEN** fixture 7 is selected and framed

#### Scenario: Typing in a field
- **WHEN** the operator types "1.5" in the position tool's X field
- **THEN** the camera doesn't move

### Requirement: No recording or auto-rotate
The visualizer SHALL offer no video recording and no auto-rotation. A show saved with
auto-rotate on SHALL open with the camera still and SHALL not be marked unsaved for it.

#### Scenario: Older show with auto-rotate
- **GIVEN** a show saved with auto-rotate on
- **WHEN** the operator opens it
- **THEN** the camera doesn't turn, and the show is not marked unsaved

### Requirement: Hovered rows outline their fixtures
While the pointer rests on a row that stands for fixtures (a fixture row, a universe row, or a
group's header in the group pool), the 3D view SHALL outline those fixtures, 1.5 px wide, in the
row's group or universe colour and under the selection's outline, without changing the
selection, until the pointer leaves the row or the row goes away. At Guides quality no outline
SHALL be drawn: hovered fixtures show through their labels.

#### Scenario: Every fixture list
- **WHEN** the pointer rests on a fixture row in the patch bay, a universe's or group's fixture
  pool, a scene's or effect's fixture list, or a popup listing fixtures
- **THEN** that fixture is outlined; a row inside a group's views uses the group's colour, any
  other its universe's

#### Scenario: Hover a fixture in the patch bay
- **WHEN** the pointer rests on fixture 7's row in the patch bay
- **THEN** fixture 7 is outlined in its universe's colour, and the selection is unchanged

#### Scenario: Hover a group
- **WHEN** the pointer rests on the Ring group's header in the group pool
- **THEN** every fixture of Ring is outlined in Ring's colour, and a selected one stays orange

#### Scenario: Leave the row
- **GIVEN** fixture 7 outlined by hover
- **WHEN** the pointer leaves its row
- **THEN** fixture 7's hover outline goes, and a selection outline it had stays

### Requirement: Visualizer settings popup
The visualizer settings (Preferences, Ctrl+Shift+V) SHALL open as a popup laid out like Arrange
and Outputs: a list of sections on the left (Quality, Haze & light, Stage, Camera, Gizmo,
Overlays) and the chosen section's page on the right, a heading (icon, name, one line saying
what it holds and whether it is saved in the show or kept on this device) then one row per
setting. Cancel SHALL put back every value the popup opened with.

#### Scenario: Pick a section
- **WHEN** the operator opens the visualizer settings and clicks **Stage**
- **THEN** the page shows the grid, floor, floor shade and background settings

#### Scenario: Cancel
- **GIVEN** the popup open, the operator set the background to red and the move step to 1 m
- **WHEN** the operator presses Cancel
- **THEN** the background and the move step are back to what they were

### Requirement: Stage look and camera are saved in the show
The Stage section SHALL offer the grid (on or off), the floor (on or off), the floor's shade
(0-100 %) and the background colour; the Camera section the field of view (20-90°) and **Set
Home from this view** / **Reset Home**. They SHALL be saved in the show, mark it unsaved when
changed and be undoable, as the haze, brightness and exposure. Hiding the floor SHALL hide the
beams' light on it too.

#### Scenario: Background colour
- **WHEN** the operator sets the background to dark blue and saves the show
- **THEN** the 3D view's background is dark blue, and still is after reopening the show

#### Scenario: Undo a stage change
- **WHEN** the operator turns the grid off, then presses Undo
- **THEN** the grid shows again

#### Scenario: Older show
- **WHEN** the operator opens a show saved before these settings existed
- **THEN** it shows the grid and the floor at 100 %, today's background, 50° and the default
  Home, and the show is not marked unsaved

### Requirement: Gizmo snapping and overlays are per device
The Gizmo section SHALL offer the move step (off, 0.1, 0.25, 0.5 or 1 m, default 0.5 m) and the
rotate step (off, 5°, 15°, 45° or 90°, default off) of the move and rotate gizmo; the Overlays
section the stats panel (off by default) and the view gizmo (on by default). The stats panel
SHALL show, in a corner of the 3D view, its frames per second, frame time and draw calls per
frame. These settings SHALL be kept on the device across reloads, like the quality, and never
saved in the show.

#### Scenario: Rotate in 15° steps
- **GIVEN** the rotate step at 15°
- **WHEN** the operator turns a fixture with the gizmo (R)
- **THEN** its rotation moves in 15° steps

#### Scenario: Stats
- **WHEN** the operator turns the stats panel on
- **THEN** a corner of the 3D view shows frames per second, frame time and draw calls, and they
  are still shown after a reload

#### Scenario: Hide the view gizmo
- **WHEN** the operator turns the view gizmo off
- **THEN** the axes in the corner of the 3D view go, and the show is not marked unsaved

### Requirement: Fixture labels
The Overlays section SHALL offer **Labels** (Off, Selected (default): selected and hovered
fixtures only, or All) and **Label text** (Name (default), Address: universe name and DMX
address 1-512, or Both: the name over the address), kept on the device, never in the show. The
3D view SHALL draw those fixtures' labels beside them, keeping their size on screen, following
the fixture, renames and repatches at once, and skipping fixtures behind the camera or off
screen.

#### Scenario: By default
- **GIVEN** Ring 3 selected and the pointer on Ring 6's row
- **THEN** only Ring 3 and Ring 6 show their names beside them

#### Scenario: All
- **WHEN** the operator sets Labels to All
- **THEN** each fixture in view shows its name beside it, and the show is not marked unsaved

#### Scenario: Address
- **GIVEN** Ring 2 patched at address 17 of the Beams universe, and selected
- **WHEN** Label text is set to Address
- **THEN** Ring 2's label reads "Beams · 17"

#### Scenario: Rename
- **GIVEN** Ring 2 selected
- **WHEN** the operator renames Ring 2 to "SR Wash"
- **THEN** its label reads "SR Wash"

#### Scenario: Kept on the device
- **WHEN** the operator sets Labels to All and Label text to Both, and reloads Studio
- **THEN** labels show the name over the address, on any show opened on this computer

### Requirement: Labels stay readable on a large rig
Where labels would overlap on screen, the selected, then hovered, then nearest fixtures' labels
SHALL be drawn in full and the others faded. A selected fixture's label SHALL be drawn in the
selection's orange and a hovered one's in the hover colour, so they stand out from the rest.

#### Scenario: Crowded truss
- **GIVEN** Labels on All and twelve fixtures side by side, seen from far away
- **WHEN** their labels would overlap
- **THEN** some labels are drawn in full and the ones they would cover are faded

#### Scenario: Selected fixture
- **GIVEN** Labels on All and Ring 3 selected among overlapping labels
- **THEN** Ring 3's label is drawn in full, in orange

### Requirement: Following the camera lane
The camera lane's head SHALL offer **Follow**, lit when on (as Studio starts).
While it is on and the camera lane has shots, the camera SHALL take the lane's view whenever the
playhead moves: playing, or put elsewhere by hand. With the playhead still, or in another mode, the
camera SHALL be left alone. Following SHALL not change the show's own field of view nor mark the
show unsaved.

#### Scenario: Play
- **GIVEN** Follow on and shots on the camera lane
- **WHEN** the operator plays the timeline
- **THEN** the camera holds each shot, moves between them and cuts where they touch

#### Scenario: Another mode
- **GIVEN** the timeline playing with Follow on
- **WHEN** the operator switches to Program
- **THEN** the camera stops where it is, and follows again back in Timeline

### Requirement: Taking the camera by hand
Orbiting, panning or zooming by hand, the view gizmo, Home, Frame and a shot's eye SHALL turn Follow
off, the camera going on from where it is. Clicking Follow SHALL turn it on again and take the
lane's view at the playhead. Adding a shot and **Set from view** SHALL turn it on without moving
the camera. Home SHALL give the camera the show's own field of view back.

#### Scenario: Orbit while it plays
- **GIVEN** the camera following a playing timeline
- **WHEN** the operator drags in the 3D view
- **THEN** Follow goes out, the camera obeys the drag, and the timeline plays on

#### Scenario: Aim, then place
- **GIVEN** shots on the lane and Follow on
- **WHEN** the operator orbits to a new view, clicks the ruler at bar 17 and clicks the lane's **+**
- **THEN** the camera keeps the new view throughout, the shot at bar 17 holds it, and Follow is lit

### Requirement: The camera's path in the 3D view
In Timeline mode, while a shot is selected and the timeline isn't playing, the 3D view SHALL draw
the camera's path: a line along its moves and drifts, broken at cuts, and a small camera with its
shot's number at each first view, all in the shots' colours on the lane, the selected one white. The path SHALL follow edits
at once, never hide the rig from the pointer, and never show around the camera itself.

#### Scenario: See the moves
- **GIVEN** three shots, the last two touching
- **WHEN** the operator selects the first shot and orbits away
- **THEN** the 3D view shows three small cameras, a line from the first to the second, and none
  between the second and the third

#### Scenario: Play
- **WHEN** the operator plays the timeline with a shot selected
- **THEN** the path goes away, and comes back when the timeline stops
