<template>
  <uk-flex
    col
    class="visualizer"
    :class="{ hidden }"
  >
    <uk-flex
      class="header"
      gap="12"
    >
      <h3>Visualizer</h3>
      <uk-spacer />
      <uk-button
        v-show="!hidden"
        icon="home"
        label="Home"
        @click="goHome"
      />
      <uk-button
        v-show="!hidden"
        icon="focus"
        label="Frame"
        @click="frameSelection"
      />
      <uk-button
        v-show="!hidden"
        icon="hide"
        style="margin-right: var(--space-4)"
        label="Hide"
        @click="toggleVisibility"
      />
      <uk-icon
        v-show="hidden"
        name="hide"
        style="fill: var(--secondary-lighter); cursor: pointer"
        @click="toggleVisibility"
      />
    </uk-flex>

    <!-- The canvas and what floats over it (the view gizmo) -->
    <div
      v-show="!hidden"
      class="stage"
    >
      <canvas
        id="visualizer"
        ref="visualizer"
      />
    </div>
  </uk-flex>
</template>

<script>
import { markRaw } from 'vue';
import { matchShortcut } from '@/views/utils/platform';
import { dmxAddress } from '@/views/utils/dmx';
import { numbered } from '@/views/utils/shots';
import Visualizer from '@/plugins/visualizer/visualizer';
import EventBus from '@/plugins/eventbus';
import Controls from '@/plugins/visualizer/controls';
import { HOVERED_COLOR } from '@/plugins/visualizer/outline';

