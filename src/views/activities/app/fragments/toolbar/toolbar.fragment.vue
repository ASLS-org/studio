<template>
  <uk-flex
    tabindex="0"
    center-v
    class="navigation_header"
  >
    <uk-menu :menus="menus" />
    <uk-spacer />
    <p>{{ saveState ? "" : "*" }} {{ project }}</p>
    <uk-spacer />

    <!-- The tempo: the show's, or the timeline's while its tempo lane sets it (then locked) -->
    <uk-flex
      center-both
      class="bpm_container"
      :title="tempoLocked ? TEMPO_LOCKED : undefined"
      @click="()=>{}"
    >
      <h3>BPM: </h3>
      <uk-num-input
        :model-value="shownBpm"
        :locked="tempoLocked"
        style="margin-left:var(--space-4);width:60px"
        @update:model-value="setBpm"
      />
      <div
        class="colored_dot"
        :style="{
          animationDuration: 60000 / Math.round(shownBpm) + 'ms',
          animationPlayState: transport === 'paused' ? 'paused' : 'running'
        }"
      />
    </uk-flex>
    <!-- The Fade master while it times the console's presses (not at Cue): a click puts it
         back at Cue -->
    <uk-flex
      v-if="fadeStep"
      center-both
      class="fade_container"
      title="The Fade master times the cues played from the console: click to set it back to Cue"
      @click="resetFade()"
    >
      <uk-icon
        class="toolbar_icon"
        name="spline"
      />
      <h3>FADE {{ fadeStep }}</h3>
    </uk-flex>
    <!-- The transport: Play runs the timeline from its start marker, Pause holds the whole show,
         Stop ends the timeline (back at the marker); each lit in its colour while it is the
         state, the state named after them -->
    <uk-flex
      center-v
      class="transport_container"
    >
      <div
        class="transport_button"
        title="Play the timeline from its start marker (Space)"
        @click="transportPlay()"
      >
        <div
          class="play_state_icon playing"
          :class="{ lit: transport === 'playing' }"
        />
      </div>
      <div
        class="transport_button"
        title="Pause the show, or go on (Shift+Space)"
        @click="transportPause()"
      >
        <div
          class="play_state_icon paused"
          :class="{ lit: transport === 'paused' }"
        />
      </div>
      <div
        class="transport_button"
        :title="transport === 'stopped'
          ? 'Back to the start of the timeline'
          : 'Stop the timeline, back at its start marker (Space)'"
        @click="transportStop()"
      >
        <div
          class="play_state_icon stopped"
          :class="{ lit: transport === 'stopped' }"
        />
      </div>
      <h3 class="transport_state">
        {{ transport }}
      </h3>
    </uk-flex>
    <uk-flex
      center-both
      class="tap_container"
      :class="{ toolbar_block_disabled: tempoLocked }"
      :title="tempoLocked ? TEMPO_LOCKED : undefined"
      @click="tapTempo()"
    >
      <uk-icon
        class="toolbar_icon"
        name="tap"
      />
      <h3>TAP TEMPO</h3>
    </uk-flex>
    <!-- Record what is on stage into scenes (greyed without a group) -->
    <uk-flex
      center-both
      class="record_container"
      :class="{ toolbar_block_disabled: !canRecord }"
      :title="canRecord
        ? 'Records what is on stage into a group\'s scenes (Ctrl+Shift+R)'
        : 'Make a group first: scenes are recorded into a group'"
      @click="openRecord()"
    >
      <uk-icon
        class="toolbar_icon"
        name="record"
      />
      <h3>RECORD</h3>
    </uk-flex>
    <!-- Empty the programmer: how many fixtures hold hand-set values (greyed at none) -->
    <uk-flex
      center-both
      class="clear_container"
      :class="{ toolbar_block_disabled: !heldCount }"
      :title="heldCount
        ? `${heldCount} fixture${heldCount === 1 ? '' : 's'} set by hand: clear them so they `
          + 'follow playback again (Ctrl+Shift+C)'
        : 'Nothing is set by hand'"
      @click="clearProgrammer()"
    >
      <uk-icon
        class="toolbar_icon"
        name="sweep"
      />
      <h3>CLEAR{{ heldCount ? ` ${heldCount}` : '' }}</h3>
    </uk-flex>
    <uk-flex
      center-both
      class="output_container"
      :title="outputTitle"
      @click="connectionsPopupState = true"
    >
      <uk-icon
        class="toolbar_icon"
        name="connection"
      />
      <h3>OUTPUT</h3>
      <!-- The output's state: idle, sending, connecting, busy or lost -->
      <div
        class="output_state_icon"
        :class="outputState"
      />
    </uk-flex>
    <visualizer-popup v-model="visualizerPopupState" />
    <audio-popup v-model="audioPopupState" />
    <license-popup v-model="licensePopupState" />
    <credits-popup v-model="creditsPopupState" />
    <newshow-popup v-model="newProjectPopupState" />
    <export-popup
      v-model="exportPopupState"
      :assets="exportAssets"
    />
    <outputs-popup v-model="connectionsPopupState" />
    <record-popup v-model="recordPopupState" />
    <versions-popup v-model="versionsPopupState" />
  </uk-flex>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import LiveMixin from '@/views/mixins/live.mixin';
