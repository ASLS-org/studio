# Visualizer

The visualizer is your rig in 3D, on the right of the window. It is driven by the same values that
go to your lights: every fader, scene, effect and chase shows there as it plays. Use it to:

- **program without the lights**: on a laptop, on the train, before load-in;
- **check what you patched**: each fixture where it hangs, pointing the right way;
- **see what a cue does** before you play it on stage, and show it to others.

In this manual, the visualizer is the floating card at the bottom right of the page: Studio's real
visualizer, on the demo rig (four moving heads 6 m up). While a preview that drives the rig runs, it
comes next to it, so you see what each fader, cue and chase does.

| To | Do |
| --- | --- |
| Move the card | Drag its title; **↺** puts it back in its place |
| Resize it | Drag its corner |
| Put it away | **–** reduces it to its title; click the title to bring it back |

## Moving Around

| To | Do |
| --- | --- |
| Orbit around the stage | Drag with the left mouse button |
| Move the view (pan) | Drag with the right mouse button: the point you orbit around moves too |
| Zoom | Scroll |
| Look from the front, a side, the back or the top | Click an end of the **view gizmo**, the axes at the top right: rest the pointer on an end to see its view |

The camera only moves when you ask: selecting fixtures, dragging them or switching views leaves it
where it is. The Timeline can move it for you, with its
[camera lane](/programming/timelines#the-camera-lane). Try it on the card: drag, scroll, then click the gizmo's ends to see the rig from each
side.

The view gizmo turns with the camera. Its axes follow the stage: **X** from left to right as the
audience sees it, **Y** from the audience to the back of the stage, **Z** up. The ends with a
letter point the positive way:

| End | View |
| --- | --- |
| −Y (no letter, teal) | **Front**: from the audience |
| Y | **Back** |
| −X / X | **Left** / **Right**, as the audience sees them |
| Z | **Top**: straight down, the back of the stage at the top |
| −Z | **Below** |

In Studio's visualizer header:

| Button | Description |
| --- | --- |
| **Home** (<kbd>Home</kbd>) | Looks at the whole rig from the audience side, from above, or at the show's own Home if it has one ([Camera](#camera)). Studio opens on this view |
| **Frame** (<kbd>.</kbd>) | Brings the selected fixtures into view, from the direction you look at them; with nothing selected, the whole rig. Double-click a fixture in the patch bay or a fixture pool to select and frame it |
| **Hide** | Folds the visualizer to give the group pool the room; click its icon to bring it back |

The keys do nothing while you type in a field or a popup is open. Moving the view yourself stops
a Home or Frame move halfway.

> **Note:** The visualizer lives in Studio's window: a separate visualizer window for a second
> screen isn't available yet ([Known limitations](/reference/limitations#visualizer)).

## Placing Fixtures

Fixtures you select in the patch bay or a fixture pool are outlined in orange in the visualizer,
at the same width however far they are, and faintly where another fixture hides them. The
**transform controls** sit on them. Drag the controls to move or turn the fixtures on stage; the change
is written to their position and mount when you release the mouse. Keys switch the
controls:

| Key | Mode | Controls |
| --- | --- | --- |
| <kbd>T</kbd> | Move | An arrow per axis (X red, Y green, Z blue) and a square per plane: drag one to slide along it |
| <kbd>R</kbd> | Rotate | A ring per axis: drag one to turn around it |
| <kbd>H</kbd> | Hidden | Only the outline: select without risking a drag |
| <kbd>Esc</kbd> | | Clears the outline |

Rest the pointer on a row to see where its fixtures are without selecting them: a fixture
(patch bay, fixture pools, a scene's or effect's fixtures, popups listing fixtures), a universe
in the patch bay, or a group's header in the group pool. Their outline takes the colour of the
group or universe; selected fixtures stay orange.

At **guides** [quality](#quality) there is no outline: selected and hovered fixtures show by
their [labels](#labels) instead, which are on for them by default.

Watch them on the demo rig: *MAC Aura 2* is selected in the patch bay, then each mode in turn. In
Studio, or the <ResourceLink to="demo">live demo</ResourceLink>, drag an arrow to move it along
the truss.

<LivePreview preset="visualizer-modes" />

The keys do nothing while you type in a field or a popup is open.

Select several fixtures (<kbd>Ctrl</kbd>+click) to move them together, as one block: handy to
shift a whole truss. For exact values, type them in the universe view's
[Position Tool](/programming/patching#position-tool) instead, or drag them on its stage map; its
**Arrange** popup also places the selection in a line, grid, circle or arc, or aims it at one
point.

## What It Draws

### Fixtures

Every patched fixture shows in the view. GDTF fixtures are drawn from their own description: their
body, pan and tilt axes and every beam or cell sit where the fixture places them. Bodies follow the
fixture's parts: a base, yoke and head for moving heads, a can for PARs and profiles, a scanner
body, a bar or a panel, each sized like the real fixture. Fixtures from the Open Fixture Library
get the same parts, built from their type and size.

GDTF fixtures you import with their own 3D models show the manufacturer's parts instead: the real
base, yoke and head, each sized and placed as the file describes. A part whose model is missing or
doesn't match the fixture's size keeps the generated part. The models come only from the GDTF files
you imported on this computer: they aren't saved in the showfile, so a show opened on another
computer shows them once the same fixtures are imported there. The generic GDTF fixtures bundled
with Studio have no models of their own.

Multi-cell fixtures (LED washes, pixel bars, multi-beam bars) light each cell in its own colour.
The light they cast on the floor and in the haze combines neighbouring cells into a few beams, so
large rigs stay smooth. Cells a fixture describes as glowing rather than projecting (LED pixels,
panels) light up without casting beams in the haze; they spill a soft glow on the floor and walls
around them, in the colours of the nearest cells.

> **Note:** The visualizer doesn't show blades, animation wheels or built-in fixture effects. If
> a fixture has several gobo wheels, only its first one is shown.

### Light on Stage

Each beam lights the floor where it lands, in its colour and intensity, and with the shape of its
field angle: watch the pools change size as the demo heads zoom between *Warm wash* and *Sunset*.
Gobos show in the light: GDTF fixtures project their real gobo images; other fixtures use a
built-in set of patterns, picked by the gobo wheel slot. Gobo rotation and the gobo index turn the
pattern, frost and focus blur it, and the iris narrows the beam. A prism splits the beam into its
facets (three when the fixture doesn't describe them) and turns with the prism rotation. Colour
temperature (CTO, CTB) warms or cools the light.

Each fixture's brightness follows its light output: a 20,000 lm spot lights the floor and the haze
more than a 2,000 lm PAR at the same dimmer. The width of its beam spreads that light, as on a real
stage: a narrow beam (a 4° beam light) draws a bright, solid shaft and a sharp spot, while a wide
wash or a blinder lights a large volume faintly. A very bright spot keeps its gobo and its edge
instead of turning into a white disc. The cells of a multi-cell fixture share its light. Fixtures
whose file gives no light output are estimated from their power (less per watt for strobes,
whose rated power is their peak flash).

### Beams in the Air

Beams show in the air through haze: brightest near the lens, fading with distance, and stopping at
the floor. A beam starts as wide as its lens; narrow beams keep a bright shaft longer than washes,
and a strong beam pales toward white at its neck, as on camera. At **high** quality the gobo shows
in the haze as shafts of light that match the pattern on the floor. Lit fixtures glow at the lens,
and at **medium** and **high** quality bright beams and lenses get a soft bloom. Seen from inside
its beam, a lens glares, more for brighter fixtures: a wide blinder or strobe glares from anywhere
in front of it, a narrow beam only when you look straight down it, and from outside its beam a
lens only glows dimly.

### Labels

A label under a fixture says which one it is. By default only the selected fixtures and those
under the pointer in a list are labelled: the selection's label in orange, a hovered one in its
row's colour. Labels keep their size on screen at any zoom, and follow a rename or a new address
at once.

In [Overlays](#overlays), **Labels** on **All** labels every fixture in view, handy to check a
patch or talk a technician through the rig. Where labels would overlap, the selected, hovered and
nearest fixtures' labels are drawn in full and the others fade. **Label text** chooses what they
say: the fixture's **Name**, its **Address** (its universe and DMX address, "Beams · 17"), or
**Both**.

## Settings

Open **Preferences → Visualizer** in the [toolbar](/getting-started/interface#toolbar)
(<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>). The **Visualizer settings** popup lists its
sections on the left: **Quality**, **Haze & light**, **Stage**, **Camera**, **Gizmo** and
**Overlays**. Click one to see its settings on the right. Changes show at once, so set them with a
look playing; **OK** keeps them, **Cancel** puts back what you had.

Each section says where its settings are kept:

- **In the show**: Haze & light, Stage and Camera. They travel with the showfile, mark the show
  unsaved, and **Edit → Undo** puts them back.
- **On this computer**: Quality, Gizmo and Overlays. They are kept across reloads, aren't saved in
  the showfile and never mark the show unsaved.

Try them below: *Sunset* plays on the demo rig. Drop **Haze density** to 0 and the beams vanish
from the air while the floor stays lit; raise **Exposure** and the light gets brighter.

<LivePreview preset="visualizer-settings" />

### Quality

Quality belongs to the computer you're on: the same show can run at **high** on a desktop and at
**low** on a laptop.

| Setting | Description |
| --- | --- |
| Quality | **auto** picks a level from the computer's graphics and adapts it while you work: when frames get slow it lowers the lighting resolution, then the level, and raises them again once there's time to spare. Choose a level to fix it. |
| Lighting resolution | Resolution of the stage lighting when quality isn't **auto**: **100%**, **75%**, **50%** or **35%**. Lower values are faster and softer. |
| Render resolution | Resolution of the whole view: **50%**, **80%** (default) or **100%**. Higher is sharper and slower; it applies at every quality level, also with **auto**. |
| Beam guides | **auto** shows guides at **guides** quality only; **on** and **off** show or hide them at every level. |

| Level | What you see |
| --- | --- |
| guides | The stage unlit, with beam guides, and no beams in the air; no outline (labels show the selection). For computers without a usable graphics card. |
| low | Light on the floor, plain beams in the air and lens glow. Beams aren't hidden behind fixtures. |
| medium | Light on every lit surface at reduced resolution; beams in the air softened by their gobo; bloom. |
| high | Light on every lit surface at full resolution; gobo shafts in the beams; bloom. The manual's previews run at high. |

With **auto**, the visualizer first lowers the detail of the beams in the air at **high**, then the
resolution, then the level.

Fixture models follow the level too. **guides** and **low** use the file's low detail models,
**medium** its standard ones and **high** its high detail ones, each falling back to the nearest
detail the file has. A fixture whose models are too detailed for the level shows its generated
parts at that level, so a large rig stays smooth on a slow computer. A fixture you've just patched
shows its generated parts for a moment while its models load.

Beam guides are thin lines in each beam's colour: the beam's centre line from the lens to the
floor, its edges, and the outline of its footprint on the floor. They stay sharp at any resolution.
A fixture with its dimmer at 0 keeps a faint guide, so you can set its position without opening the
dimmer.

> **Note:** Nothing is redrawn while nothing changes, so an idle visualizer costs almost nothing.
> Strobes and rotating gobos keep it drawing.

### Haze & Light

| Setting | Description |
| --- | --- |
| Haze density | How bright beams look in the air, 0 to 100. **0** hides beams in the air; light on the floor stays. One even haze fills the stage. |
| Brightness % | Brightness of the fixtures' bodies and of the stage where no beam lights it. |
| Exposure % | Brightness of the beams and the light they cast. **100** is physically accurate: wide beams look dimmer than narrow ones, as on a real stage. Raise it for a more readable view, lower it for a darker room. |

> **Note:** High brightness makes the beams' light harder to see against the stage. Shows saved
> before haze existed open with a density of 50.

### Stage

| Setting | Description |
| --- | --- |
| Grid | Shows or hides the floor grid. |
| Floor | Shows or hides the floor. Without it, the beams' light on the floor goes too. |
| Floor shade % | How light the floor is, 0 (black) to 100 (default). |
| Background | The colour around the stage. |

### Camera

| Setting | Description |
| --- | --- |
| Field of view ° | How wide the camera sees, 20° to 90° (default 50°). Wider shows more of the stage; narrower zooms in, like a longer lens. |
| Home | **set from view** makes the view on screen this show's Home: **Home** and the <kbd>Home</kbd> key come back to it. **reset** goes back to the whole rig seen from the audience. Studio opens a show on its Home. |

### Gizmo

The steps the move (<kbd>T</kbd>) and rotate (<kbd>R</kbd>) controls jump by when you drag a
selected fixture's gizmo ([Placing Fixtures](#placing-fixtures)).

| Setting | Description |
| --- | --- |
| Move step | **Free**, **0.1 m**, **0.25 m**, **0.5 m** (default) or **1 m**. |
| Rotate step | **Free** (default), **5°**, **15°**, **45°** or **90°**. |

### Overlays

| Setting | Description |
| --- | --- |
| Stats | Shows frames per second, the time each frame takes and the number of draw calls at the top left of the view. Off by default. |
| View gizmo | Shows or hides the axes at the top right ([Moving Around](#moving-around)). On by default. |
| Labels | Which fixtures show a [label](#labels): **Off**, **Selected** (the selected and hovered fixtures, default) or **All**. |
| Label text | What a label says: **Name** (default), **Address** (universe and DMX address) or **Both**. |

## Performance Tips

- On a laptop, start at **auto**; if the view stutters while you program, pick **low**.
- Turn on **Stats** to see the frame rate while you try a setting.
- Lower **Render resolution** before **Quality**: the picture stays rich, only softer.
- **Hide** the visualizer while you edit long timelines on a small screen; playback doesn't need it.
