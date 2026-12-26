# Glossary

The terms this manual uses, in alphabetical order.

| Term | Meaning |
| --- | --- |
| **Address** | Where a fixture listens in its universe: the first of its channels, from 1 to 512 as on the fixture's display. [Patching](/programming/patching#patch-settings) |
| **Art-Net** | A protocol that carries DMX universes over a computer network. Studio's gateway sends it; an Art-Net node turns it back into DMX on a cable. [Outputs](/rig/outputs) |
| **Audio clip** | A song placed on a music lane of the timeline: where it starts, the part of the file it plays, its gain and fades, and the song's tempo and downbeat. [The Timeline](/programming/timelines#audio-clips) |
| **Bar** | Four beats. Cue and chase durations are counted in bars, so they follow the tempo: at 120 BPM a bar lasts 2 s. [Timing](/concepts/timing) |
| **Blind** | How the cue pool programs: a click on a cue opens it without playing it, and editing a cue that isn't playing doesn't change the stage; its play button plays it. [Programming blind](/programming/scenes#programming-blind) |
| **BPM** | Beats per minute: the show's tempo, set in the toolbar or with **Tap Tempo**. [Timing](/concepts/timing) |
| **Cell** | A repeated part of a fixture with its own channels: a pixel of a bar, a head of a multi-head fixture. Scenes and effects can treat each cell on its own. [Fixture Library](/rig/fixtures#cells) |
| **Channel** | One controllable value of a fixture (a dimmer, a colour, pan), sent as a number from 0 to 255. Each channel takes one address. [Patching](/programming/patching#channels) |
| **Chase** | A sequence of a group's cues, measured in bars: each cue item plays a cue from a point, for a length. [Chases](/programming/chases) |
| **Clear** | Empties the [programmer](/programming/playback#the-programmer): the channels go back to what playback gives them, at once. Parked channels stay. |
| **Console** | Your show's own control surface: pages of buttons, faders and knobs on a grid, each one playing a target. A mode of its own. [The Console](/interface/console) |
| **Covered** | Playing, but showing nothing: what you pressed after it holds its families on every fixture it reaches. A covered chase runs on underneath and shows again when that stops; a press on a covered key stops it like any other. [What plays together](/concepts/timing#what-plays-together) |
| **Cue** | Something a group does: a scene or an effect, kept in the group's cue pool. [Show structure](/concepts/#cue) |
| **Clip** | A chase placed on the timeline, on its group's lane: where it starts, how long it plays (looping the chase or cutting it) and where in the chase it begins. [The Timeline](/programming/timelines#lanes-and-clips) |
| **Cue item** | One entry on a chase's Sequence: a cue, where it starts and how long it lasts. [Chases](/programming/chases#the-sequence) |
| **DBO** | Dead blackout: the Sections column's **Blackout**. Every level goes dark at once without moving the grand master; parked channels stay. [Grand Master and DBO](/programming/playback#grand-master-and-dbo) |
| **DMX (DMX512)** | The standard language of stage lights: 512 values per universe, sent many times a second. [How Studio works](/introduction/overview) |
| **Downbeat** | The first beat of a bar. A song's downbeat, set in its audio clip's panel, is the moment of its first bar in the file: Studio lines it up with a bar of the timeline. [Lining up a song](/programming/timelines#lining-up-a-song) |
| **Effect** | A cue that moves channels along a waveform between a minimum and a maximum, offset from fixture to fixture. [Effects](/programming/effects) |
| **Fade** | How a cue moves into its values (**Fade in**) or out of them into what is underneath (**Fade out**), over its own time in bars, along its curve. [Scenes](/programming/scenes#fade-in-and-fade-out) |
| **Fade master** | A console knob or fader that sets how long the cues you turn on or off from the console fade (**Cue**: their own fades; 0 to 4 bars), read when you press; the toolbar shows **FADE** while it isn't at **Cue**. The cue pool, chases and held hits keep their own fades, unless a held key's **Fades** is set to **Fade master**. Not saved. [Timing changes live](/interface/console#timing-changes-live) |
| **Family** | What a channel does on stage: **Intensity** (dimmer, shutter, strobe), **Colour**, **Position** (pan and tilt) or **Beam** (zoom, focus, gobos, prisms, iris, frost). A cue sets one family, and on each fixture a family shows the last cue pressed there; each family has its column in the cue pool. [What plays together](/concepts/timing#what-plays-together) |
| **Fixture** | One light in the show, patched at an address in a universe, in a mode. [Show structure](/concepts/#fixture) |
| **Gateway** | The small program that receives Studio's output and sends it to your lights (as Art-Net). Built into the desktop app; run on its own with the browser version. Studio connects to it, and reconnects on its own. [Outputs](/rig/outputs#_2-connect-studio-to-the-gateway) |
| **GDTF** | General Device Type Format: the file format manufacturers use to describe their fixtures, with their channels, 3D models and gobos. [Fixture Library](/rig/fixtures#gdtf-fixtures) |
| **Gobo** | A pattern placed in a beam to project a shape. The visualizer draws gobos on the floor and in the haze. [Visualizer](/interface/visualizer/#light-on-stage) |
| **GO** | Starts the next section of the show, in their order (the bottom of the Sections column, or a console button); **◀** (Back) the one before. [Sections](/programming/playback#sections) |
| **Grand master** | The knob under the Sections column: scales every level Studio sends, after the group knobs, programmer values included. Not saved. [Grand Master and DBO](/programming/playback#grand-master-and-dbo) |
| **Group** | A set of fixtures programmed together. It owns its cues and chases, which only touch its fixtures. [Groups](/programming/groups) |
| **Haze** | Fine smoke in the air that makes beams visible. The visualizer's **Haze density** sets how much. [Visualizer](/interface/visualizer/#haze-light) |
| **Hold** | A console button's mode where it acts while you hold it and acts back when you let go: a cue plays while held. [The Console](/interface/console#playing-the-console) |
| **Isolate** | A group button: while any group is isolated, only isolated groups' playback is sent. [Group Controls](/programming/playback#group-controls) |
| **Kept** | A colour, aim or beam the fixtures keep as it was when its cue stopped, until another cue takes that family; NOW reads "kept:" and the cue, whose row keeps its fill where it stopped. [The Cue Pool](/programming/scenes#the-cue-pool) |
| **Lane** | A row of the timeline: one per group, holding that group's clips, the music lanes, holding songs, and the camera lane, holding shots. [The Timeline](/programming/timelines#lanes-and-clips) |
| **Layer** | A cue **Mode**: the cue plays over the cue it takes over and gives it back when stopped, fading in from it and back into it. [What plays together](/concepts/timing#what-plays-together) |
| **Mode** (app) | How the window is laid out for one job, **Program**, **Timeline** or **Console**, chosen on the mode rail at the left edge. [Modes](/getting-started/interface#modes) |
| **Mode** (cue) | What a cue does to the cue it takes over: **Replace** or **Layer**. [Cue settings](/programming/scenes#cue-settings) |
| **Mode** (fixture) | A fixture's DMX setup: how many channels it uses and in what order. It must match the mode set on the light itself. [Fixture Library](/rig/fixtures#finding-a-fixture) |
| **Music lane** | A row of the timeline holding songs as audio clips, above the groups' lanes; the music plays with the timeline and the lights follow it. [Music](/programming/timelines#music) |
| **NOW** | The line in each cue pool column's head: what the stage shows of that family and where it comes from (a cue, a chase's item, **kept** from a stopped cue, or **rest**). It only shows. [The Cue Pool](/programming/scenes#the-cue-pool) |
| **OFL (Open Fixture Library)** | A free, community-made library of fixture descriptions. Studio has 480 of them built in. [Fixture Library](/rig/fixtures) |
| **Output delay** | How much later your speakers sound than the browser knows (Bluetooth headphones, some audio interfaces), set in **Preferences → Audio** so the playhead and the lights follow the music as you hear it. [Hearing the music in time](/programming/timelines#hearing-the-music-in-time) |
| **Park** | Locks a channel at a value above everything else (cues, the programmer, **Clear**) until you unpark it; saved with the show. [Parking a channel](/programming/playback#parking-a-channel) |
| **Patch** | Telling Studio which lights you have, at which addresses, in which universes. [Patching](/programming/patching) |
| **Phase** | Where a fixture is on an effect's waveform, in degrees. Spreading phases makes a movement travel across the rig. [Effects](/programming/effects#how-an-effect-moves) |
| **Preset** | A named colour or position, saved once and put on fixtures in one click. Scenes that use it stay linked and change when it is overwritten. [Presets](/programming/palettes) |
| **Press** | Playing a cue, holding a flash, starting a chase or a section. In each family, what you pressed last wins; a chase is one press, its steps aren't. [What plays together](/concepts/timing#what-plays-together) |
| **Programmer** | Where the values you set by hand in the universe view go: they win over every cue until you **Clear** them, and aren't saved. [The programmer](/programming/playback#the-programmer) |
| **Quantize** | When a chase you start actually begins: at once, or on the next bar, half bar, beat or half beat. [Chases](/programming/chases#chase-settings) |
| **Record** | Saves the values you set by hand (the programmer) into a group's scenes, one per family. The scenes play at once and the programmer lets go, so the stage doesn't change. [Recording from the stage](/programming/scenes#recording-from-the-stage) |
| **Release** | A group button (under the Sections column: every group's): turns off the cues you played by hand, giving the stage back to the chases. [Group Controls](/programming/playback#group-controls) |
| **Replace** | A cue **Mode** (new cues): the cue turns off the cue it takes over once faded in. [What plays together](/concepts/timing#what-plays-together) |
| **Rest** | Where a family goes when no cue holds it: Intensity back to where the fixture started (dimmer at 0, shutter as its file sets it), colour, position and beam where they are (**kept**) until another cue takes them. [What plays together](/concepts/timing#what-plays-together) |
| **Port-address** | An Art-Net universe number, written Net.Subnet.Universe (0.1.2). [Outputs](/rig/outputs#_3-route-a-universe) |
| **Route** | One universe sent through one gateway to one receiver, with its protocol and universe number. A universe can have several. [Outputs](/rig/outputs#_3-route-a-universe) |
| **sACN** | Another protocol for DMX over a network (E1.31). Not sent by the bundled gateway yet. [Outputs](/rig/outputs#what-s-verified) |
| **Scene** | A cue that brings channels to set values, with a fade. [Scenes](/programming/scenes) |
| **Section** | A row of the group pool: one chase per group started together, named and coloured in the Sections column; in order, your show's running order. [Sections](/programming/playback#sections) |
| **Sequence** | The chase view's lanes of cue items along bars, where a chase is edited. [Chases](/programming/chases#the-sequence) |
| **Shot** | A view of the stage on the timeline's camera lane, held by the 3D view's camera for as long as it lasts; the camera moves between shots, or cuts where they touch. [The Timeline](/programming/timelines#the-camera-lane) |
| **Showfile** | A show saved as a file (`.asls`): everything you programmed, with its songs and imported fixtures, for the web and desktop versions. [Showfiles](/rig/showfiles) |
| **Snap** | A console key: while held, the **Fade master** acts as 0, so the looks you switch change at once. [Timing changes live](/interface/console#timing-changes-live) |
| **Spread** | Values spaced evenly across several fixtures, in the order you picked them: beams fanning along a path, a colour gradient, rising dimmers. [Spreading values](/programming/playback#spreading-values) |
| **Target** | What a console widget plays: a cue, a chase, a section, GO or Back, a group's knob, Isolate or Blackout, the grand master, DBO, Play/Pause, Tap, the BPM or the timeline. [The Console](/interface/console#playing-the-console) |
| **Tempo lane** | The timeline's row under the ruler: tempo points joined by a line that sets the show's tempo while the timeline plays, ramping between points and jumping where two share a beat. [The Timeline](/programming/timelines#the-tempo-lane) |
| **Timeline** | The show arranged along time: each group's chases placed as clips on its lane, played the same way every time. A mode of its own. [The Timeline](/programming/timelines) |
| **Undo step** | One change **Edit → Undo** takes back: a gesture, such as a drag, a field, a delete or a popup's **OK**. [Undo and Redo](/getting-started/interface#undo-and-redo) |
| **Universe** | A block of 512 DMX channels, sent through one output. [Show structure](/concepts/#universe) |
| **Version** | A copy of the show Studio keeps on this computer each time you save, also when you discard unsaved changes or restore another version: the last ten per show, in **File → Versions…**. [Versions](/rig/showfiles#versions) |
| **Visualizer** | Studio's 3D view of your rig, driven by the same values as your lights. [Visualizer](/interface/visualizer/) |
| **Widget** | A button, fader or knob on the console, bound to a target. (Studio's panels are widgets too: [The Interface](/getting-started/interface#widgets).) [The Console](/interface/console) |
| **WSC (Web Show Control)** | The protocol Studio uses to talk to the gateway. You never set it: it is how Studio reaches a gateway. [Outputs](/rig/outputs#_2-connect-studio-to-the-gateway) |
