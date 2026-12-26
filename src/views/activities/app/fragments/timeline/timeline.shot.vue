<template>
  <uk-flex class="timeline_shot">
    <uk-widget :header="{ title: 'Shot' }">
      <div class="timeline_shot_fields">
        <uk-txt-input
          class="wide"
          :model-value="shot.name"
          label="Name"
          @update:model-value="(name) => edit('Rename Shot', { name })"
        />
        <uk-select-input
          class="wide"
          :model-value="drift"
          label="Drift"
          :options="DRIFT_OPTIONS"
          @update:model-value="setDrift"
        />
        <uk-num-input
          :model-value="still ? null : shot.reach"
          :label="turning ? 'Amount °' : 'Amount %'"
          placeholder="--"
          :max="most"
          :precision="0"
          :disabled="still"
          @update:model-value="(amount) => edit('Shot Drift', { amount })"
        />
        <uk-num-input
          :model-value="shot.view.fov"
          label="Lens °"
          title="Field of view: wider shows more, narrower zooms in"
          :min="FOV_RANGE[0]"
          :max="FOV_RANGE[1]"
          :precision="0"
          @update:model-value="(fov) => setView('Shot Lens', { fov })"
        />
      </div>
    </uk-widget>
    <!-- Where the camera stands and what it looks at, on the stage's axes, as fixtures are -->
    <uk-widget
      :header="{ title: 'View' }"
      :actions="viewActions"
    >
      <div class="timeline_shot_view">
        <template
          v-for="point in POINTS"
          :key="point.key"
        >
          <h4 class="timeline_shot_point">
            {{ point.name }}
          </h4>
          <uk-num-input
            v-for="(field, i) in POSITION_FIELDS"
            :key="field.axis"
            :model-value="shot.view[point.key][i]"
            :color="field.color"
            :label="field.label"
            :title="field.title"
            :min="-1000"
            :max="1000"
            :precision="2"
            @update:model-value="(value) => setAxis(point, i, value)"
          />
        </template>
      </div>
    </uk-widget>
    <!-- How the camera moves into it: a scene's fade -->
    <modifier-widget-curve
      name="Move in"
      :fade="shot.ease"
    />
  </uk-flex>
</template>

<script>
import History from '@/models/DMX/history';
import {
  FOV_RANGE, SHOT_DRIFTS, driftMost, orbits,
} from '@/models/DMX/camera.shot.model';
import { POSITION_FIELDS } from '@/views/utils/placement';
import { DRIFTS, DRIFT_OPTIONS } from '@/views/utils/shots';
import ModifierWidgetCurve from '../modifiers/_widgets/modifier.widget.curve.vue';

/** A view's two points */
const POINTS = [
  { key: 'position', name: 'Camera' },
  { key: 'target', name: 'Looks at' },
];

/** How close the 3D view is to a shot's to be looking through it (metres, degrees) */
const SAME_VIEW = 0.05;

/**
 * Whether two views are the same
 *
 * @param {Object} a `{ position, target, fov }`
 * @param {Object} b
 * @returns {Boolean}
 */
const sameView = (a, b) => [a.fov, ...a.position, ...a.target]
  .every((v, i) => Math.abs(v - [b.fov, ...b.position, ...b.target][i]) <= SAME_VIEW);

/**
 * @component The Timeline's shot panel (the clip panel for a camera shot): its name, drift and
 * lens; its view, typed on the stage's axes, taken from the 3D view or shown in it; the ease of
 * the move into it, in the scenes' curve widget. Each edit is one undo step. While the 3D view
 * looks through the shot, it follows the edits
 */
export default {
  name: 'TimelineShot',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ModifierWidgetCurve,
  },
  props: {
    /**
     * The shot edited
     */
    shot: {
      type: Object,
      required: true,
    },
  },
  computed: {
    /**
     * The view's header actions: take the view on screen, show the shot
     *
     * @type {Array<Object>}
     */
    viewActions() {
      return [
        {
          text: 'Set from view',
          title: 'The shot takes the view on screen',
          callback: () => this.setFromView(),
        },
        { icon: 'eye', title: 'Show this shot in the 3D view', callback: () => this.goTo() },
      ];
    },
    /**
     * Its drift's place in the select
     *
     * @type {Number}
     */
    drift() {
      return DRIFTS.findIndex((d) => d.key === this.shot.drift);
    },
    /**
     * Whether it stays still, whether its drift turns around the stage, the most it can do
     *
     * @type {Boolean}
     */
    still() {
      return this.shot.drift === SHOT_DRIFTS.STILL;
    },
    turning() {
      return orbits(this.shot.drift);
    },
    most() {
      return driftMost(this.shot.drift);
    },
  },
  created() {
    this.DRIFT_OPTIONS = DRIFT_OPTIONS;
    this.FOV_RANGE = FOV_RANGE;
    this.POSITION_FIELDS = POSITION_FIELDS;
    this.POINTS = POINTS;
  },
  methods: {
    /**
     * One edit of the shot, as one undo step
     *
     * @public
     * @param {String} label the step's
     * @param {Object} to the fields set
     */
    edit(label, to) {
      History.step(label, () => Object.assign(this.shot, to));
    },
    /**
     * Its drift picked
     *
     * @public
     * @param {Number} index in `DRIFTS`
     */
    setDrift(index) {
      this.edit('Shot Drift', { drift: DRIFTS[index].key });
    },
    /**
     * Part of its view typed; the 3D view follows when it looks through the shot
     *
     * @public
     * @param {String} label the undo step's
     * @param {Object} to position, target or fov
     */
    setView(label, to) {
      const visualizer = this.$show.visualizerHandle;
      const through = visualizer && sameView(visualizer.currentView(), this.shot.view);
      this.edit(label, { view: { ...this.shot.view, ...to } });
      if (through) visualizer.goToView(this.shot.view, 0);
    },
    /**
     * One axis of where the camera stands, or of what it looks at
     *
     * @public
     * @param {Object} point one of `POINTS`
     * @param {Number} axis 0 to 2
     * @param {Number} value metres
     */
    setAxis(point, axis, value) {
      const place = [...this.shot.view[point.key]];
      place[axis] = value;
      this.setView('Shot View', { [point.key]: place });
    },
    /**
     * The shot takes the view on screen; the 3D view follows the lane again from there
     *
     * @public
     */
    setFromView() {
      const visualizer = this.$show.visualizerHandle;
      if (!visualizer) return;
      this.edit('Set Shot View', { view: visualizer.currentView() });
      this.$view.setFollow(true);
    },
    /**
     * Shows the shot in the 3D view, leaving the playhead (Follow goes off)
     *
     * @public
     */
    goTo() {
      this.$view.setFollow(false);
      this.$show.visualizerHandle?.goToView(this.shot.view);
    },
  },
};
</script>

<style scoped>
.timeline_shot {
  height: 100%;
}
/* Fields fill their rows, as the Position Tool's */
.timeline_shot_fields,
.timeline_shot_view {
  display: grid;
  align-content: start;
  gap: var(--space-4);
  width: var(--widget-width-sm);
  height: 100%;
  padding: var(--space-5);
  box-sizing: border-box;
}
.timeline_shot_fields {
  grid-template-columns: 1fr 1fr;
  gap: var(--space-5) var(--space-4);
}
.timeline_shot_view {
  grid-template-columns: repeat(3, 1fr);
}
.timeline_shot_fields .uikit_num_input,
.timeline_shot_view .uikit_num_input {
  width: 100%;
}
.wide,
.timeline_shot_point {
  grid-column: 1 / -1;
}
</style>
