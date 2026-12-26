<template>
  <uk-popup
    v-model="state"
    :header="{ title }"
    validate-txt="ok"
    @submit="submit"
    @input="update()"
  >
    <!-- Where it is and its tempo, as the add popup's fields -->
    <uk-flex
      :gap="8"
      class="timeline_tempo_popup"
    >
      <uk-num-input
        v-model="bar"
        label="Bar"
        :min="1"
      />
      <uk-num-input
        v-model="beat"
        label="Beat"
        :min="1"
        :max="4"
      />
      <uk-num-input
        v-model="bpm"
        label="BPM"
        :min="range[0]"
        :max="range[1]"
        :precision="3"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import { TEMPO_RANGE } from '@/models/DMX/timeline.model';
import PopupMixin from '@/views/mixins/popup.mixin';

/** Beats in a bar */
const BEATS = 4;

/**
 * @component Adds a tempo point to the Timeline's tempo lane (its **+**), or edits one (a
 * double-click on it): the bar and beat it is at and its BPM
 */
export default {
  name: 'TimelinePopupTempo',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The popup's title
     */
    title: {
      type: String,
      default: 'Add Tempo Point',
    },
    /**
     * Where it is at first, in bars from 0
     */
    at: {
      type: Number,
      default: 0,
    },
    /**
     * Its tempo at first
     */
    tempo: {
      type: Number,
      default: 120,
    },
  },
  emits: ['submit'],
  data() {
    return {
      /**
       * Where it is: its bar and beat, from 1
       */
      bar: 1,
      beat: 1,
      /**
       * Its tempo
       */
      bpm: 120,
      /**
       * The tempo a point can set
       */
      range: TEMPO_RANGE,
    };
  },
  watch: {
    /**
     * Opened: the fields from `at` and `tempo`
     */
    modelValue(open) {
      if (!open) return;
      const beats = Math.floor(this.at * BEATS + 1e-6);
      this.bar = Math.floor(beats / BEATS) + 1;
      this.beat = (beats % BEATS) + 1;
      this.bpm = this.tempo;
    },
  },
  methods: {
    /**
     * Gives where and what tempo, and closes
     *
     * @public
     */
    submit() {
      const bar = Math.max(1, Math.round(Number(this.bar) || 1));
      const beat = Math.min(BEATS, Math.max(1, Math.round(Number(this.beat) || 1)));
      this.$emit('submit', { at: bar - 1 + (beat - 1) / BEATS, bpm: Number(this.bpm) });
      this.close();
    },
  },
};
</script>

<style scoped>
.timeline_tempo_popup {
  width: var(--widget-width-md);
  padding: var(--space-6);
}
</style>
