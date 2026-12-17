# The Console

The **Console** is your show's own control surface: buttons, faders and knobs you lay out on a
grid, each one playing a cue, a chase, a section, or one of the show's masters. Program your
show in **Program** mode, build a console for it, then run the show from there, with the
visualizer beside it. Switch to it from the mode rail, or with <kbd>Alt</kbd>+<kbd>3</kbd>
([Modes](/getting-started/interface#modes)).

<LivePreview preset="console" caption="The demo show's console: press its buttons, drag its faders and the BPM knob" />

## Playing the Console

Every widget plays what it is bound to, its **target**, as that target's own control in Program
would: a button bound to a cue plays it as the cue's play button does, a fader bound to a group's
knob moves that knob. Widgets always play, whether the console is locked or not.

| Widget | Bound to | To play it |
| --- | --- | --- |
| **Button** | A cue, a chase, a section, **GO** or **Back**, a group's **Isolate**, **Blackout** or **Release**, **DBO**, **Release all**, **Play/Pause**, **Tap**, **Snap** | Click or touch it. In **Toggle** mode each press acts once (start, then stop); in **Hold** mode it acts while you hold it and acts back when you let go (a cue already playing stays on); **As the cue** (the default) holds a **Temporary** cue and toggles anything else |
| **Fader** | A group's knob, the grand master, the BPM, the **Fade master** | Drag up or down anywhere on it, or scroll over it (the Fade master: drag only, so a scroll never changes it by accident) |
| **Knob** | The same as a fader | The same as a fader |

Each widget shows where its target is on its top line ("Rig › Colour", "Show › Clock") and its
name below, with a small picture of what it plays: a cue's picture as in its cue pool, a chase's
colour, or an icon. A fader or knob shows its value at the bottom (the Fade master, its step),
and follows its target when it moves elsewhere (in the group pool, or on another widget).

A button is a key. Its **legend**, at the bottom, says what it plays: **Scene**, **Effect**,
**Chase** or **Section**, and **Hold** when it acts while held (a narrow button shows **Hold** only).
Its **light**, at the top right, tells you its target's state, in the same colours on every key:
**green** on, **amber** fading in, **red** fading out.

| The button | Means |
| --- | --- |
| Up, light off | Its target is off |
| Pressed in, light green | Its target plays, or is on. A cue's key lights when you played the cue: a chase playing it doesn't light the key, and a press plays it yourself |
| Pressed in, light pulsing green | Its target is started and waits to begin: a chase, or a section, waits for its **Quantize** (or for the show to play) |
| Pressed in, light amber and rising | Its cue fades in: the light shows how far the fade has run, and turns green once it is in |
| Up, light red and dimming | Its cue fades out: you let it go or stopped it, and it is still fading out on stage. The light goes out when the fade ends |
| Pressed in, dimmed, light dim | Its target plays but shows nothing: what you pressed after it holds everything it plays. Rest the pointer on it to read what covers it |

A press does what the button shows: it starts its target when off, cancels it while it waits, and
stops it when on, covered or not. Press a stopped cue again and it plays on top, fading in from
the look on stage; a chase or a section starts again.

## Timing Changes Live

The **Fade master** (in **Show › Clock**, on a knob or a fader) sets how long the looks you switch
take, without editing a cue:

| Fade master | A cue you turn on or off by hand |
| --- | --- |
| **Cue** | Fades with its own Fade In and Fade Out |
| **0** | Changes at once |
| **¼ bar** to **4 bars** | Fades over that time, along its own fade curves |

- It is read when you press: a fade starts with the master's time then, and a stop or a
  **Release** fades out with its time when you let go. Turning it never changes a fade already
  running.
- It times the cues you toggle from the console (or any other target). The cue pool's play
  buttons, chases and sections keep their programmed fades.
- While it isn't at **Cue**, the toolbar shows **FADE** and its time next to the BPM, in every
  mode; click it to put the master back at **Cue**.
- Hits you hold (a **Hold** key, a **Temporary** cue) keep their cue's own fades: the demo's
  **Blinder Hit** comes in at once and decays over a bar, whatever the master. To have a held key
  follow the master (a slow swell you hold), set its **Fades** to **Fade master**
  ([Building your console](#building-your-console)).
- **Snap**, on a key, holds the master at 0 while you press it, for a cut on the drop, then puts
  its step back.
- Double-click its knob or fader to put it back at **Cue**. It isn't saved: a show opens at **Cue**.

Playing the console never changes your show: nothing is marked unsaved, and nothing goes into
**Undo**. What plays together, and what takes over what, follows the same rules as in Program:
[What plays together](/concepts/timing#what-plays-together).

## Building Your Console

A new show's console has one empty page. Unlocked (**unlock** in the header), you lay it out:

| To | Do |
| --- | --- |
| Add a widget | Double-click an empty spot of the grid: the outline under the pointer shows where it goes. Choose its settings and **Create** (a new button is 7 × 7 squares of the grid) |
| Change a widget | Right-click it, or click the bar along its top: change its settings and **OK** (**Cancel**, or closing the popup, changes nothing) |
| Move it | Drag the bar along its top. It snaps to the grid and never lands on another widget |
| Resize it | Drag its bottom right corner |
| Delete it | Click the bin on its bar. **Undo** brings it back |

A widget's settings:

| Setting | Description |
| --- | --- |
| **Kind** | Button, Fader or Knob |
| **Target** | What it plays. Click the field to open the target picker: choose a place on the left (the show's clock, masters and sections; each group's master, chases, and cues by family), then a target on the right, with its picture; type to search. Double-click it, or **OK** |
| **Mode** | Buttons only: **As the cue** (the default: held for a **Temporary** cue, else once per press), **Toggle** (each press acts once) or **Hold** (it acts while held) |
| **Fades** | Buttons that hold a cue (**Hold**, or **As the cue** on a **Temporary** cue) only: **The cue's own** (the default: a hit stays as programmed) or **Fade master** (it follows the Fade master and **Snap**, as a toggled key does) |
| **Label** | Its name on the console. Left empty, it shows the target's name |
| **Colour** | Faders and knobs only: the target's group colour, a colour of the palette, or a custom one. A button's light takes its state's colour |

Every layout change is one **Undo** step, and marks the show unsaved.

## Pages

A console holds several **pages**, shown as tabs in its header; click a tab to show its page.
Unlocked, **add page** adds one, a double-click on a tab renames it, and the bin on the current tab
deletes its page after you confirm (a console always keeps one page).

## Lock

**lock**, in the header, keeps everything in place for the show: no outlines, no bars, no corners,
nothing added by a double-click, nothing opened by a right click. The widgets still play. Click
**locked** to unlock. Studio remembers it on this computer.

## Unbound Widgets

A widget whose target is deleted (its cue, its chase) stays in its place and reads **Unbound**: it
does nothing until you bind it to another target, or **Undo** the delete, which binds it again.
A widget follows its cue or chase wherever it goes: a chase dragged to another row keeps its
buttons.

The console is saved with the show: [Showfiles](/rig/showfiles).