export default {
  name: 'VisualizerFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  data() {
    return {
      /**
       * handle to visualizer instance
       */
      visualizerHandle: null,
      /**
       * handle to popup window
       */
      popupHandle: null,
      /**
       * Visibility state
       */
      hidden: false,
    };
  },
  computed: {
    /**
     * Each fixture's label texts: its name, and its universe's name and DMX address
     *
     * @type {Array<{id: Number, name: String, address: String}>}
     */
    labelTexts() {
      const universes = new Map(this.$show.universePool.universes.map((u) => [u.id, u.name]));
      return this.$show.fixturePool.fixtures.map((fixture) => ({
        id: fixture.id,
        name: fixture.name,
        address: `${universes.get(fixture.universe) ?? ''} · ${dmxAddress(fixture.chStart)}`,
      }));
    },
    /**
     * What the view highlights, as a comparable key (selection of the panel in view)
     *
     * @type {String}
     */
    highlightKey() {
      const highlight = this.$view?.highlight;
      return highlight ? `${highlight.ids.join(',')}|${highlight.gizmo}` : '';
    },
    /**
     * Whether the Timeline is in view
     *
     * @type {Boolean}
     */
    arranging() {
      return this.$view?.mode === 'timeline';
    },
    /**
     * The camera lane's path to draw, with the shots selected: while one is, in Timeline mode,
     * the timeline stopped; else null
     *
     * @type {?{shots: Array<Object>, selected: Array<Number>}}
     */
    cameraPath() {
      if (!this.arranging || !this.$view.shots.length || this.$show.timeline.playing) return null;
      // Read here, so any edit of a shot draws it again
      return {
        shots: numbered(this.$show.timeline.shots).map(({ shot, number, color }) => ({
          id: shot.id,
          start: shot.start,
          end: shot.end,
          view: shot.view,
          drift: shot.drift,
          reach: shot.reach,
          number,
          color,
        })),
        selected: this.$view.shots.map((s) => s.id),
      };
    },
    /**
     * Fixtures a hovered row stands for, as a comparable key
     *
     * @type {String}
     */
    hoverKey() {
      return `${(this.$view?.hoverIds || []).join(',')}|${this.$view?.hoverColor}`;
    },
  },
  watch: {
    highlightKey() {
      this.applySelection();
    },
    hoverKey() {
      this.applyHover();
    },
    cameraPath(path) {
      this.$show.visualizerHandle?.setCameraPath(path && path.shots, path ? path.selected : []);
    },
    labelTexts(texts) {
      this.$show.visualizerHandle?.setLabelTexts(texts);
    },
  },

  async mounted() {
    this.$show.visualizerHandle = markRaw(new Visualizer(this.$refs.visualizer));
    await this.$show.visualizerHandle.init();
    new ResizeObserver(
      this.$show.visualizerHandle.resize.bind(this.$show.visualizerHandle),
    ).observe(this.$refs.visualizer);
    this.followLane();
    EventBus.emit('visualizer_loaded', true);
    this.patchFrame = null;
    this.startedHome = false;
    EventBus.on('patch_changed', this.schedulePatchUpdate);
    EventBus.on('show_loaded', this.homeOnStart);
    EventBus.on('visualizer_frame', this.frameFixtures);
    EventBus.on('fixture_pose', this.handleFixturePose);
    EventBus.on('fixture_transformed', this.handleFixtureTransformed);
    this.$show.visualizerHandle.fixtureRenderer.setPatch(this.$show.patchSnapshot);
    this.warmed = this.$show.visualizerHandle.warmUp();
    this.applySelection();
    this.$show.visualizerHandle.setLabelTexts(this.labelTexts);
    // Gizmo keys (T, R, H, Escape, Ctrl+Z) through the app's one key path
    this.removeGizmoKeys = this.$keyboard?.addShortcut(
      (e) => Controls.handlesKey(e),
      (e) => Controls.handleKey(e),
    );
    // Frame (period) and Home: never while typing in a field or behind a popup ($keyboard)
    this.removeViewKeys = [
      this.$keyboard?.addShortcut((e) => matchShortcut(e, '.'), this.frameSelection),
      this.$keyboard?.addShortcut((e) => matchShortcut(e, 'Home'), this.goHome),
    ];
    if (this.$show.ready) this.homeOnStart();
  },
  beforeUnmount() {
    if (this.removeGizmoKeys) this.removeGizmoKeys();
    (this.removeViewKeys || []).forEach((remove) => remove && remove());
    EventBus.off('show_loaded', this.homeOnStart);
    EventBus.off('visualizer_frame', this.frameFixtures);
    EventBus.off('patch_changed', this.schedulePatchUpdate);
    EventBus.off('fixture_pose', this.handleFixturePose);
    EventBus.off('fixture_transformed', this.handleFixtureTransformed);
    cancelAnimationFrame(this.patchFrame);
  },
  methods: {
    /**
     * Shows the view's selection in the 3D view (highlight and gizmo)
     *
     * @public
     */
    applySelection() {
      const renderer = this.$show.visualizerHandle?.fixtureRenderer;
      const highlight = this.$view?.highlight;
      if (!renderer || !highlight) return;
      if (this.patchFrame) this.flushPatchUpdate();
      renderer.setSelection(highlight.ids, highlight.gizmo);
    },
    /**
     * Outlines the fixtures a hovered row stands for
     *
     * @public
     */
    applyHover() {
      const renderer = this.$show.visualizerHandle?.fixtureRenderer;
      if (!renderer) return;
      if (this.patchFrame) this.flushPatchUpdate();
      this.$show.visualizerHandle.outline.setHoverColor(this.$view?.hoverColor);
      const labels = this.$show.visualizerHandle.fixtureLabels;
      if (labels) labels.hoverColor = (this.$view?.hoverColor || HOVERED_COLOR).slice(0, 7);
      renderer.setHover(this.$view?.hoverIds || null);
    },
    /**
     * Rebuilds the rendered patch once per animation frame, however many patch changes happen
     * (loading a show patches every fixture)
     *
     * @public
     */
    schedulePatchUpdate() {
      if (this.patchFrame) return;
      this.patchFrame = requestAnimationFrame(this.flushPatchUpdate);
    },
    /**
     * Applies a pending patch rebuild now (before a pose or highlight that may target a fixture
     * patched in the same frame)
     *
     * @public
     */
    flushPatchUpdate() {
      if (this.patchFrame) {
        cancelAnimationFrame(this.patchFrame);
      }
      this.patchFrame = null;
      this.$show.visualizerHandle.fixtureRenderer.setPatch(this.$show.patchSnapshot);
      // Once fixtures are patched, compile what a selection draws (see Visualizer.warmUp)
      if (!this.warmed) this.warmed = this.$show.visualizerHandle.warmUp();
    },
    /**
     * Makes sure the renderer knows a fixture before an event targets it: flushes a pending
     * patch rebuild when the fixture isn't rendered yet. Ignores fixtures without an id yet
     * (still being built).
     *
     * @public
     * @param {Number} id Fixture id
     * @returns {Boolean} Whether the event should be forwarded
     */
    resolvePendingPatch(id) {
      if (!Number.isInteger(id)) return false;
      if (this.patchFrame && !this.$show.visualizerHandle.fixtureRenderer.instances.has(id)) {
        this.flushPatchUpdate();
      }
      return true;
    },
    /**
     * Forwards a fixture's position/rotation change to the renderer
     *
     * @public
     * @param {Object} pose fixture_pose event payload
     */
    handleFixturePose(pose) {
      if (this.resolvePendingPatch(pose.id)) {
        this.$show.visualizerHandle.fixtureRenderer.setPose(pose);
      }
    },
    /**
     * Applies a gizmo move or rotation to the fixture (the model stays the source of truth)
     *
     * @public
     * @param {Object} transform fixture_transformed event payload
     */
    handleFixtureTransformed({ id, position, rotation }) {
      if (!this.$show.fixturePool.checkIfExists(id)) return;
      const fixture = this.$show.fixturePool.getFromId(id);
      if (position) fixture.position = position;
      if (rotation) fixture.rotation = rotation;
    },
    /**
     * Opens visualizer in a popup window
     *
     * @public
     */
    popout() {
      this.hide();
      this.popupHandle = window.open('/visualizer', 'visualizerWindow', 'popup');
      this.popupHandle.$show = this.$show;
      this.popupHandle.onbeforeunload = this.show;
    },
    /**
     * Toggles visualizer's visibility state on/off
     *
     * @public
     */
    toggleVisibility() {
      if (this.hidden) {
        this.show();
      } else {
        this.hide();
      }
      // Dirty trick but it should do for now.
      EventBus.emit('visualizer_visibility', !this.hidden);
    },
    /**
     * Toggles visualizer's visibility state off
     *
     * @public
     */
    hide() {
      this.hidden = true;
      this.$show.visualizerHandle.stopRender();
    },
    /**
     * Toggles visualizer's visibility state on
     *
     * @public
     */
    show() {
      this.hidden = false;
      if (this.popupHandle) {
        this.popupHandle.close();
        this.popupHandle = null;
      }
      this.$show.visualizerHandle.startRender();
      this.$nextTick(() => {
        this.$show.visualizerHandle.resize();
      });
    },
    /**
     * Gives the 3D view what its camera follows: the timeline's playhead, in Timeline mode with
     * Follow on. Taking the camera by hand there turns Follow off
     *
     * @public
     */
    followLane() {
      const { $show, $view } = this;
      const { visualizerHandle } = $show;
      if (!$view || !visualizerHandle.lane) return;
      visualizerHandle.lane.source = {
        position: () => ($view.follow && $view.mode === 'timeline'
          ? $show.timeline.positionNow() : null),
        loads: () => $show.timeline.loads,
        at: (position, out) => $show.timeline.cameraAt(position, out),
      };
      visualizerHandle.onCameraTaken = this.takeCamera;
    },
    /**
     * The camera taken by hand: Follow goes off (in Timeline mode only)
     *
     * @public
     */
    takeCamera() {
      if (this.arranging && this.$view.follow) this.$view.setFollow(false);
    },
    /**
     * Moves the camera to Home: the whole rig from the audience side
     *
     * @public
     */
    goHome() {
      this.takeCamera();
      this.$show.visualizerHandle?.moves?.home();
    },
    /**
     * Frames the selected fixtures (nothing selected: the whole rig)
     *
     * @public
     */
    frameSelection() {
      this.frameFixtures(this.$view?.highlight?.ids || []);
    },
    /**
     * Frames fixtures (a double-clicked fixture row asks for it)
     *
     * @public
     * @param {Array<Number>} ids Fixture ids
     */
    frameFixtures(ids) {
      if (this.patchFrame) this.flushPatchUpdate();
      this.takeCamera();
      this.$show.visualizerHandle?.moves?.frame(ids);
    },
    /**
     * Opens the view at Home once, when the show Studio starts with is in place (later shows
     * opened leave the camera where it is)
     *
     * @public
     */
    homeOnStart() {
      if (this.startedHome || !this.$show.visualizerHandle?.moves) return;
      this.startedHome = true;
      if (this.patchFrame) this.flushPatchUpdate();
      this.$show.visualizerHandle.moves.home(0);
    },
  },
};
</script>

<style scoped>
/* The canvas fills the stage whatever size the renderer writes on it (it sets pixel sizes
   inline): the stage alone follows the layout, and the canvas follows the stage */
#visualizer {
  position: absolute;
  inset: 0;
  display: block;
  width: 100% !important;
  height: 100% !important;
  cursor: grab;
}
.stage {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
}
.visualizer {
  display: flex;
  height: 100% !important;
  width: 100% !important;
  outline: none;
  border-left: var(--primary-dark);
}
.visualizer.hidden {
  width: unset !important;
}
.visualizer.hidden h3 {
  writing-mode: vertical-lr;
  text-orientation: mixed;
  transform: scale(-1);
}
.header {
  display: flex;
  flex-direction: row;
  min-height: var(--header-height);
  width: 100%;
  padding: 0 var(--space-4);
  align-items: center;
  border-bottom: var(--border-width) solid var(--primary-dark);
  background: var(--primary-light);
}
.visualizer.hidden .header {
  height: 100%;
  width: 40px;
  text-align: left;
  flex-direction: column-reverse;
  padding: var(--space-5) 0px;
}
</style>
