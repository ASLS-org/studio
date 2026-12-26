<template>
  <uk-popup
    v-model="state"
    :on-cancel="cancel"
    :header="headerData"
    @submit="close"
    @input="update()"
  >
    <div class="audio_settings">
      <!-- What the page holds, and where it is kept -->
      <div class="audio_settings_heading">
        <uk-icon
          class="audio_settings_heading_icon"
          name="waveform"
        />
        <div>
          <div class="audio_settings_heading_title">
            Output delay
          </div>
          <div class="audio_settings_heading_text">
            How much later the speakers sound than the browser says. Raise it while the Timeline
            plays a song until the playhead and the lights match what you hear. Kept on this
            device, not in the show.
          </div>
        </div>
      </div>
      <!-- One row per setting: its name, then its control -->
      <div class="audio_settings_row">
        <div
          class="audio_settings_row_label"
          title="Added to the delay the browser reports (Bluetooth headphones and some audio
            interfaces add more than it knows)"
        >
          Output delay (ms)
        </div>
        <uk-num-input
          class="audio_settings_num"
          :model-value="delay"
          :min="OUTPUT_DELAY_RANGE[0]"
          :max="OUTPUT_DELAY_RANGE[1]"
          :precision="0"
          @update:model-value="setDelay"
        />
      </div>
      <div class="audio_settings_row">
        <div
          class="audio_settings_row_label"
          title="The delay the browser reports for this output, known once music has played"
        >
          Reported by the browser (ms)
        </div>
        <uk-num-input
          class="audio_settings_num"
          :model-value="reported"
          placeholder="--"
          :precision="0"
          readonly
        />
      </div>
    </div>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import AudioEngine, { OUTPUT_DELAY_RANGE } from '@/models/audio/audio.engine';

/**
 * @component Preferences → Audio: the output delay added to what the browser reports, so the
 * Timeline's playhead and lights follow the music as heard (kept on this device). Changes apply
 * at once, also while playing; Cancel puts the value back
 */
export default {
  name: 'AudioPopup',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  data() {
    return {
      OUTPUT_DELAY_RANGE,
      /**
       * Popup header data
       */
      headerData: { title: 'Audio settings' },
      /**
       * The output delay shown (ms), and the one the popup opened with
       */
      delay: AudioEngine.outputDelay,
      initial: AudioEngine.outputDelay,
      /**
       * The delay the browser reports (ms), null before any music played
       */
      reported: null,
    };
  },
  watch: {
    state(state) {
      if (!state) return;
      this.delay = AudioEngine.outputDelay;
      this.initial = this.delay;
      this.reported = AudioEngine.context ? AudioEngine.reportedDelay : null;
    },
  },
  methods: {
    /**
     * Sets the output delay (applies at once)
     *
     * @public
     * @param {Number} ms
     */
    setDelay(ms) {
      AudioEngine.outputDelay = ms;
      this.delay = AudioEngine.outputDelay;
    },
    /**
     * Puts back the delay the popup opened with, then closes it
     *
     * @public
     */
    cancel() {
      this.setDelay(this.initial);
      this.close();
    },
  },
};
</script>

<style scoped>
/* As the visualizer settings' page, without its sections list */
.audio_settings {
  width: 360px;
  padding: 0 var(--space-5);
}
.audio_settings_heading {
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
  padding: var(--space-5) 0 var(--space-4);
  margin-bottom: var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.audio_settings_heading_icon {
  flex-shrink: 0;
  width: var(--icon-lg) !important;
  height: var(--icon-lg) !important;
  fill: var(--secondary-lighter);
}
.audio_settings_heading_title {
  font-family: Roboto-Medium;
  font-size: var(--font-md);
  color: var(--secondary-lighter);
}
.audio_settings_heading_text {
  margin-top: var(--space-2);
  font-family: Roboto-Regular;
  font-size: var(--font-sm);
  color: var(--secondary-light);
  white-space: normal;
}
.audio_settings_row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: var(--control-height);
  margin-bottom: var(--space-4);
}
.audio_settings_row_label {
  font-family: Roboto-Medium;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
.audio_settings_num {
  width: 64px;
}
</style>
