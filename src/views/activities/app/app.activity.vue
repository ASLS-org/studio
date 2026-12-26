<template>
  <uk-flex
    col
    class="app_activity"
  >
    <toolbar />
    <uk-flex class="app_body">
      <!-- The modes (Program, Console…): one icon each, down the left edge -->
      <mode-rail />
      <uk-flex
        ref="modeArea"
        col
        class="mode_area"
      >
        <!-- The visualizer stays in this row in every mode: never unmounted or moved, so its
             WebGL state survives a switch. Program's regions are hidden, not unmounted -->
        <uk-flex
          class="top_fragments"
          :class="{ full: inConsole }"
          :style="{ '--patch-bay-width': `${patchBayWidth}px` }"
        >
          <app-live-region :shown="program">
            <uk-flex class="top_fragment_left">
              <patch-bay />
              <!-- The patch bay's right border: drag it to widen it (up to twice its width) -->
              <uk-resize-handle
                class="patch_bay_resize"
                axis="x"
                @resize="patchBayWidth = $event"
              />
              <group-pool />
            </uk-flex>
          </app-live-region>
          <!-- Mounted on its first visit, then hidden like Program's panels: switching back is
               instant and its widgets don't refresh while hidden -->
          <app-live-region
            v-if="timelineVisited"
            :shown="inTimeline"
          >
            <timeline-arrangement class="mode_panel" />
          </app-live-region>
          <app-live-region
            v-if="consoleVisited"
            :shown="inConsole"
          >
            <console-fragment class="mode_panel" />
          </app-live-region>
          <visualizer />
        </uk-flex>
        <!-- The border between the top panels and the modifier strip (Timeline: the clip
             panel, always there so the visualizer keeps its size): drag it to share the height -->
        <uk-resize-handle
          v-show="program || inTimeline"
          axis="y"
        />
        <app-live-region :shown="program">
          <modifier />
        </app-live-region>
        <app-live-region
          v-if="timelineVisited"
          :shown="inTimeline"
        >
          <timeline-clip />
        </app-live-region>
      </uk-flex>
    </uk-flex>
    <popup-splash
      v-model="loader.state"
      :loader="loader"
    />
    <missing-fixtures-popup style="z-index: 999" />
    <missing-audio-popup style="z-index: 999" />
    <!-- At startup, when Studio closed with unsaved changes -->
    <popup-recover
      v-model="recoverPopupState"
      :record="recovery"
    />
    <error-popup
      v-model="errorPopupState"
      style="z-index: 1000"
      :error="errPopup.error"
    />
  </uk-flex>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import EventBus from '@/plugins/eventbus';
import ShowStore from '@/models/DMX/show.store';
import { DEFAULT_MODE } from '@/views/view.state';

import Toolbar from './fragments/toolbar/toolbar.fragment.vue';
import PatchBay from './fragments/patch-bay/patch-bay.fragment.vue';
import GroupPool from './fragments/group-pool/group-pool.fragment.vue';
import Visualizer from './fragments/visualizer/visualizer.fragment.vue';
import Modifier from './fragments/modifiers/modifier.fragment.vue';
import ModeRail from './fragments/rail/rail.fragment.vue';
import ConsoleFragment from './fragments/console/console.fragment.vue';
import TimelineArrangement from './fragments/timeline/timeline.arrangement.vue';
import TimelineClip from './fragments/timeline/timeline.clip.vue';
import AppLiveRegion from './app.live.region.vue';

import PopupSplash from './_popups/popup.splash.vue';
import ErrorPopup from './_popups/popup.error.vue';
import MissingFixturesPopup from './_popups/popup.missing.fixtures.vue';
import MissingAudioPopup from './_popups/popup.missing.audio.vue';
import PopupRecover from './_popups/popup.recover.vue';

