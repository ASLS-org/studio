# Shortcuts

Every key and mouse action Studio responds to, by where it works. On a Mac, press <kbd>⌘</kbd>
(Command) wherever a key says <kbd>Ctrl</kbd>: <kbd>⌘</kbd>+<kbd>S</kbd> saves, and
<kbd>Ctrl</kbd> does nothing there. The menus show each shortcut the way your system writes it
(⇧⌘S on a Mac, Ctrl+Shift+S elsewhere). Keys don't fire while you type in a field.

A key goes to one place only: an open popup first, then the part of the window you last
clicked in (a list, the cue pool, the group pool, a chase), then the shortcuts that work
anywhere. So <kbd>Delete</kbd> only deletes in the list or pool you clicked in, and while a popup
is open, nothing behind it reacts to keys.

## Anywhere

| Keys | Action |
| --- | --- |
| <kbd>Shift</kbd>+<kbd>N</kbd> | New showfile ([Showfiles](/rig/showfiles#starting-a-show)) |
| <kbd>Ctrl</kbd>+<kbd>O</kbd> | Load a showfile |
| <kbd>Ctrl</kbd>+<kbd>S</kbd> | Save the show locally |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Export the show as a file |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo the last change ([Undo and Redo](/getting-started/interface#undo-and-redo)) |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>, or <kbd>Ctrl</kbd>+<kbd>Y</kbd> (not on a Mac) | Redo it |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> | Visualizer settings |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> | Outputs |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> | Record what is on stage into scenes ([Recording from the stage](/programming/scenes#recording-from-the-stage)) |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> | Clear every value set by hand ([Playing a show](/programming/playback#the-programmer)) |
| <kbd>Space</kbd> | Play the timeline, or stop it while it plays ([Playing a show](/programming/playback#the-clock)) |
| <kbd>Shift</kbd>+<kbd>Space</kbd> | Pause or resume the show |
| <kbd>Alt</kbd>+<kbd>1</kbd> (<kbd>⌥</kbd>+<kbd>1</kbd> on a Mac) | Switch to **Program** ([Modes](/getting-started/interface#modes)) |
| <kbd>Alt</kbd>+<kbd>2</kbd> (<kbd>⌥</kbd>+<kbd>2</kbd> on a Mac) | Switch to **Timeline** ([The Timeline](/programming/timelines)) |
| <kbd>Alt</kbd>+<kbd>3</kbd> (<kbd>⌥</kbd>+<kbd>3</kbd> on a Mac) | Switch to **Console**. In Chrome on Linux, <kbd>Alt</kbd> with a number switches the browser's tabs instead: use the mode rail there |

## Popups

| Keys | Action |
| --- | --- |
| <kbd>Enter</kbd> | Confirm the top popup (its **OK**, **Create**…), when it's enabled |
| <kbd>Escape</kbd> | Cancel and close the top popup only (an error shown over a popup closes first) |

Popups that belong to a view (the universe's **Patch Fixture**, a group's **Add**…) close when you
open another universe, group or chase.

## Selects

Choice fields such as **Quantize**, **Trigger Style** or a colour. Click one, or move to it, then:

| Keys | Action |
| --- | --- |
| <kbd>↓</kbd> / <kbd>↑</kbd> | Open the list (the current value is marked), then move the mark |
| <kbd>Enter</kbd> or <kbd>Space</kbd> | Choose the marked value |
| <kbd>Escape</kbd> | Close the list without changing the value (in a popup, a second <kbd>Escape</kbd> closes the popup) |
| A letter | Mark the next value starting with it |

## Lists

Fixture pools, the patch bay, a popup's lists, an effect's channels.

| Action | Result |
| --- | --- |
| Click | Select an item |
| <kbd>Ctrl</kbd>+click (<kbd>Cmd</kbd>+click on a Mac) | Add an item to the selection, or take it out |
| <kbd>Shift</kbd>+click | Select every item from the selected one to this one (within one universe) |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Select the item above or below |
| <kbd>Delete</kbd> or <kbd>Backspace</kbd> | Delete the selection, after a confirmation (the list must have focus: click in it first) |
| Click an item's trash icon | Delete it, after a confirmation (with the whole selection when the item is part of it) |
| <kbd>Escape</kbd> | Clear the selection |
| Click an item's box, or the item, in a list with boxes | Tick or untick it; **Check All** ticks or unticks every item shown |
| Drag an item by its grip (the dots at its far right: fixture pools, an effect's fixtures) | Move it; the other items slide apart where it will land. <kbd>Escape</kbd> cancels. Not while a search is typed |
| Type in **Search items** | Show only the items whose name matches |
| Double-click a fixture (patch bay, fixture pools) | Select it and frame it in the visualizer |

## Fields

| Keys | Action |
| --- | --- |
| <kbd>Enter</kbd> | Apply what you typed (also applied when you leave the field) |
| <kbd>↑</kbd> <kbd>↓</kbd> | In a number field: one step up or down |
| Arrow keys | On the colour picker's hue ring or colour square: move it; with <kbd>Shift</kbd>, ten steps at a time |

## Universe View

| Keys | Action |
| --- | --- |
| <kbd>A</kbd> | Arrange the selected fixtures ([Position Tool](/programming/patching#position-tool)) |

## Cue Pool, Group Pool, Chases

| Action | Result |
| --- | --- |
| **add** in a cue pool column's head | Create a cue of that column's family ([Scenes](/programming/scenes#creating-a-cue)) |
| Click a cue / its **play** button (over its picture, with the pointer on the row) | Open it, without playing it ([Programming blind](/programming/scenes#programming-blind)) / play or stop it with its fades |
| Drag a cue's row by its grip | Reorder its column (as in any list; <kbd>Esc</kbd> cancels) |
| <kbd>↑</kbd> <kbd>↓</kbd> in a cue pool column | Select the next cue, as a click does |
| <kbd>Delete</kbd> or <kbd>Backspace</kbd> | Delete the selected cue after a confirmation (cue pool), the selected group after a confirmation (group pool), or the open chase, at once (chase view). Click in the pool or the chase view first; typing in a field never deletes |
| Double click an empty chase slot | Create a chase |

## Chase Sequence

| Action | Result |
| --- | --- |
| Double click a lane | Add a cue item there |
| Drag an item / its right edge | Move it / resize it |
| Right click an item | Remove it |
| Drag up or down on the ruler | Zoom; double click the ruler to reset |
| Click a family's head | Fold or unfold its lanes |

## Timeline

Click in the lanes first. On a Mac, <kbd>⌘</kbd> where a key says <kbd>Ctrl</kbd>.

| Action | Result |
| --- | --- |
| Double click a lane, or its **+** | Add a clip there, or at the playhead ([Adding clips](/programming/timelines#adding-clips)) |
| Click a clip; <kbd>Ctrl</kbd> or <kbd>Shift</kbd> and click | Select it; add it to the selection |
| Drag from an empty part of a lane | Select the clips the box touches |
| <kbd>Ctrl</kbd>+<kbd>A</kbd> | Select every clip |
| <kbd>Esc</kbd>, or click an empty part of a lane | Clear the selection |
| Drag a clip / its right edge / its left edge | Move the selected clips / lengthen or shorten it / trim its start, onto the grid ([Zoom and the grid](/programming/timelines#zoom-and-the-grid)) |
| <kbd>Alt</kbd> while dragging a clip or its edge | Place it freely, off the grid |
| Drop audio files on a music lane, or click its **+** | Add songs there, or at the playhead ([Adding songs](/programming/timelines#adding-songs)) |
| Drag an audio clip's top corner | Fade it in or out |
| Double click the camera lane, or its **+** | Add a shot of the view on screen there, or at the playhead ([The camera lane](/programming/timelines#the-camera-lane)) |
| <kbd>←</kbd> <kbd>→</kbd> (<kbd>Shift</kbd>: a bar) | Nudge the selected clips a beat |
| <kbd>Ctrl</kbd>+<kbd>D</kbd> | Duplicate the selected clips |
| <kbd>Delete</kbd> or <kbd>Backspace</kbd>, or right click a clip | Delete the selected clips, or that clip |
| Click the ruler, or drag the playhead's diamond | Move the playhead |
| Drag the bottom border of a lane's head | Resize the lane; double click the border to fit it again |
| Double click the tempo lane, or its **+** | Add a tempo point there, or at the playhead ([The tempo lane](/programming/timelines#the-tempo-lane)) |
| Drag a tempo point; double click it | Move it in time and tempo; type its bar, beat and BPM |
| <kbd>Delete</kbd> or <kbd>Backspace</kbd> on a selected tempo point, or right click it | Delete the point |
| Drag up or down on the ruler, or <kbd>Ctrl</kbd>+wheel | Zoom; double click the ruler to reset |

In an audio clip's **Waveform** ([The audio clip panel](/programming/timelines#the-audio-clip-panel)):

| Action | Result |
| --- | --- |
| <kbd>Ctrl</kbd>+wheel, or a pinch; the wheel | Zoom around the pointer; scroll |
| Double click | Show the whole song |
| Drag the **1**; drag a bar line | Set the song's downbeat; set its tempo, the downbeat staying (both snap to the nearest hit; <kbd>Alt</kbd>: free) |
| Press the ruler | Move the playhead to that moment of the song |

## Visualizer

| Action | Result |
| --- | --- |
| Drag (left button) | Orbit around the stage |
| Drag (right button) | Pan |
| Scroll | Zoom |
| Click an end of the view gizmo | Look from that side: Front, Back, Left, Right, Top or Below ([Moving around](/interface/visualizer/#moving-around)) |
| <kbd>.</kbd> | Frame the selected fixtures (nothing selected: the whole rig) |
| <kbd>Home</kbd> | Home: the whole rig from the audience side |
| <kbd>T</kbd> | Transform controls: move ([Placing fixtures](/interface/visualizer/#placing-fixtures)) |
| <kbd>R</kbd> | Transform controls: rotate |
| <kbd>H</kbd> | Hide the transform controls (keep the outline) |
| <kbd>Escape</kbd> | Clear the outline |
