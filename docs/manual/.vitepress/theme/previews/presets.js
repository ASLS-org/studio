/*
 * Live preview presets: what <LivePreview preset="…"> mounts. Each one is a real Studio component
 * and the demo show objects it gets (public/presets/manual.showfile.json).
 *
 * The demo show is the home page's rig: universe 0 "Stage"; fixtures 0–3 "MAC Aura 1" to
 * "MAC Aura 4" (Standard mode, 14 channels, hung 6 m up at x = −4.5, −1.5, 1.5, 4.5); group 0
 * "Rig" with cues "Warm wash" (scene), "Rainbow" (effect), "Ballyhoo" (effect), "Sunset" (scene),
 * saved before cues had one family each, so split per family on load (one cue per family, same
 * name): Intensity 0 Warm wash, 1 Rainbow, 2 Ballyhoo, 3 Sunset; Colour 4 Warm wash, 7 Rainbow,
 * 8 Ballyhoo, 10 Sunset; Position 5 Warm wash, 9 Ballyhoo, 11 Sunset; Beam 6 Warm wash, 12 Sunset;
 * and chase 0 "Story" (8 bars, each cue 2 bars, its lanes copied for each part).
 *
 * Sizes are Studio's, measured in a 1440×900 window: the modifier strip is 239px tall and each
 * widget keeps its own width; the patch bay and the group pool are 620px tall. The preview shows
 * the component at that size on Studio's idle surface, scaled down to fit the page.
 *
 * Fields:
 * - title: the frame's title while paused or loading
 * - component: lazy import of the real .vue
 * - props(show): the component's props, from the demo show
 * - height: stage height (px). width: stage width (px; default: the component's own width)
 * - componentWidth / componentHeight: the component's box when it differs from the stage (a
 *   widget that fills its row in Studio; a demo whose popup needs more room than the widget)
 * - stage: the component drives the rig: while it runs, the page's floating visualizer card comes
 *   next to it (FloatingVisualizer.vue), so readers see what it does; the stage is the component's
 *   size (a demo with popups gets room for them); popupInBox: its popups open in its own box (a
 *   component that is a popup, e.g. the visualizer settings, next to the card)
 * - fit: 'scale' (default: whole, scaled down to fit) or 'scroll' (panels wider than the page)
 * - view(view, show): sets up the preview's own view state (src/views/view.state.js) before it
 *   mounts: the panel, group or chase it shows (the selection follows, as in Studio)
 * - clock: true when it shows anything moving (Studio's clock runs while it's the active preview)
 * - demo: steps a fake cursor plays on the component (previews/demo.js); the reader watches. A
 *   demo plays its flow to the end; each loop starts again from the demo show
 * - video: the page's recording of it, played when the preview can't run
 * - webgl: needs WebGL (stage presets do too; without it, the video or a message)
 *
 * Nothing interactive that opens a hardware connection or saves files belongs here (no
 * connections widget or popup; the toolbar only as a demo, which points at its entries and
 * never runs one).
 */

/* eslint-disable import/no-unresolved -- resolved by the manual's Vite alias */
const fixture = (show, id) => show.fixturePool.getFromId(id);
const group = (show) => show.groupPool.getFromId(0);
const cue = (show, id) => group(show).cuePool.getFromId(id);
const chase = (show) => group(show).chasePool.getFromId(0);
/** Plays every cue of a name: an older look, split per family, plays whole */
const playAll = (show, name) => group(show).cuePool.cues
  .filter((c) => c.name === name).forEach((c) => c.cue(true));
const universe = (show) => show.universePool.getFromId(0);

/** Height of Studio's modifier strip, where every widget sits */
const STRIP = 239;

