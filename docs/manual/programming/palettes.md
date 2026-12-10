# Presets

A preset is a saved colour or position that you can put back on fixtures with one click. For
example: a colour called *Deep blue*, or a position called *Drum riser*. Scenes that use a preset
stay **linked** to it. Change the preset, and every one of those scenes changes with it.

Presets belong to the show, not to a group, and are saved with it. A new show starts with three
positions, **Home**, **Down** and **Audience**. The demo show also comes with five colours (**White**,
**Cold**, **Tungsten**, **Red**, **Deep Blue**: wheel slots on its beam heads, a mix on its washes)
and shapes for its heads (**Tunnel**, **Twist**, **Cone**, **Iris**, **Crown**, **Crowd**, **Fan**,
**Stage**, **Wide**). You can edit or delete them like any other.

## Where Presets Live

Each kind of preset lives in the widget you set it with:

- **Colour presets** are a list at the right end of the **Color Picker**.
- **Position presets** are a list at the right end of **Pan/Tilt**.

Both widgets appear in the [universe view](/programming/patching#trying-a-fixture), where they work
on the stage, and in the scene editor (a scene selected in a group's
[cue pool](/programming/scenes#the-cue-pool)), where they work on that scene.

Each row shows the preset's colour, or for a position a small picture of where it aims (as a
scene's tile does), and its name. On the right, it says how
many scenes are linked to it, for example *2 scenes*. You can try both lists in the previews of
[Color Picker](/programming/patching#color-picker) and [Pan/Tilt](/programming/patching#pan-tilt).

## What You Can Do

| Action | What it does |
| --- | --- |
| **Click** a preset | Puts it on the selected fixtures (see [Using a Preset](#using-a-preset)) |
| **ADD** in the widget's header | Saves the selected fixtures as a preset (see [Saving a Preset](#saving-a-preset)). Greyed out when they have nothing to save |
| **Double-click** a name | Renames it. Type the new name, then press <kbd>Enter</kbd>. <kbd>Escape</kbd> cancels |
| **Drag** a row by its grip | Moves it in the list. The order is saved with the show |
| Type in the **search box** | Shows only the presets whose name matches |
| A row's **bin**, or <kbd>Delete</kbd> | Deletes the preset after you confirm. To delete several, <kbd>Ctrl</kbd>-click or <kbd>Shift</kbd>-click them first. Linked scenes keep their values |

**Edit → Undo** takes back any of these in one step. Deleting several presets is also one step.

## Saving a Preset

1. Select the fixtures and set the look: by hand in the universe view, or in a scene.
2. Press **ADD** in the header of the **Color Picker** (for a colour) or **Pan/Tilt** (for a
   position).
3. Type a name, or keep the one offered (*Colour 3*).
4. Under **Into**, keep **New preset**, or pick an existing preset to overwrite it. Overwriting
   gives it the new values, and every scene linked to it changes too.
5. Press **Save**.

Only that kind of value is saved: a colour preset doesn't save positions. In the universe view, the
preset saves what the stage shows. In the scene editor, it saves the scene's values.

**A preset works on any fixture.** It remembers the exact values of each fixture it was saved
from, so every fixture of the same model (in the same mode) gets exactly those. A colour saved on
one *MAC Aura* works on every *MAC Aura*. Other models get the same look on their own channels:

| Kind | What another model gets |
| --- | --- |
| **Colour** | The same colour, mixed on its own colour channels (RGB, RGBW, CMY…) |
| **Position** | The same angle, when both fixtures' pan and tilt ranges are known. Otherwise, the same pan and tilt values |

A position's angle is measured from each fixture's own body, not from the stage. So a head hung a
different way, or one whose profile gives no angles, may point somewhere else. For positions you
focus by hand, aim one fixture of each model, then save into the same preset from each.

**Down** and **Audience** are different: they hold a direction on the stage, not values. Each
fixture gets the pan and tilt that point it that way from where it hangs, so a hung head and one
on the floor both point down. Overwriting one of them saves values like any other preset.

Colour wheels are numbered differently on each model, so only fixtures of a model you saved get
the wheel position. To use it on another model, save from that model too: one preset can hold
several models.

## Using a Preset

**In the universe view**, a click puts the preset's values on the selected fixtures, as hand-set
values in the [programmer](/programming/playback#the-programmer). The stage changes at once, just
as when you set values by hand.

**In the scene editor**, a click writes the preset's values into the scene for the selected
fixtures, and links them to it. A scene sets one kind of value, so it only shows its own widget:
a Position scene shows Pan/Tilt and its presets, not the Color Picker. In the cue pool, the scene's
line shows the preset's name when all its fixtures use the same preset.

**Recording keeps the link.** Say you put a preset on fixtures in the universe view, then
[record](/programming/scenes#recording-from-the-stage) them. The new scene is linked to that
preset for those fixtures. A fixture you changed by hand after the preset is recorded with its own
values, not linked.

## Linked Scenes

A scene linked to a preset follows it. Overwrite the preset (**ADD**, then **Into** that preset),
and every linked scene gets the new values, in every group. That includes a scene that is playing:
the stage changes at once.

A link is per fixture and per kind. A scene's colour can follow *Deep blue* while its position is
its own.

**Changing a value by hand breaks the link.** If you set a linked fixture's colour in the scene
editor (with a fader or the Color Picker), that fixture keeps your colour and stops following the
preset. The scene's other fixtures stay linked. Click the preset again to link it back.

**Deleting a preset** doesn't change any scene. Linked scenes keep the values they had, and are no
longer linked.
