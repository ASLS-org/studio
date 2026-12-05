# Palettes

A palette is a named look for one family, saved once and reused everywhere: a colour (*Deep
blue*), a position (*Drum riser*) or a beam (*Tight spot*). Put it on fixtures with one click,
live or in a scene. Scenes that use it stay **linked**: change the palette, and every one of those
scenes changes with it.

Palettes belong to the show, not to a group, and are saved with it.

## The Palettes Widget

The **Palettes** widget sits after the fixture pool in two places:

- the [universe view](/programming/patching#trying-a-fixture), where it works on the stage;
- the scene editor (a scene selected in a group's [cue pool](/programming/scenes#the-cue-pool)),
  where it works on that scene.

It has three columns, **Colour**, **Position** and **Beam**, each with its own **add** button.
Each row is a palette: a colour palette shows a square of its colour, the others their family's
icon.

| Action | Does |
| --- | --- |
| **add** in a column | Saves the selected fixtures' values of that family as a new palette. Give it a name and press **Add** |
| Click a palette | Puts it on the selected fixtures (see below). It is also the palette **Rename** and **Update** act on |
| **Rename** (header) | Renames the palette you clicked last |
| **Update** (header) | Saves the selected fixtures' values into the palette you clicked last: every scene linked to it changes |
| Its trash icon, or <kbd>Delete</kbd> | Deletes the palette after a confirmation. Scenes linked to it keep their values |

**Edit → Undo** takes back any of these in one step.

## Saving a Palette

1. Select the fixtures and set the look: by hand in the universe view, or in a scene.
2. Click **add** in the column of the family to save (**Colour** for a colour).
3. Name it, or keep the name offered (*Colour 1*), and press **Add**.

Only that family is saved. In the universe view the palette takes what the stage shows; in the
scene editor it takes the scene's active channels.

**One fixture is enough for a whole type.** A palette remembers each fixture it was saved from,
and its type (the same fixture model in the same mode). Put on a fixture it doesn't know, it uses
the values of a saved fixture of the same type. So a colour saved on one *MAC Aura* works on every
*MAC Aura*. A fixture with no saved fixture of its type is left alone.

## Using a Palette

**In the universe view**, a click puts the palette's values on the selected fixtures, in the
[programmer](/programming/playback#the-programmer): the stage changes at once, as when you set
values by hand.

**In the scene editor**, a click writes the palette's values into the scene for the selected
fixtures and links them to it. The cue pool's line for the scene shows the palette's name when
all its fixtures use the same palette.

**Recording** keeps the link. If you put a palette on fixtures in the universe view and then
[record](/programming/scenes#recording-from-the-stage), the new scene is linked to that palette
for those fixtures. A fixture you changed by hand after the palette is recorded with its own
values, not linked.

## Linked Scenes

A scene linked to a palette follows it. Press **Update**, and every linked scene gets the new
values, in every group, including a scene that is playing: the stage changes at once.

A link is per fixture and per family. A scene's colour can follow *Deep blue* while its position
is its own.

**Changing a value by hand breaks the link.** If you set a linked fixture's colour in the scene
editor (a fader, the colour picker), that fixture keeps your colour and stops following the
palette. The scene's other fixtures stay linked. Click the palette again to link it back.

**Deleting a palette** doesn't change any scene: linked scenes keep the values they had, and are
no longer linked.