const FixtureControl = () => import('./FixtureControl.vue');
const FixturePool = () => import('@/views/activities/app/fragments/modifiers/_widgets/modifier.widget.fixture.pool.vue');
const PatchBay = () => import('@/views/activities/app/fragments/patch-bay/patch-bay.fragment.vue');
const GroupPool = () => import('@/views/activities/app/fragments/group-pool/group-pool.fragment.vue');
const CuePool = () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.modifier.widget.cuepool.vue');
const EffectModifier = () => import('@/views/activities/app/fragments/modifiers/group/group.effect.modifier.fragment.vue');
const Timeline = () => import('@/views/activities/app/fragments/modifiers/chase/_widgets/chase.modifier.widget.timeline.vue');
const UniverseModifier = () => import('@/views/activities/app/fragments/modifiers/universe/universe.modifier.fragment.vue');
const Toolbar = () => import('@/views/activities/app/fragments/toolbar/toolbar.fragment.vue');
const OutputsPopup = () => import('@/views/activities/app/fragments/toolbar/_popups/outputs/popup.outputs.vue');
const VisualizerSettings = () => import('@/views/activities/app/fragments/toolbar/_popups/popup.visualizer.vue');
const Console = () => import('@/views/activities/app/fragments/console/console.fragment.vue');

/* ── Demo steps ─────────────────────────────────────────────────────── */

/** A fixture row in the patch bay (under its universe) */
const patchRow = (has) => ({ click: '.uikit_list_item.uikit_sublist_body', has });
/** A row in a widget's list */
const row = (has) => ({ click: '.uikit_list_item', has });
/**
 * A cue's play button in the cue pool (plays or stops it), by its order on screen, column after
 * column: Intensity 0 Warm wash, 1 Rainbow, 2 Ballyhoo, 3 Sunset; Colour 4 Warm wash, 5 Rainbow,
 * 6 Ballyhoo, 7 Sunset; Position 8 Warm wash, 9 Ballyhoo, 10 Sunset; Beam 11 Warm wash, 12 Sunset
 */
const cueBody = (nth) => ({ click: '.cue_chip .cue_chip_play', nth });
/** The cue pool's width in Studio (its four family columns) */
const CUEPOOL = 772;
/** A popup's button */
const popupButton = (has) => ({ click: '.popup .uikit_button', has });
/**
 * The fixture pool widget only asks for deletion: its panel deletes. As the universe panel does,
 * delete from the show
 * @param {Show} show
 * @returns {Function} delete handler
 */
const unpatch = (show) => (fixtures) => fixtures.forEach((f) => show.deleteFixture(f));
/**
 * As the group panel does: take the fixtures out of the group
 * @param {Show} show
 * @returns {Function} delete handler
 */
const ungroup = (show) => (fixtures) => fixtures.forEach((f) => group(show).deleteFixture(f));
/** Opens a toolbar menu */
const openMenu = (has) => ({ click: '.header_menu', has });
/** With a menu open, hovering another header switches to it (as in Studio) */
const hoverMenu = (has) => ({ move: '.header_menu', has });
/** Points at a menu entry (never clicks: entries run Studio actions) */
const pointEntry = (has) => ({ move: '.menu_list .uikit_list_item', has, after: 500 });

const FILE_MENU = [
  { caption: 'File' },
  openMenu('File'),
  { caption: null },
  pointEntry('New Showfile'),
  pointEntry('Load Showfile'),
  pointEntry('Save Showfile Locally'),
  pointEntry('Export Showfile'),
  pointEntry('Versions'),
  { wait: 900 },
];
/** The toolbar: a desktop-wide bar, shown at a typical width with room for its menus */
const TOOLBAR = {
  title: 'Toolbar',
  width: 760,
  height: 280,
  componentWidth: 760,
  componentHeight: 40,
  component: Toolbar,
  // Studio's clock runs, so the toolbar shows the show playing
  clock: true,
};

/**
 * Preset registry, by id
 * @type {Object<string, Object>}
 */
