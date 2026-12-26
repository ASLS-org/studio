# The Interface

Studio's window has a few regions. You pick something in one (a universe, a group, a chase) and
edit it in another, so knowing where things are is most of learning Studio. This page is the
map; each region's own page explains it in full.

| Region | Where | Use it to |
| --- | --- | --- |
| [Toolbar](#toolbar) | Top | Open and save shows, set preferences and outputs, run the clock |
| [Mode rail](#modes) | Left edge | Switch between **Program**, **Timeline** and **Console** |
| [Patch Bay](#patch-bay) | Left | Browse universes and their fixtures |
| [Group Pool](#group-pool) | Middle | See groups and their chases, start chases and sections |
| [Visualizer](#visualizer) | Right | Watch the rig in 3D |
| [Modifier strip](#modifier-strip) | Bottom | Edit what you picked: a universe, a group and its cues, or a chase |

## Modes

The thin column of icons down the left edge is the **mode rail**. Each mode lays the window out
for one job; click an icon to switch, or press its keys. Its name and keys show when you rest the
pointer on it, and the current mode is lit in its own colour (Program green, Timeline amber,
Console violet).

| Mode | Keys | The window shows |
| --- | --- | --- |
| **Program** | <kbd>Alt</kbd>+<kbd>1</kbd> | The toolbar, the patch bay, the group pool, the visualizer and the modifier strip: the regions on this page |
| **Timeline** | <kbd>Alt</kbd>+<kbd>2</kbd> | Your show's [timeline](/programming/timelines) next to the visualizer, the clip panel below them |
| **Console** | <kbd>Alt</kbd>+<kbd>3</kbd> | Your show's [console](/interface/console) next to the visualizer, both at full height |

Switching never stops what plays, and never changes what you picked: back in **Program**, the
panel you had open is as you left it. Outlines and labels of the selection only show in
**Program**. Studio remembers the mode on this computer, not in the show, and opens in it next
time.

## Toolbar

The bar across the top: menus on the left, the show's name in the middle, the clock on the right.

<LivePreview preset="toolbar-menus" />

| Menu | Entries | Explained in |
| --- | --- | --- |
| **File** | **New Showfile**, **Load Showfile**, **Save Showfile Locally**, **Export Showfile**, **Versions…** | [Showfiles](/rig/showfiles) |
| **Edit** | **Undo**, **Redo** | [Undo and Redo](#undo-and-redo) |
| **Preferences** | **Visualizer** (its settings), **Audio** (the output delay of your speakers), **Outputs** (gateways and routes to your lights) | [Visualizer](/interface/visualizer/#settings), [Hearing the music in time](/programming/timelines#hearing-the-music-in-time), [Outputs](/rig/outputs) |
| **About** | **Manual** (this manual), **License** (GPL-3.0), **Credits**, **Contact** | |

Open a menu with a click; with one open, moving over another opens it. Each entry shows its
shortcut, which works without opening the menu ([Shortcuts](/reference/shortcuts)).

The **show's name** in the middle gets a `*` when it has changes you haven't saved
([Showfiles](/rig/showfiles#where-your-show-lives)). On the right:

| Button | What it does |
| --- | --- |
| **BPM**, **Play** / **Pause** / **Stop** and the state, **TAP TEMPO** | The clock ([Playing a show](/programming/playback#the-clock)) |
| **FADE** | Shown while the console's **Fade master** isn't at **Cue**, with its time (**FADE ½ BAR**); a click puts it back at **Cue** ([Timing changes live](/interface/console#timing-changes-live)) |
| **RECORD** | Saves what is on stage as scenes ([Recording from the stage](/programming/scenes#recording-from-the-stage)) |
| **CLEAR** | Gives every value you set by hand back to playback, with how many fixtures hold one ([The programmer](/programming/playback#the-programmer)) |
| **OUTPUT** | Opens **Outputs**. Its dot shows whether your universes reach your lights: green when sending, gold when a gateway is connecting or can't keep up, red when one is lost ([The OUTPUT indicator](/rig/outputs#the-output-indicator)) |

### Undo and Redo

**Edit → Undo** (<kbd>Ctrl</kbd>+<kbd>Z</kbd>) takes back your last change to the show, and
**Redo** (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>) makes it again. Each entry names the
change it would apply: **Undo Delete Cue**, **Redo Move Fixture**.

- A change is one gesture: a fader dragged and released, a field changed, a cue deleted, a
  popup's **OK** (patching four fixtures is one change).
- Everything a showfile holds can be undone: the patch, groups, cues, scenes, effects, chases,
  Park and outputs. What you play, the programmer, the masters and the tempo can't.
- What's playing keeps playing: the show changes in place, and Studio opens the panel where the
  change was made. A deleted cue or chase that was playing comes back stopped.
- Undoing back to your last save clears the `*`.
- Studio keeps your last 200 changes until it reloads or opens another show. For older states,
  see [Versions](/rig/showfiles#versions).
- While you type in a field, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes your typing, not the show.

## Patch Bay

Lists the universes, each unfolding to its fixtures with their address (`U0 - CH15`: universe 0,
address 15). Unfold a universe to open it in the modifier strip; click a fixture to select it
there and outline it in the visualizer. Type in **Search items** to find fixtures across
universes. **New** adds a universe; select fixtures and press <kbd>Delete</kbd> to remove them
from the show. Drag its right border to widen it, up to twice its width. More in
[Patching fixtures](/programming/patching).

<LivePreview preset="patch-bay" />

## Group Pool

One column per group, with its chases in rows, and the **Master** column on the right. Click a
group's name to open it in the modifier strip; click a chase to open it; click a chase's play
button to start it. **New** creates a group. Drag the border between the groups and **Master** to
make the groups wider or narrower. More in [Groups](/programming/groups),
[Chases](/programming/chases) and [Playing a show](/programming/playback).

<LivePreview preset="group-pool" />

## Visualizer

Your rig in 3D, driven by the same values that go to your lights. In this manual it's the
floating card at the bottom right of the page: it comes next to any preview that drives the rig,
like the patch bay and group pool above. Drag it by its title to move it, from its corner to
resize it, and reduce it to its title with **–**. More in [Visualizer](/interface/visualizer/).

## Modifier Strip

The bottom of the window shows the editing **view** for what you picked, as a row of widgets. When
they don't fit, scroll the strip sideways. Drag the border above the strip, anywhere along it, to
make it taller or shorter.

| You picked | The strip shows | Page |
| --- | --- | --- |
| A universe or a fixture | Universe settings and output, its fixture pool, the fixture's settings, position and controls | [Patching fixtures](/programming/patching) |
| A group | Group settings, its fixture pool, its cue pool, and the selected cue's widgets | [Groups](/programming/groups), [Scenes](/programming/scenes), [Effects](/programming/effects) |
| A chase | Chase settings and its Sequence | [Chases](/programming/chases) |

Each universe and each group remembers what you selected in it until you close Studio: go back to
a group and its cue and fixtures are still selected, go back to a universe and its fixture and
cells are too. If you deleted what was selected, the first one is selected instead. The patch
bay, the group pool, the strip and the visualizer always show the same selection.

The demo rig's group view, with *Rig*'s settings, fixtures and cue pool:

<LivePreview preset="group-modifier" />

### Widgets

Each widget has a title bar with its icon. Lists in widgets work the same everywhere: click to
select, <kbd>Ctrl</kbd>+click (<kbd>Cmd</kbd>+click on a Mac) to add to the selection,
<kbd>Shift</kbd>+click to select a range, **Search items** to filter, <kbd>Delete</kbd> or
<kbd>Backspace</kbd> to delete (with a confirmation). In lists you can delete from, each item has
a trash icon at its right. Items you can reorder have a grip at their far right: drag it. The striped area below the last
item is the list's empty space. All the list keys are in [Shortcuts](/reference/shortcuts#lists).

A name or label too long for its place is cut with **…**: rest the pointer on it and it scrolls to
show the rest, then back. Choice fields (**Quantize**, **Trigger Style**, colours…) open their list
with a click or the arrow keys; the current value is marked in the list (see
[Shortcuts](/reference/shortcuts#selects)).
