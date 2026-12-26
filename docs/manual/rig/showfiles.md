# Showfiles

A **showfile** holds a whole show: universes and fixtures with their addresses and positions,
groups with their cues and chases, its timeline, the tempo and the visualizer's look. Exported, it's
an `.asls` file that also carries the songs and imported fixtures the show uses. It's the same for
the web and desktop versions, so a show programmed in one opens in the other, or on another
computer.

What's playing isn't saved: cues and chases you started, faders moved in the universe view.
Opening a show starts with everything stopped.

All showfile actions are in the toolbar's **File** menu:

<LivePreview preset="toolbar-file" />

| Entry | Shortcut | What it does |
| --- | --- | --- |
| **New Showfile** | <kbd>Shift</kbd>+<kbd>N</kbd> | Starts a new show from a template |
| **Load Showfile** | <kbd>Ctrl</kbd>+<kbd>O</kbd> | Opens a showfile from your computer |
| **Save Showfile Locally** | <kbd>Ctrl</kbd>+<kbd>S</kbd> | Keeps the show in Studio, for next time |
| **Export Showfile** | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Downloads the show and its files as one file ([Exporting a Show](#exporting-a-show)) |
| **Versions…** | | Lists the show's last saves, to open one again ([Versions](#versions)) |

On a Mac, press <kbd>⌘</kbd> where a shortcut says <kbd>Ctrl</kbd>
([Shortcuts](/reference/shortcuts)).

## Where Your Show Lives

Studio keeps **one** show, the one you're working on, in its own storage: the browser's for the
web version, the app's for the desktop version. That's where **Save Showfile Locally** writes,
and what Studio opens when you come back.

- Studio doesn't save on its own. A `*` before the show's name in the toolbar means changes
  since the last save: press <kbd>Ctrl</kbd>+<kbd>S</kbd>. Unsaved changes are still kept aside,
  in case Studio closes first ([Recovering Unsaved Changes](#recovering-unsaved-changes)).
- Opening or starting another show replaces the one kept in Studio at once, saved or not.
  **Export** first if you want to keep it.
- Browser storage belongs to the browser and the site: another browser, a private window, or
  clearing the site's data starts from the demo show again.
- A show can be as large as this computer has room for. If a save doesn't fit, Studio says so: the
  `*` stays and the last save is kept as it was. **Export** the show to keep your changes, then
  free some space.

[Export](#exporting-a-show) is how you keep shows for good.

## Exporting a Show

**File → Export Showfile** downloads `<show name>.asls` to your downloads folder, to back up, copy to
another computer or send to someone. It holds the show as it is now, unsaved changes included.

If the show uses GDTF fixtures you imported or songs on its timeline, **Export Show** opens first,
listing them with their number and size:

- **Fixtures** and **Music** go in the file. Untick one to leave it out, for a smaller file or when
  you can't share the songs. Studio asks for what isn't there when the show opens elsewhere.
- Files this computer doesn't have are named under **Not on this computer, so not in the file**. The
  rest is exported without them.

Press **Export**. What's playing goes on, and the `*` stays until you save.

> **Tip:** Export before every big change and at the end of each session. Name the file by date
> (`concert-2026-11-14.asls`) to keep a history: [undo](/getting-started/interface#undo-and-redo) lasts until Studio
> reloads, and [versions](#versions) stay on this computer only.

An `.asls` file is a zip: any zip tool opens it. `show.json` in it is the show alone, which an older
version of Studio, or a script, can read. One file holds up to 2 GB.

## Recovering Unsaved Changes

Studio keeps a copy of your unsaved changes a couple of seconds after each one, and when its
window closes. If Studio closes before you save (a crash, a closed tab, a reload), the next start
opens **Recover Show**: the show's name, when the changes were made and when it was last saved.

- **Recover** opens the changes. The `*` stays: press <kbd>Ctrl</kbd>+<kbd>S</kbd> to keep them.
  Until then the last save is unchanged, and Studio offers the changes again at the next start.
- **Discard** opens the last save. The changes aren't lost: they're kept as a
  [version](#versions). Closing the popup does the same.

## Versions

Each <kbd>Ctrl</kbd>+<kbd>S</kbd> also keeps a copy of the show, a **version**.
**File → Versions…** lists the open show's versions, newest first, with when, what kind and how
big:

| Kind | Kept when |
| --- | --- |
| **saved** | You saved the show |
| **discarded changes** | You discarded unsaved changes at startup |
| **before restore** | You restored another version: the show as it was just before |

Pick one and press **Restore**: Studio opens it as the saved show and reloads the window. The show
it replaces is kept first, as **before restore**, so a restore can be taken back the same way.

Studio keeps the last ten versions of each show, by name, in the same storage as the show: another
browser, a private window or clearing the site's data doesn't have them. **Export** what you want
to keep for good.

## Starting a Show

**File → New Showfile** opens **New Project**. Pick a template and press **Create**:

| Template | What you get |
| --- | --- |
| **Blank** | Four empty universes and four empty groups |
| **ASLS Demo** | The demo show Studio opens with the first time: a light show on a ring of 16 beam heads, 8 more on the floor, washes on side booms, blinders over the stage and strobes, already patched and programmed. Its groups hold short looping chases, one look per row, so each [section](/programming/playback#sections) (*Intro*, *Verse*, *Build*… *Fade out*, coloured, in order for **GO**) plays a look across the rig; the **Live** group holds the overrides (colours, blinders, strobes, crowd looks) to fire over them by hand |

The new show replaces the one kept in Studio (see above).

## Opening a Showfile

**File → Load Showfile** asks for a file: pick an `.asls` file you exported, or a `.json` one from an
earlier version. Studio opens it, keeps it as its current show and reloads the window.

The fixtures and songs in an `.asls` file are added to this computer first, so nothing is asked for.
What's already here isn't added twice, and a newer revision of a fixture is kept.

If the file can't be opened, Studio says why and the show you had stays, with its unsaved changes.
A file that isn't a showfile doesn't interrupt anything. One that fails while it loads stops what's
playing and empties the undo history.

If the show uses GDTF fixtures that aren't in the file or on this computer, **Missing fixtures** asks
for their files: see [Opening a show with missing fixtures](/rig/fixtures#opening-a-show-with-missing-fixtures).

## Songs in a Show

Studio keeps each audio file of the timeline's [music lanes](/programming/timelines#music) on this
computer, once, however many clips or shows use it. The show only names it (and knows it by its
content, so a renamed copy of the same file is still found). [Exporting](#exporting-a-show) puts the
songs in the file with the show.

When a show opens on a computer that doesn't have one of its songs (exported without its music, or a
`.json` file), Studio asks for it, listing each missing file:

- **Locate…** picks the file to play: the same song, or another one in its place. You can also
  drop files on the list: each finds the missing song with the same content, or the same name.
- **Skip** opens the show without it: its clips stay where they are, silent, striped, until you
  click one and use **Locate…** in its panel.

Opening the show doesn't mark it unsaved; locating a different file does (its clips now play
that file).

## Moving a Show to Another Computer

1. On the first computer: **File → Export Showfile**, with **Fixtures** and **Music** ticked.
2. Copy the `.asls` file.
3. On the other computer: **File → Load Showfile**.
4. Check the outputs: gateways and routes come with the show, but the other computer's
   network may differ ([Outputs](/rig/outputs#_3-route-a-universe)).

## First Run

The first time Studio opens (or after its storage is cleared), it loads the **ASLS Demo** show, so
there's something to play with. Start your own with **File → New Showfile → Blank**.

## Older Showfiles

Showfiles from earlier versions of Studio open in this one. Settings added since take their
default (for example the visualizer's haze opens at a density of 50). An older version can't open an
`.asls` file, and may not open the `show.json` inside it.