import Targets from '@/models/DMX/targets';
import Timing, { FADE_STEPS } from '@/models/DMX/timing';
import EventBus from '@/plugins/eventbus';
import { OUTPUT_STATE } from '@/models/DMX/output.pool.model';
import Programmer from '@/models/DMX/programmer';
import History from '@/models/DMX/history';
import { platform, matchShortcut } from '@/views/utils/platform';
import openShow from '@/views/utils/open.show';
import exportShow from '@/views/utils/export.show';
import ShowPackage from '@/models/DMX/show.package';
import keepStorage from '@/models/utils/storage';
import { GATEWAY_STATUS } from '@/plugins/wsc.connection';
import VisualizerPopup from './_popups/popup.visualizer.vue';
import AudioPopup from './_popups/popup.audio.vue';
import LicensePopup from './_popups/popup.license.vue';
import CreditsPopup from './_popups/popup.credits.vue';
import NewshowPopup from './_popups/popup.newshow.vue';
import ExportPopup from './_popups/popup.export.vue';
import VersionsPopup from './_popups/popup.versions.vue';
import OutputsPopup from './_popups/outputs/popup.outputs.vue';
import RecordPopup from './_popups/popup.record.vue';

/**
 * Window events that end an edit gesture and trigger a save state check
 *
 * @constant {Array<String>} SAVE_STATE_EVENTS
 */
const SAVE_STATE_EVENTS = ['pointerup', 'keyup', 'change'];
/**
 * Window events that start an edit gesture: what the last gesture recorded becomes an undo step
 *
 * @constant {Array<String>} GESTURE_START_EVENTS
 */
const GESTURE_START_EVENTS = ['pointerdown', 'keydown'];
/**
 * Delay in milliseconds before the save state is checked after an edit gesture
 *
 * @constant {Number} SAVE_STATE_REFRESH_DELAY
 */
const SAVE_STATE_REFRESH_DELAY = 250;

