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
| **add** in a column | Saves the selected fixtures' values of that family as a new palette. Give it a name and press **Add**. Greyed out when the selected fixtures have nothing of that family to save |
| Click a palette | Puts it on the selected fixtures (see below). It is also the palette **Rename** and **Update** act on |
| **Rename** (header) | Renames the palette you clicked last |
| **Update** (header) | Saves the selected fixtures' values into the palette you clicked last: every scene linked to it changes. Other fixture models in the palette keep their values |
| Its trash icon, or <kbd>Delete</kbd> | Deletes the palette after a confirmation. Scenes linked to it keep their values |

**Edit → Undo** takes back any of these in one step.

## Saving a Palette

1. Select the fixtures and set the look: by hand in the universe view, or in a scene.
2. Click **add** in the column of the family to save (**Colour** for a colour).
3. Name it, or keep the name offered (*Colour 1*), and press **Add**.

Only that family is saved. In the universe view the palette takes what the stage shows; in the
scene editor it takes the scene's active channels.

**A palette works on any fixture.** It remembers the exact values of each fixture it was saved
from, so every fixture of the same model (in the same mode) gets exactly those. A colour saved on
one *MAC Aura* works on every *MAC Aura*. Other models get the same look on their own channels:

| Family | What another model gets |
| --- | --- |
| **Colour** | The same colour, mixed on its own colour channels (RGB, RGBW, CMY…) |
| **Position** | The same angle, when both fixtures' pan and tilt ranges are known; otherwise the same pan and tilt values |
| **Beam** | The same value on each channel of the same kind (zoom on zoom, focus on focus) |

A position's angle is measured from each fixture's own body, not from the stage: a head hung
another way, or with a profile that gives no angles, may point elsewhere. For hand-focused
positions, aim one fixture of each model and press **Update** for each.

Colour wheels, gobos and prisms are numbered differently on each model, so only fixtures of a
model you saved get them. To set them on another model, save from that model too: one palette can
hold several models.

## Using a Palette

**In the universe view**, a click puts the palette's values on the selected fixtures, in the
[programmer](/programming/playback#the-programmer): the stage changes at once, as when you set
values by hand.

**In the scene editor**, a click writes the palette's values into the scene for the selected
fixtures and links them to it. A scene sets one family, so only its own column works there: in a
Position scene, the Colour and Beam columns are greyed out. The cue pool's line for the scene
shows the palette's name when all its fixtures use the same palette.

**Recording** keeps the link. If you put a palette on fixtures in the universe view and then
[record](/programming/scenes#recording-from-the-stage) them, the new scene is linked to that
palette for those fixtures. A fixture you changed by hand after the palette is recorded with its
own values, not linked.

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