export default {
  name: 'AppActivity',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    Toolbar,
    PatchBay,
    GroupPool,
    Visualizer,
    Modifier,
    ModeRail,
    ConsoleFragment,
    TimelineArrangement,
    TimelineClip,
    AppLiveRegion,
    PopupSplash,
    ErrorPopup,
    MissingFixturesPopup,
    MissingAudioPopup,
    PopupRecover,
  },
  data() {
    return {
      /**
       * Patch bay width (px): the group pool's width limits leave room for it
       */
      patchBayWidth: 200,
      /**
       * Error popup description object
       */
      errPopup: {
        error: new Error(),
      },
      /**
       * App readyness state
       */
      ready: false,
      /**
       * App loading state
       */
      loading: true,
      /**
       * Handle to show loading property
       */
      loader: this.$show.loading,
      /**
       * The recovery copy found at startup, newer than the last save (else null)
       */
      recovery: null,
      /**
       * Whether Console has been shown (it is mounted from then on)
       */
      consoleVisited: this.$view.mode === 'console',
      /**
       * Whether Timeline has been shown (it is mounted from then on)
       */
      timelineVisited: this.$view.mode === 'timeline',
    };
  },
  computed: {
    /**
     * Whether Program is the mode: its panels show (else they're hidden, kept as they were)
     *
     * @type {Boolean}
     */
    program() {
      return this.$view.mode === DEFAULT_MODE;
    },
    /**
     * Whether Console is the mode
     *
     * @type {Boolean}
     */
    inConsole() {
      return this.$view.mode === 'console';
    },
    /**
     * Whether Timeline is the mode
     *
     * @type {Boolean}
     */
    inTimeline() {
      return this.$view.mode === 'timeline';
    },
    /**
     * Error popup display state (stays open across a show load)
     */
    errorPopupState: modal('app.error', 'app', true),
    /**
     * Recover Show popup display state
     */
    recoverPopupState: modal('app.recover', 'app', true),
  },
  watch: {
    /**
     * Switching modes: a list or field focused in a region now hidden lets go of the keys
     */
    inConsole(shown) {
      if (shown) this.consoleVisited = true;
    },
    inTimeline(shown) {
      if (shown) this.timelineVisited = true;
    },
    '$view.mode': function dropHiddenFocus() {
      const focused = document.activeElement;
      if (focused && this.$refs.modeArea?.$el?.contains(focused)
        && !focused.closest('.visualizer')) {
        focused.blur();
      }
    },
    '$show.loading': {
      deep: true,
      handler(value) {
        this.loader = value;
      },
    },
  },
  async mounted() {
    EventBus.on('visualizer_loaded', this.setup);
    EventBus.on('app_error', (err) => {
      this.loader.message = 'An error occured while loading the app...';
      this.errPopup.error = err;
      this.errorPopupState = true;
    });
    window.addEventListener('beforeunload', this.keepUnsavedChanges);
  },
  beforeUnmount() {
    window.removeEventListener('beforeunload', this.keepUnsavedChanges);
  },
  methods: {
    /**
     * Studio closes: unsaved changes go to the recovery copy now (best effort: writes after each
     * edit already cover a crash)
     *
     * @public
     */
    keepUnsavedChanges() {
      this.$show.refreshSaveState();
      this.$show.writeRecovery();
    },
    /**
     * Setup App. Opens the saved show, else the demo show: saved in its turn, unless the saved
     * show is there but can't be opened (it is left for the next start)
     *
     * @public
     */
    async setup() {
      const recovery = await ShowStore.readRecovery().catch(() => null);
      let opened = false;
      let failure = null;
      try {
        opened = await this.$show.loadSaved();
      } catch (err) {
        failure = `Your saved show could not be opened: ${err?.message || err}. It is still on this `
          + 'device: this is the demo show, not saved over it.';
      }
      // Read before the demo is saved
      const { savedAt } = this.$show;
      if (!opened) {
        const res = await fetch(`${import.meta.env.VITE_STATIC_URL}demo/showfiles/demo.showfile.json`);
        await this.$show.loadFromData(await res.json());
        if (!failure) {
          await this.$show.persistLocally().catch((err) => {
            failure = `Studio can't save shows on this device: ${err.message}. Export your shows to `
              + 'keep them.';
          });
        }
      }

      Object.assign(this.$show.loading, {
        message: 'Waiting for views to settle',
        percentage: 90,
      });

      await new Promise((r) => { setTimeout(r, 500); });
      this.$show.loading.state = false;
      this.ready = true;
      EventBus.emit('app_ready');
      if (failure) EventBus.emit('app_error', new Error(failure));
      if (recovery && recovery.at > savedAt) {
        this.recovery = recovery;
        this.recoverPopupState = true;
      }
    },
  },
};
</script>

<style>
.v-application--wrap {
  min-height: 100% !important;
  position: relative;
}
.v-main__wrap {
  overflow: hidden !important;
  position: relative;
}
</style>

<style scoped>
.app_activity{
  position: relative;
  height:100%;
  width: 100%;
}
.app_body {
  flex: 1;
  min-height: 0;
  width: 100%;
}
.mode_area {
  flex: 1;
  min-width: 0;
  height: 100%;
}
/* Program: the top panels and the modifier strip share the height (the strip below them gets
   about 230 px at first, as before the rail) */
.top_fragments {
  z-index: 10;
  overflow: hidden;
  min-height: calc(100% + var(--header-height) - 500px);
  max-height: calc(100% + var(--header-height) - 280px);
  height: calc(100% + var(--header-height) - 280px);
}
/* Console: the row takes the whole height, whatever the border's drag */
.top_fragments.full {
  min-height: 100% !important;
  max-height: 100% !important;
  height: 100% !important;
}
/* The console or the timeline takes 60 % beside the visualizer, and the whole row when the
   visualizer hides */
.mode_panel {
  flex: 1 0 60%;
  min-width: 0;
}
.top_fragment_left{
  flex: 1;
}
.visualizer {
  height: 100% !important;
}
</style>