export default {
  name: 'ToolbarFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    VisualizerPopup,
    AudioPopup,
    LicensePopup,
    CreditsPopup,
    NewshowPopup,
    ExportPopup,
    VersionsPopup,
    OutputsPopup,
    RecordPopup,
  },
  mixins: [LiveMixin],
  data() {
    return {
      /**
       * Current show project naem
       * @todo, change name/use show handle directly ?
       */
      project: this.$show.name,
      /**
       * Current show savestate
       */
      saveState: true,
      /**
       * The files the show being exported uses (ShowPackage.assets)
       */
      exportAssets: undefined,
      /**
       * What the BPM field and Tap say while the timeline sets the tempo
       */
      TEMPO_LOCKED: 'The timeline sets the tempo while it plays (its tempo lane): stop it to set '
        + 'the BPM',
      /**
       * Toolbarmenu configuration object
       */
      menus: [
        {
          name: 'File',
          selected: false,
          items: [
            {
              name: 'New Showfile',
              icon: 'newfile',
              shortcut: 'Shift+N',
              callback: () => {
                this.displayNewProjectPopup();
              },
            },
            {
              name: 'Load Showfile',
              icon: 'folder',
              shortcut: 'Ctrl+O',
              callback: () => {
                this.loadFile();
              },
            },
            {
              name: 'Save Showfile Locally',
              shortcut: 'Ctrl+S',
              icon: 'save',
              callback: () => {
                this.saveLocal();
              },
            },
            {
              name: 'Export Showfile',
              shortcut: 'Ctrl+Shift+S',
              icon: 'export',
              callback: () => {
                this.exportFile();
              },
            },
            {
              name: 'Versions…',
              icon: 'folder',
              callback: () => {
                this.versionsPopupState = true;
              },
            },
          ],
        },
        {
          name: 'Edit',
          selected: false,
          items: [
            {
              name: 'Undo',
              icon: 'undo',
              shortcut: 'Ctrl+Z',
              disabled: true,
              callback: () => {
                this.undo();
              },
            },
            {
              name: 'Redo',
              icon: 'redo',
              shortcut: 'Ctrl+Shift+Z',
              disabled: true,
              callback: () => {
                this.redo();
              },
            },
          ],
        },
        {
          name: 'Preferences',
          selected: false,
          items: [
            {
              name: 'Visualizer',
              shortcut: 'Ctrl+Shift+V',
              icon: 'visualizer',
              callback: () => {
                this.displayVisualizerPopup();
              },
            },
            {
              name: 'Audio',
              icon: 'waveform',
              callback: () => {
                this.audioPopupState = true;
              },
            },
            {
              name: 'Outputs',
              shortcut: 'Ctrl+Shift+o',
              icon: 'zoom',
              callback: () => {
                this.connectionsPopupState = true;
              },
            },
          ],
        },
        {
          name: 'About',
          selected: false,
          items: [
            {
              name: 'Manual',
              icon: 'help',
              callback: () => {
                window.open(import.meta.env.VITE_MANUAL_URL, '_blank');
              },
            },
            {
              name: 'License',
              icon: 'key',
              callback: () => {
                this.displayLicensePopup();
              },
            },
            {
              name: 'Credits',
              icon: 'opensource',
              callback: () => {
                this.displayCreditsPopup();
              },
            },
            {
              name: 'Contact',
              icon: 'contact',
              callback: () => {
                window.open('https://github.com/timekadel', '_blank');
              },
            },
          ],
        },
      ],
    };
  },
  computed: {
    /**
     * The tempo playing (the timeline's while its tempo lane sets it), read live
     *
     * @type {Number}
     */
    shownBpm() {
      return this.live(this.$show.bpm);
    },
    /**
     * The transport's state ('playing', 'paused' or 'stopped'), read live
     *
     * @type {String}
     */
    transport() {
      return this.live(this.$show.transport);
    },
    /**
     * Whether the timeline sets the tempo: the BPM field and Tap do nothing then
     *
     * @type {Boolean}
     */
    tempoLocked() {
      return this.live(this.$show.tempoLocked);
    },
    /**
     * The Fade master's step while it isn't at Cue ("½ BAR"), else null: runtime, read live
     *
     * @type {?String}
     */
    fadeStep() {
      // eslint-disable-next-line no-unused-expressions
      this.liveFrame;
      return Timing.step > 0 ? FADE_STEPS[Timing.step].name.toUpperCase() : null;
    },
    /**
     * The steps Undo and Redo would apply (their names, null when none)
     *
     * @type {{undo: ?String, redo: ?String}}
     */
    history() {
      return { undo: History.state.undo, redo: History.state.redo };
    },
    /**
     * I/O popup state
     */
    bpmPopupState: modal('toolbar.bpm', 'app'),
    /**
     * Outputs popup state
     */
    connectionsPopupState: modal('toolbar.connections', 'app'),
    /**
     * Record popup display state
     */
    recordPopupState: modal('toolbar.record', 'app'),
    /**
     * Versions popup display state (File → Versions…)
     */
    versionsPopupState: modal('toolbar.versions', 'app'),
    /**
     * How many fixtures hold hand-set values (the programmer's)
     *
     * @type {Number}
     */
    heldCount() {
      return Programmer.state.held.length;
    },
    /**
     * Whether there is a group to record into
     *
     * @type {Boolean}
     */
    canRecord() {
      return this.$show.groupPool.groups.length > 0;
    },
    /**
     * What the output indicator shows (OUTPUT_STATE)
     */
    outputState() {
      return this.$show.outputPool.state;
    },
    /**
     * The output indicator's tooltip: what's lost, else the state
     */
    outputTitle() {
      const pool = this.$show.outputPool;
      if (this.outputState === OUTPUT_STATE.LOST) {
        const lost = pool.outputs.filter((g) => g.session.errored || g.session.lost
          || g.session.status === GATEWAY_STATUS.ERROR);
        return `Output lost: ${lost.map((g) => g.name).join(', ')}. Click to open Outputs`;
      }
      if (this.outputState === OUTPUT_STATE.BUSY) {
        const busy = pool.outputs.filter((g) => g.session.traffic?.skipped > 0);
        return `A gateway can't keep up: frames are being skipped (${busy.map((g) => g.name).join(', ')}). Click to open Outputs`;
      }
      return {
        [OUTPUT_STATE.IDLE]: 'Nothing is sent. Click to set up Outputs',
        [OUTPUT_STATE.CONNECTING]: 'Connecting to a gateway…',
        [OUTPUT_STATE.SENDING]: 'Every route is sending',
      }[this.outputState];
    },
    /**
     * Credits popup state
     */
    creditsPopupState: modal('toolbar.credits', 'app'),
    /**
     * License popup state
     */
    licensePopupState: modal('toolbar.license', 'app'),
    /**
     * New project popup state
     */
    newProjectPopupState: modal('toolbar.newshow', 'app'),
    /**
     * Export Show popup state
     */
    exportPopupState: modal('toolbar.export', 'app'),
    /**
     * Visualizer popup state
     */
    visualizerPopupState: modal('toolbar.visualizer', 'app'),
    /**
     * Audio settings popup state
     */
    audioPopupState: modal('toolbar.audio', 'app'),
  },
  watch: {
    history: {
      handler({ undo, redo }) {
        // The Edit menu names the steps, greyed when there is none
        const [undoItem, redoItem] = this.menus.find((m) => m.name === 'Edit').items;
        undoItem.name = undo ? `Undo ${undo}` : 'Undo';
        undoItem.disabled = !undo;
        redoItem.name = redo ? `Redo ${redo}` : 'Redo';
        redoItem.disabled = !redo;
      },
      immediate: true,
    },
  },
  mounted() {
    // Each step notes where it was made; after an undo or redo the view goes back there, and
    // the saved state and the live read-outs follow the show
    History.context = () => this.$view.where;
    History.onApply = (where) => {
      this.$view.goTo(where);
      this.$show.refreshSaveState();
      this.$liveTicker?.bump();
    };
    // Ctrl+Y redoes too, outside a Mac (there, ⇧⌘Z only: ⌘Y is the browser's history)
    this.removeRedoShortcut = this.$keyboard?.addShortcut(
      (e) => !platform.mac && matchShortcut(e, 'Ctrl+Y'),
      () => this.redo(),
    );
    this.$show.on('saveState', (state) => {
      this.saveState = state;
    });
    EventBus.on('app_ready', () => {
      this.project = this.$show.name;
    });
    // The transport's keys, global shortcuts (never while typing or in a popup): Space plays or
    // stops the timeline, Shift+Space pauses the show or lets it go on
    this.removePlayShortcut = this.$keyboard?.addShortcut(
      (e) => e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey,
      () => (this.$show.transport === 'playing' ? this.transportStop() : this.transportPlay()),
    );
    this.removePauseShortcut = this.$keyboard?.addShortcut(
      (e) => e.code === 'Space' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey,
      () => this.transportPause(),
    );
    // Record and Clear: toolbar blocks, with their shortcuts from any view
    this.removeRecordShortcut = this.$keyboard?.addShortcut(
      (e) => matchShortcut(e, 'Ctrl+Shift+R'),
      () => this.openRecord(),
    );
    this.removeClearShortcut = this.$keyboard?.addShortcut(
      (e) => matchShortcut(e, 'Ctrl+Shift+C'),
      () => this.clearProgrammer(),
    );
    this.saveStateTimer = null;
    // The undo revision the save state was last compared at
    this.checkedRevision = History.revision;
    SAVE_STATE_EVENTS.forEach((event) => {
      window.addEventListener(event, this.scheduleSaveStateRefresh, true);
    });
    GESTURE_START_EVENTS.forEach((event) => {
      window.addEventListener(event, this.endStep, true);
    });
  },
  beforeUnmount() {
    if (this.removePlayShortcut) this.removePlayShortcut();
    if (this.removePauseShortcut) this.removePauseShortcut();
    if (this.removeRecordShortcut) this.removeRecordShortcut();
    if (this.removeClearShortcut) this.removeClearShortcut();
    clearTimeout(this.saveStateTimer);
    SAVE_STATE_EVENTS.forEach((event) => {
      window.removeEventListener(event, this.scheduleSaveStateRefresh, true);
    });
    GESTURE_START_EVENTS.forEach((event) => {
      window.removeEventListener(event, this.endStep, true);
    });
    if (this.removeRedoShortcut) this.removeRedoShortcut();
    History.onApply = null;
    History.context = null;
  },
  methods: {
    /**
     * The BPM field set by hand (nothing while the timeline sets the tempo)
     *
     * @public
     * @param {Number} bpm
     */
    setBpm(bpm) {
      this.$show.bpm = bpm;
      this.$liveTicker.bump();
    },
    /**
     * Tap tempo (nothing while the timeline sets the tempo)
     *
     * @public
     */
    tapTempo() {
      this.$show.tapTempo();
      this.$liveTicker.bump();
    },
    /**
     * Puts the Fade master back at Cue
     *
     * @public
     */
    resetFade() {
      Targets.set(this.$show, 'lighting.fade', 0);
    },
    /**
     * Re-checks the show's saved state once an edit gesture has settled
     *
     * @public
     */
    scheduleSaveStateRefresh() {
      clearTimeout(this.saveStateTimer);
      this.saveStateTimer = setTimeout(() => {
        // What the gesture changed is one undo step. Only a step changes what is saved: a press
        // that played something records none and skips the comparison (it serialises the show)
        History.commit();
        if (History.revision === this.checkedRevision) return;
        this.checkedRevision = History.revision;
        this.$show.refreshSaveState();
      }, SAVE_STATE_REFRESH_DELAY);
    },
    /**
     * A new gesture starts: what the previous one changed is one undo step, even when it ended
     * less than the settle delay ago
     *
     * @public
     */
    endStep() {
      History.commit();
    },
    /**
     * Undoes the last step (Edit → Undo, Ctrl+Z)
     *
     * @public
     */
    undo() {
      History.undo();
    },
    /**
     * Does the last undone step again (Edit → Redo, Ctrl+Shift+Z, Ctrl+Y)
     *
     * @public
     */
    redo() {
      History.redo();
    },
    /**
     * Empties the programmer: every fixture follows playback again
     *
     * @public
     */
    clearProgrammer() {
      Programmer.clear();
      this.$liveTicker?.bump();
    },
    /**
     * Opens Record, when the show has a group to record into
     *
     * @public
     */
    openRecord() {
      if (this.canRecord) this.recordPopupState = true;
    },
    /**
     * The transport's Play: the timeline plays from its start marker, the show goes on
     *
     * @public
     */
    transportPlay() {
      this.$show.play();
      this.$liveTicker.bump();
    },
    /**
     * The transport's Pause: holds the show, or lets it go on
     *
     * @public
     */
    transportPause() {
      this.$show.pause();
      this.$liveTicker.bump();
    },
    /**
     * The transport's Stop: the timeline stops, back at its start marker (or at the start)
     *
     * @public
     */
    transportStop() {
      this.$show.stop();
      this.$liveTicker.bump();
    },
    /**
     * Load showfile from native file loader
     *
     * @public
     * @async
     */
    async loadFile() {
      const el = document.createElement('input');
      el.type = 'file';
      el.accept = '.qxw,.asls,.json,';
      el.style.display = 'none';
      el.addEventListener('change', async () => {
        if (el.files) await openShow(this, () => this.$show.loadFromFile(el.files[0]));
        document.body.removeChild(el);
      });
      document.body.appendChild(el);
      el.click();
    },
    /**
     * Exports the show with the files it uses, asking which when it uses any
     *
     * @public
     * @async
     */
    async exportFile() {
      this.exportAssets = await ShowPackage.assets(this.$show);
      const { fixtures, music, missing } = this.exportAssets;
      if (fixtures.length || music.length || missing.length) this.exportPopupState = true;
      else await exportShow(this.$show);
    },
    /**
     * Saves the show on this device
     *
     * @public
     * @async
     */
    async saveLocal() {
      keepStorage();
      try {
        await this.$show.persistLocally();
      } catch (err) {
        EventBus.emit('app_error', new Error(`The show was not saved: ${err.message}. Its last save `
          + 'is unchanged. Export the show to keep your changes.'));
        return;
      }
      // Each save is also kept as a version (the last 10 per show)
      this.$show.keepVersion('saved');
    },
    /**
     * Display visualizer popup
     *
     * @public
     */
    displayVisualizerPopup() {
      this.visualizerPopupState = true;
    },
    /**
     * Display new project popup
     *
     * @public
     */
    displayNewProjectPopup() {
      this.newProjectPopupState = true;
    },
    /**
     * Display license popup
     *
     * @public
     */
    displayLicensePopup() {
      this.licensePopupState = true;
    },
    /**
     * Display credits popup
     *
     * @public
     */
    displayCreditsPopup() {
      this.creditsPopupState = true;
    },
    /**
     * Display BPM popup
     *
     * @public
     */
    displayBPMPopup() {
      this.bpmPopupState = true;
    },
  },
};
</script>