const PRESETS = {
  /* ── Trying a fixture (universe view), with the rig beside ── */
  'fixture-channels': {
    title: 'Channels',
    width: 742,
    height: STRIP,
    componentWidth: 742,
    componentHeight: STRIP,
    stage: true,
    component: FixtureControl,
    props: (show) => ({ fixture: fixture(show, 1), widget: 'channels' }),
    clock: true,
  },
  'fixture-color': {
    title: 'Color Picker',
    width: 810,
    height: STRIP,
    componentWidth: 810,
    componentHeight: STRIP,
    stage: true,
    component: FixtureControl,
    props: (show) => ({ fixture: fixture(show, 1), widget: 'color' }),
    clock: true,
  },
  'fixture-pantilt': {
    title: 'Pan/Tilt',
    width: 650,
    height: STRIP,
    componentWidth: 650,
    componentHeight: STRIP,
    stage: true,
    component: FixtureControl,
    props: (show) => ({ fixture: fixture(show, 1), widget: 'pantilt' }),
    clock: true,
  },
  'fixture-settings': {
    title: 'Fixture Settings',
    width: 300,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/universe/_widgets/universe.modifier.widget.fixture.settings.vue'),
    props: (show) => ({ fixture: fixture(show, 0) }),
  },
  'fixture-position': {
    title: 'Position Tool',
    width: 450,
    height: STRIP,
    componentWidth: 450,
    componentHeight: STRIP,
    stage: true,
    component: () => import('@/views/activities/app/fragments/modifiers/universe/_widgets/universe.modifier.widget.fixture.position.tool.vue'),
    props: (show) => ({
      fixtures: [fixture(show, 0)],
      universeFixtures: universe(show).fixturePool.fixtures,
    }),
    clock: true,
  },
  'universe-settings': {
    title: 'Universe',
    width: 250,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/universe/_widgets/universe.modifier.widget.settings.vue'),
    props: (show) => ({ modelValue: universe(show) }),
  },
  /* ── Groups and cues ── */
  'group-settings': {
    title: 'Group Settings',
    width: 150,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.modifier.widget.settings.vue'),
    props: (show) => ({ group: group(show) }),
  },
  'group-cuepool': {
    title: 'Cue Pool',
    width: CUEPOOL,
    height: STRIP,
    componentWidth: CUEPOOL,
    componentHeight: STRIP,
    stage: true,
    component: CuePool,
    props: (show) => ({ group: group(show) }),
    clock: true,
  },
  'cue-settings': {
    title: 'Cue Settings',
    width: 350,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.modifier.widget.cue.settings.vue'),
    props: (show) => ({ cue: cue(show, 10) }),
  },
  'scene-curve': {
    title: 'Fade in',
    width: 381,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/_widgets/modifier.widget.curve.vue'),
    props: (show) => ({ fade: cue(show, 10).fadeIn, timed: true }),
  },
  'effect-fade': {
    title: 'Fade in',
    width: 381,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/_widgets/modifier.widget.curve.vue'),
    props: (show) => ({ fade: cue(show, 9).fadeIn, timed: true }),
    start: (show) => { cue(show, 9).fadeIn.duration = 2; },
  },
  'effect-wave': {
    title: 'Effect Tool',
    width: 665,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.effect.modifier.widget.wave.vue'),
    props: (show) => ({ channel: cue(show, 9).channels[0] }),
    clock: true,
  },
  'effect-pantilt-scope': {
    title: 'Pan/Tilt Scope',
    width: 560,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.effect.modifier.widget.scope.pantilt.vue'),
    props: (show) => ({ effect: cue(show, 9) }),
    clock: true,
  },
  'effect-colour-scope': {
    title: 'Colour Scope',
    width: 600,
    height: STRIP,
    component: () => import('@/views/activities/app/fragments/modifiers/group/_widgets/group.effect.modifier.widget.scope.colour.vue'),
    props: (show) => ({ effect: cue(show, 7) }),
    clock: true,
  },
  /* ── Panels ── */
  'patch-bay': {
    title: 'Patch Bay',
    width: 200,
    height: 620,
    componentWidth: 200,
    componentHeight: 620,
    stage: true,
    component: PatchBay,
    clock: true,
  },
  'group-pool': {
    title: 'Group Pool',
    width: 601,
    height: 620,
    componentWidth: 601,
    componentHeight: 620,
    stage: true,
    component: GroupPool,
    clock: true,
  },
  'group-modifier': {
    title: 'Group',
    height: STRIP,
    fit: 'scroll',
    component: () => import('@/views/activities/app/fragments/modifiers/group/group.modifier.fragment.vue'),
    view: (view) => view.openGroup(0),
    clock: true,
  },
  'scene-modifier': {
    title: 'Scene',
    height: STRIP,
    fit: 'scroll',
    component: () => import('@/views/activities/app/fragments/modifiers/group/group.scene.modifier.fragment.vue'),
    props: (show) => ({ scene: cue(show, 10) }),
    clock: true,
  },
  'chase-modifier': {
    title: 'Chase',
    width: 1440,
    componentWidth: 1440,
    height: STRIP,
    fit: 'scroll',
    component: () => import('@/views/activities/app/fragments/modifiers/chase/chase.modifier.fragment.vue'),
    view: (view) => view.openChase(0, 0),
    clock: true,
  },
  /* ── Visualizer ── */
  'visualizer-modes': {
    // Select a fixture in the patch bay: the visualizer shows its transform controls; T, R, H
    title: 'Patch Bay',
    width: 200,
    height: 520,
    componentWidth: 200,
    componentHeight: 520,
    stage: true,
    component: PatchBay,
    demo: [
      { caption: 'Select a fixture' },
      patchRow('MAC Aura 2'),
      { wait: 1500 },
      { caption: 'T: move (arrows)' },
      { key: 't', global: true },
      { wait: 2500 },
      { caption: 'R: rotate (rings)' },
      { key: 'r', global: true },
      { wait: 2500 },
      { caption: 'H: hide the controls' },
      { key: 'h', global: true },
      { wait: 2200 },
      { key: 't', global: true },
      { caption: null },
    ],
  },
  /* ── On stage: a cue pool next to the visualizer, a cursor plays cues ── */
  'scene-stage': {
    // The rig's scenes: Sunset's colour fades in over Warm wash's, then stops and hands it back
    title: 'Cue Pool',
    width: CUEPOOL,
    height: STRIP,
    componentWidth: CUEPOOL,
    componentHeight: STRIP,
    stage: true,
    component: CuePool,
    props: (show) => ({ group: group(show) }),
    clock: true,
    demo: [
      { caption: 'Warm wash in Intensity: the heads fade up over 1 bar, and stay on' },
      cueBody(0),
      { wait: 3000 },
      { caption: 'Warm wash in Colour: its colour fades in' },
      cueBody(4),
      { wait: 3000 },
      { caption: 'Sunset in Colour: fades in over 1 bar, over Warm wash' },
      cueBody(7),
      { wait: 3800 },
      { caption: 'Stop Sunset: Warm wash\'s colour, still on underneath, comes back' },
      cueBody(7),
      { wait: 3600 },
      { caption: null },
    ],
  },
  'effect-stage': {
    // The rig's effects: a hue chase across the heads, then crossing circles in blue
    title: 'Cue Pool',
    width: CUEPOOL,
    height: STRIP,
    componentWidth: CUEPOOL,
    componentHeight: STRIP,
    stage: true,
    component: CuePool,
    props: (show) => ({ group: group(show) }),
    clock: true,
    demo: [
      cueBody(0),
      { caption: 'Rainbow in Colour: the hue cycles, one head after the other' },
      cueBody(5),
      { wait: 7000 },
      cueBody(5),
      { caption: 'Ballyhoo in Position: pan and tilt draw crossing circles' },
      cueBody(9),
      { wait: 7000 },
      cueBody(9),
      { caption: null },
    ],
  },
  /* ── Demos: a cursor plays the flow on the real component, to the end ── */
  'patch-bay-select': {
    title: 'Patch Bay',
    width: 200,
    height: 520,
    componentWidth: 200,
    componentHeight: 520,
    stage: true,
    component: PatchBay,
    demo: [
      { caption: 'Click: one fixture' },
      patchRow('MAC Aura 1'),
      { wait: 1500 },
      { caption: 'Ctrl + click: add to the selection' },
      { ...patchRow('MAC Aura 3'), ctrl: true },
      { ...patchRow('MAC Aura 4'), ctrl: true },
      { wait: 2500 },
      { caption: null },
    ],
  },
  'patch-bay-new': {
    // New opens the media popup: a DMX universe (the only type so far), named, then added
    title: 'Patch Bay',
    width: 440,
    height: 420,
    component: PatchBay,
    demo: [
      { caption: 'New: choose what to add' },
      { click: '.patch_bay_header .uikit_button', has: 'new' },
      { wait: 1200 },
      { caption: 'A DMX universe: name it' },
      { field: 'Name', text: 'Truss', within: '.popup' },
      { caption: 'OK adds it to the patch bay' },
      popupButton('ok'),
      { wait: 2600 },
      { caption: null },
    ],
  },
  'patch-bay-filter': {
    title: 'Patch Bay',
    width: 200,
    height: 420,
    component: PatchBay,
    demo: [
      { caption: 'Type to filter' },
      { type: '.uikit_list_searchbox input', text: 'Aura 3' },
      { caption: null },
      { wait: 2200 },
    ],
  },
  'fixture-pool-delete': {
    title: 'Fixture Pool',
    width: 480,
    height: 420,
    componentWidth: 250,
    componentHeight: STRIP,
    stage: true,
    component: FixturePool,
    props: (show) => ({ pool: universe(show).fixturePool, onDelete: unpatch(show) }),
    clock: true,
    demo: [
      row('MAC Aura 4'),
      { caption: 'Delete or Backspace' },
      { key: 'Delete' },
      { wait: 1200 },
      { caption: 'Confirm: the fixture leaves the show' },
      popupButton('ok'),
      { wait: 2600 },
      { caption: null },
    ],
  },
  'group-fixture-pool-delete': {
    title: 'Fixture Pool',
    width: 520,
    height: 420,
    componentWidth: 250,
    componentHeight: STRIP,
    component: FixturePool,
    props: (show) => ({ pool: group(show).fixturePool, onDelete: ungroup(show) }),
    demo: [
      row('MAC Aura 4'),
      { caption: 'Delete or Backspace' },
      { key: 'Delete' },
      { wait: 1200 },
      { caption: 'Confirm: it leaves the group (it stays patched)' },
      popupButton('ok'),
      { wait: 2400 },
      { caption: null },
    ],
  },
  'patch-add': {
    // The universe view's fixture pool Add opens the patch popup (the patch bay's New doesn't
    // yet). A PAR is patched, appears in the rig, and is hung at the front with the Position Tool
    title: 'Universe',
    width: 480,
    height: 620,
    componentWidth: 345,
    componentHeight: STRIP,
    stage: true,
    component: UniverseModifier,
    view: (view) => view.openUniverse(0),
    clock: true,
    demo: [
      { caption: 'Add opens the patch popup' },
      { click: '.uikit_button', has: 'add' },
      { wait: 900 },
      { caption: 'Pick a fixture' },
      { click: '.popup .uikit_list_item', has: 'Bundled (GDTF)' },
      { click: '.popup .uikit_list_item', has: 'Generic PAR RGBW' },
      { wait: 900 },
      { caption: 'OK patches it at the first free address, hung 4 m up' },
      popupButton('ok'),
      { wait: 1200 },
      { caption: 'Select it: the Position Tool shows where it went' },
      row('Generic PAR RGBW'),
      { wait: 2800 },
      { caption: null },
    ],
  },
  'cuepool-add': {
    // A new cue starts empty and only opens: programming is blind, the stage doesn't change
    title: 'Cue Pool',
    width: CUEPOOL,
    height: 420,
    componentWidth: CUEPOOL,
    componentHeight: STRIP,
    stage: true,
    component: CuePool,
    props: (show) => ({ group: group(show) }),
    clock: true,
    demo: [
      { caption: 'Warm wash is playing' },
      cueBody(0),
      { wait: 2600 },
      { caption: 'add in the Intensity column\'s head: a new Intensity cue' },
      { click: '.cue_column_intensity .cue_column_add' },
      { wait: 900 },
      { caption: 'Name it' },
      { field: 'Name', text: 'Blackout', within: '.popup' },
      { caption: 'OK adds it to the Intensity column' },
      popupButton('ok'),
      { wait: 1600 },
      { caption: 'It opens: the stage doesn\'t change, programming is blind' },
      { wait: 3600 },
      { caption: 'Set its values in the scene editor, then press its play button' },
      { wait: 2600 },
      { caption: null },
    ],
  },

  'effect-channel-add': {
    // Rainbow plays (its Intensity and Colour effects); its Colour effect lists colour channels
    // only: adding White, then narrowing it, softens the colours
    title: 'Effect',
    width: 760,
    height: 520,
    componentWidth: 760,
    componentHeight: STRIP,
    stage: true,
    component: EffectModifier,
    props: (show) => ({ effect: cue(show, 7) }),
    start: (show) => {
      cue(show, 1).cue(true);
      cue(show, 7).cue(true);
    },
    clock: true,
    demo: [
      { caption: 'Rainbow\'s Colour effect plays: red, green and blue in waves' },
      { wait: 3000 },
      { caption: 'Add a modulated channel: a Colour effect lists the colour channels' },
      { click: '.uikit_button', has: 'add' },
      { wait: 1500 },
      { caption: 'Pick White' },
      { click: '.popup .uikit_list_item', has: 'White' },
      popupButton('ok'),
      { wait: 1000 },
      { caption: 'White joins the waves over its whole range: the colours wash out' },
      { wait: 3500 },
      { caption: 'Narrow it: Min and Max bound the wave' },
      row('White'),
      { field: 'Min', text: '0' },
      { field: 'Max', text: '90' },
      { caption: 'Softer colours; the Colour Scope shows what each head gets' },
      { wait: 6000 },
      { caption: null },
    ],
  },

  'group-pool-new': {
    // A group for the two outer heads, then its fixtures shown on stage
    title: 'Group Pool',
    width: 601,
    height: 620,
    componentWidth: 601,
    componentHeight: 620,
    stage: true,
    component: GroupPool,
    clock: true,
    demo: [
      { caption: 'New' },
      { click: '.uikit_button', has: 'new' },
      { wait: 900 },
      { caption: 'Pick its fixtures: the two outer heads' },
      { click: '.popup .uikit_list_item.uikit_sublist_body', has: 'MAC Aura 1' },
      { click: '.popup .uikit_list_item.uikit_sublist_body', has: 'MAC Aura 4' },
      { caption: 'Name it' },
      { field: 'Name', text: 'Outer pair', within: '.popup' },
      { caption: 'OK creates it' },
      popupButton('ok'),
      { wait: 1400 },
      { caption: 'A new column: its own cues and chases, for those two heads only' },
      { wait: 3600 },
      { caption: null },
    ],
  },

  'chase-play': {
    // The Story chase from start to end: 8 bars, 16 s at 120 BPM
    title: 'Group Pool',
    width: 601,
    height: 620,
    componentWidth: 601,
    componentHeight: 620,
    stage: true,
    component: GroupPool,
    clock: true,
    demo: [
      { caption: 'Play the Story chase' },
      { click: '.uikit_chase_btn' },
      { caption: 'Warm wash, Rainbow, Ballyhoo, Sunset: 2 bars each' },
      { wait: 16500 },
      { caption: 'Click again to stop' },
      { click: '.uikit_chase_btn' },
      { wait: 1500 },
      { caption: null },
    ],
  },
  'master-row': {
    title: 'Group Pool',
    width: 601,
    height: 620,
    componentWidth: 601,
    componentHeight: 620,
    stage: true,
    component: GroupPool,
    clock: true,
    demo: [
      { caption: 'Master row 0: chase 0 of every group' },
      { click: '.uikit_chase.master .uikit_chase_btn' },
      { wait: 8500 },
      { caption: 'Again to stop' },
      { click: '.uikit_chase.master .uikit_chase_btn' },
      { wait: 1500 },
      { caption: null },
    ],
  },
  console: {
    // The demo show's console page (Rig's cues, the Story chase, Grand and Rig faders, DBO,
    // Play/Pause, Tap, the BPM knob: 36 by 24 cells), locked: readers play it, unlock to edit
    title: 'Console',
    width: 680,
    height: 520,
    componentWidth: 680,
    componentHeight: 520,
    stage: true,
    component: Console,
    clock: true,
    view(view) {
      Object.assign(view, { consoleLocked: true });
    },
  },
  'timeline-add': {
    // The Story chase plays; a Sunset item is added in bar 1 over Warm wash, then removed
    title: 'Sequence',
    width: 760,
    componentWidth: 760,
    height: STRIP,
    component: Timeline,
    props: (show) => ({ pool: chase(show) }),
    view: (view) => view.openChase(0, 0),
    demo: [
      { caption: 'Double click a lane: a cue item (here Sunset, in bar 1)' },
      { dblclick: '.widget_pool_timeline_grid_row', nth: 3, x: 90 },
      { wait: 2600 },
      { caption: 'Drag its edges to resize it, its body to move it' },
      { wait: 2200 },
      { caption: 'Right click it to remove it' },
      { context: '.widget_pool_timeline_grid_row', nth: 3, x: 110 },
      { wait: 1800 },
      { caption: null },
    ],
  },

  /* ── Toolbar ── */
  'toolbar-menus': {
    ...TOOLBAR,
    demo: [
      ...FILE_MENU,
      { caption: 'Edit' },
      hoverMenu('Edit'),
      { caption: null },
      pointEntry('Undo'),
      pointEntry('Redo'),
      { wait: 900 },
      { caption: 'Preferences' },
      hoverMenu('Preferences'),
      { caption: null },
      pointEntry('Visualizer'),
      pointEntry('Outputs'),
      { wait: 900 },
      { caption: 'About' },
      hoverMenu('About'),
      { caption: null },
      pointEntry('Manual'),
      pointEntry('License'),
      pointEntry('Credits'),
      { wait: 1200 },
    ],
  },
  'visualizer-settings': {
    // Preferences → Visualizer beside the stage: every section acts on the rig as it changes
    // (device settings are this browser's; they never reach Studio). Studio's size: 534 × 309
    title: 'Visualizer settings',
    width: 534,
    height: 309,
    componentWidth: 534,
    componentHeight: 309,
    stage: true,
    popupInBox: true,
    component: VisualizerSettings,
    props: () => ({ modelValue: true }),
    start: (show) => playAll(show, 'Sunset'),
    clock: true,
  },
  /* ── Outputs: demos only, they never connect ── */
  'outputs-popup': {
    // Preferences → Outputs: the demo show's gateway and route; a route is added left to right
    // (universe, gateway, Add) and pointed at its node; Connect is pointed at, never clicked
    title: 'Outputs',
    width: 1024,
    height: 552,
    componentWidth: 1024,
    componentHeight: 552,
    component: OutputsPopup,
    props: () => ({ modelValue: true }),
    demo: [
      { caption: 'Universes, gateways, and where each route goes: one wire per route' },
      { wait: 2400 },
      { caption: 'Left to right: a universe, the gateway it goes through…' },
      { click: '.outputs_flow_universe .uikit_list_item', nth: 0 },
      { wait: 1000 },
      { click: '.outputs_flow_gateway .uikit_list_item', nth: 0 },
      { wait: 1000 },
      { caption: '…then Add above Destinations: the new route opens on the right' },
      { click: '.outputs_flow_route .outputs_flow_head .uikit_button' },
      { wait: 1200 },
      { caption: 'Address: your Art-Net node. Net, Subnet and Universe: what it listens to' },
      { field: 'Address', text: '2.0.0.11', within: '.outputs_side' },
      { wait: 2000 },
      { caption: 'A gateway\'s page: where it runs, its session, and what happened' },
      { click: '.outputs_flow_gateway .uikit_list_item', nth: 0 },
      { wait: 1200 },
      { move: '.outputs_side .uikit_button', has: 'connect' },
      { wait: 2400 },
      { caption: null },
    ],
  },
  'universe-output': {
    // A universe's Output widget: its routes and their checks; OUTPUTS is pointed at
    title: 'Universe',
    width: 560,
    height: STRIP,
    componentWidth: 560,
    componentHeight: STRIP,
    component: UniverseModifier,
    view: (view) => view.openUniverse(0),
    demo: [
      { caption: 'Output: where this universe is sent, one row per route' },
      { move: '.universe_output .uikit_list_body .uikit_list_item' },
      { wait: 1600 },
      { caption: 'Its check turns a route off, and on again' },
      { click: '.universe_output .uikit_list_body .uikit_list_item_check' },
      { wait: 1000 },
      { click: '.universe_output .uikit_list_body .uikit_list_item_check' },
      { wait: 1000 },
      { caption: 'OUTPUTS opens the workspace on this universe; a route opens it on that route' },
      { move: '.universe_output .uikit_button', has: 'outputs' },
      { wait: 2400 },
      { caption: null },
    ],
  },
  'toolbar-file': { ...TOOLBAR, demo: FILE_MENU },
};

export default PRESETS;