<style scoped>
.navigation_header {
  min-height: var(--header-height);
  width: 100%;
  background: var(--primary-light);
  border-bottom: var(--border-width) solid var(--primary-dark);
  z-index: 20;
}
.header_menu,
.bpm_container,
.fade_container,
.tap_container,
.record_container,
.clear_container,
.transport_container,
.output_container {
  height: 100%;
  padding: 0 var(--space-7);
  border-left: var(--border-width) solid var(--primary-dark);
}
/* The transport: a cell per button, the state named after them (fixed width: the bar never
   shifts when it changes) */
.transport_container {
  padding: 0;
}
.transport_button {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 var(--space-5);
  cursor: pointer;
}
.transport_button:hover {
  background: var(--secondary-darker);
}
.transport_button:active {
  background: var(--secondary-dark);
}
.transport_state {
  align-self: center;
  width: 64px; /* the longest state, "stopped", "playing" */
  padding-right: var(--space-5);
}
.fade_container:active,
.tap_container:active, .record_container:active, .clear_container:active,
.output_container:active {
  background: var(--secondary-dark) !important;
}
.fade_container:hover,
.tap_container:hover, .record_container:hover, .clear_container:hover,
.output_container:hover {
  background: var(--secondary-darker);
  cursor: pointer;
}
.toolbar_block_disabled.record_container,
.toolbar_block_disabled.clear_container,
.toolbar_block_disabled.tap_container {
  background: none !important;
  cursor: not-allowed !important;
}
.toolbar_block_disabled h3 {
  color: var(--secondary-light);
}
.toolbar_icon {
  height: var(--icon-md) !important;
  width: var(--icon-md) !important;
  margin-right: var(--space-4);
  fill: var(--secondary-lighter) !important;
}
/* The Fade master lit in the Console mode's colour: it times the console's presses */
.fade_container h3 {
  color: var(--accent-violet);
}
.fade_container .toolbar_icon {
  fill: var(--accent-violet) !important;
}
.toolbar_block_disabled .toolbar_icon {
  fill: var(--secondary-light) !important;
}
/* The tempo: a ring that fills on the beat. The fill is a disc fading in over it: it never stops,
   and an opacity runs without painting, where a colour is painted 60 times a second */
.colored_dot {
  position: relative;
  height: 10px;
  width: 10px;
  border-radius: var(--radius-round);
  border: 2px solid var(--accent-sea-green);
  background: var(--primary-light);
  margin-left: var(--space-7);
}
.colored_dot::after {
  position: absolute;
  inset: -2px; /* over the ring */
  content: "";
  border-radius: inherit;
  background: var(--accent-sea-green);
  animation: softblink infinite alternate;
  animation-duration: inherit;
  animation-play-state: inherit;
}
.output_state_icon {
  height: 10px;
  width: 10px;
  border-radius: var(--radius-round);
  margin-left: var(--space-7);
  background: var(--secondary-light);
}
/* The toolbar's colours: sea green as PLAYING, gold as PAUSED, red as STOPPED */
.output_state_icon.sending {
  background: var(--accent-sea-green);
}
.output_state_icon.connecting,
.output_state_icon.busy {
  background: var(--accent-gold);
}
.output_state_icon.lost {
  background: var(--accent-red);
}
/* The transport's icons, grey until lit in the state's colour */
.play_state_icon {
  --state-color: var(--secondary-light-alt);
  height: var(--icon-xs);
  width: var(--icon-xs);
}
.play_state_icon.playing.lit {
  --state-color: var(--accent-sea-green);
}
.play_state_icon.paused.lit {
  --state-color: var(--accent-gold);
}
.play_state_icon.stopped.lit {
  --state-color: var(--accent-red);
}
.play_state_icon.playing {
  width: 0;
  height: 0;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-left: 10px solid var(--state-color);
}
.play_state_icon.stopped {
  background: var(--state-color);
  border-radius: var(--radius-sm);
}
.play_state_icon.paused {
  background:
    linear-gradient(
      90deg ,
      var(--state-color) 0px,
      var(--state-color) 3px,
      transparent 3px,
      transparent 7px,
      var(--state-color) 7px,
      var(--state-color) 10px
    );
}

@keyframes softblink {
  0% {
    opacity: 0;
  }
  50%,
  100% {
    opacity: 1;
  }
}
</style>
