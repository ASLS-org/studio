<template>
  <uk-popup
    v-model="state"
    :on-cancel="resetInitialValues"
    :header="headerData"
    @submit="close"
    @input="update()"
  >
    <uk-flex
      v-if="visualizer"
      :gap="12"
      class="visualizer_settings"
    >
      <div class="visualizer_settings_sections">
        <uk-list
          :items="sectionItems"
          :selection="[section]"
          no-highlight
          @selection="pickSection"
        />
      </div>
      <div class="visualizer_settings_side">
        <!-- What the section holds, and where it is kept -->
        <div class="visualizer_settings_heading">
          <uk-icon
            class="visualizer_settings_heading_icon"
            :name="current.icon"
          />
          <div>
            <div class="visualizer_settings_heading_title">
              {{ current.name }}
            </div>
            <div class="visualizer_settings_heading_text">
              {{ current.description }}
            </div>
          </div>
        </div>
        <!-- One row per setting: its name, then its control -->
        <div
          v-for="row in current.rows"
          :key="row.key"
          class="visualizer_settings_row"
          :class="`visualizer_settings_${row.key}`"
        >
          <div
            class="visualizer_settings_row_label"
            :title="row.title"
          >
            {{ row.label }}
          </div>
          <uk-select-input
            v-if="row.options"
            class="visualizer_settings_select"
            :model-value="values[row.key]"
            :options="row.options"
            @update:model-value="(value) => set(row.key, value)"
          />
          <uk-checkbox
            v-else-if="row.toggle"
            :model-value="values[row.key]"
            @update:model-value="(value) => set(row.key, value)"
          />
          <uk-color-input
            v-else-if="row.color"
            class="visualizer_settings_color"
            :model-value="values[row.key]"
            @update:model-value="(value) => set(row.key, value)"
          />
          <uk-flex
            v-else-if="row.buttons"
            :gap="4"
          >
            <uk-button
              v-for="button in row.buttons"
              :key="button.label"
              :label="button.label"
              :title="button.title"
              :disabled="button.disabled && button.disabled()"
              @click="button.run"
            />
          </uk-flex>
          <uk-num-input
            v-else
            class="visualizer_settings_num"
            :model-value="values[row.key]"
            :min="row.min"
            :max="row.max"
            :precision="0"
            @update:model-value="(value) => set(row.key, value)"
          />
        </div>
      </div>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';

/**
 * Settings saved in the show (the visualizer's showData)
 *
 * @constant {Array<String>} SHOW_KEYS
 */
const SHOW_KEYS = [
  'hazeDensity', 'globalBrightness', 'exposure', 'grid', 'floor', 'floorShade', 'background', 'fov',
  'home',
];

/**
 * Settings kept on this device
 *
 * @constant {Array<String>} DEVICE_KEYS
 */
const DEVICE_KEYS = [
  'quality', 'resolutionScale', 'renderScale', 'beamGuides', 'moveSnap', 'rotateSnap',
  'showStats', 'showViewGizmo', 'labels', 'labelText',
];

export default {
  name: 'VisualizerPopup',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  data() {
    return {
      /**
       * Popup header data
       */
      headerData: { title: 'Visualizer settings' },
      /**
       * Section shown (kept for the session)
       */
      section: 'quality',
      /**
       * Bumped on each change: the visualizer isn't reactive, so values are read again
       */
      version: 0,
    };
  },
  computed: {
    /**
     * The visualizer the settings apply to
     *
     * @type {?Object}
     */
    visualizer() {
      return this.$show.visualizerHandle;
    },
    /**
     * Every setting's current value
     *
     * @type {Object}
     */
    values() {
      // eslint-disable-next-line no-unused-expressions
      this.version;
      const values = {};
      [...SHOW_KEYS, ...DEVICE_KEYS].forEach((key) => { values[key] = this.visualizer?.[key]; });
      return values;
    },
    /**
     * The sections: name, icon, what they hold and where it is kept, and their rows
     *
     * @type {Array<Object>}
     */
    sections() {
      return [
        {
          id: 'quality',
          name: 'Quality',
          icon: 'gear',
          description: 'How finely this computer draws the stage. Kept on this device, not in the show.',
          rows: [
            {
              key: 'quality', label: 'Quality', options: ['Auto', 'Guides', 'Low', 'Medium', 'High'], title: 'Auto adapts to this device\'s frame rate',
            },
            {
              key: 'resolutionScale', label: 'Lighting resolution', options: ['100%', '75%', '50%', '35%'], title: 'Resolution of the light on the stage (when quality isn\'t Auto)',
            },
            {
              key: 'renderScale', label: 'Render resolution', options: ['50%', '80%', '100%'], title: 'Resolution of the whole view: higher is sharper and slower',
            },
            {
              key: 'beamGuides', label: 'Beam guides', options: ['Auto', 'On', 'Off'], title: 'Lines showing each beam\'s path and footprint (Auto: at Guides quality)',
            },
          ],
        },
        {
          id: 'light',
          name: 'Haze & light',
          icon: 'fog',
          description: 'The haze the beams shine through and how bright the stage looks. Saved in the show.',
          rows: [
            {
              key: 'hazeDensity', label: 'Haze density', min: 0, max: 100, title: 'How bright beams look in the air: 0 hides them',
            },
            {
              key: 'globalBrightness', label: 'Brightness %', min: 25, max: 100, title: 'Brightness of the fixtures\' bodies and the unlit stage',
            },
            {
              key: 'exposure', label: 'Exposure %', min: 25, max: 400, title: 'Brightness of the beams and their light: 100 is physically accurate',
            },
          ],
        },
        {
          id: 'stage',
          name: 'Stage',
          icon: 'grid',
          description: 'How the stage looks around the rig. Saved in the show.',
          rows: [
            { key: 'grid', label: 'Grid', toggle: true },
            {
              key: 'floor', label: 'Floor', toggle: true, title: 'Hiding the floor hides the beams\' light on it too',
            },
            {
              key: 'floorShade', label: 'Floor shade %', min: 0, max: 100,
            },
            { key: 'background', label: 'Background', color: true },
          ],
        },
        {
          id: 'camera',
          name: 'Camera',
          icon: 'focus',
          description: 'The camera\'s lens and where Home goes. Saved in the show.',
          rows: [
            {
              key: 'fov', label: 'Field of view °', min: 20, max: 90, title: 'Vertical angle the camera sees: wider shows more, narrower zooms in',
            },
            {
              key: 'homeButtons',
              label: 'Home',
              title: this.values.home
                ? 'Home goes to this show\'s own view'
                : 'Home shows the whole rig from the audience',
              buttons: [
                {
                  label: 'set from view',
                  title: 'Home (and the Home key) will come back to the view on screen',
                  run: () => this.setHome(),
                },
                {
                  label: 'reset',
                  title: 'Home goes back to the whole rig seen from the audience',
                  run: () => this.set('home', null),
                  disabled: () => !this.values.home,
                },
              ],
            },
          ],
        },
        {
          id: 'gizmo',
          name: 'Gizmo',
          icon: 'move',
          description: 'Steps of the move (T) and rotate (R) controls on selected fixtures. Kept on this device.',
          rows: [
            {
              key: 'moveSnap', label: 'Move step', options: ['Free', '0.1 m', '0.25 m', '0.5 m', '1 m'],
            },
            {
              key: 'rotateSnap', label: 'Rotate step', options: ['Free', '5°', '15°', '45°', '90°'],
            },
          ],
        },
        {
          id: 'overlays',
          name: 'Overlays',
          icon: 'visualizer',
          description: 'What shows over the 3D view. Kept on this device.',
          rows: [
            {
              key: 'showStats', label: 'Stats', toggle: true, title: 'Frames per second, frame time and draw calls, top left',
            },
            {
              key: 'showViewGizmo', label: 'View gizmo', toggle: true, title: 'The axes at the top right: click an end to look from that side',
            },
            {
              key: 'labels', label: 'Labels', options: ['Off', 'Selected', 'All'], title: 'Which fixtures show a label: the selected and hovered ones, or all',
            },
            {
              key: 'labelText', label: 'Label text', options: ['Name', 'Address', 'Both'], title: 'What a label says: the fixture\'s name, its universe and address, or both',
            },
          ],
        },
      ];
    },
    /**
     * Sections as list rows
     *
     * @type {Array<Object>}
     */
    sectionItems() {
      return this.sections.map(({ id, name, icon }) => ({ id, name, icon }));
    },
    /**
     * The section shown
     *
     * @type {Object}
     */
    current() {
      return this.sections.find((s) => s.id === this.section) || this.sections[0];
    },
  },
  watch: {
    state(state) {
      // What Cancel puts back: the values the popup opened with
      if (state && this.visualizer) {
        this.initialValues = {};
        [...SHOW_KEYS, ...DEVICE_KEYS].forEach((key) => {
          this.initialValues[key] = this.visualizer[key];
        });
        this.version += 1;
      }
    },
  },
  methods: {
    /**
     * Shows a section
     *
     * @public
     * @param {Array<Object>} items selected section rows
     */
    pickSection(items) {
      const [item] = items || [];
      if (item) this.section = item.id;
    },
    /**
     * Changes a setting of the visualizer
     *
     * @public
     * @param {String} key setting
     * @param {*} value new value
     */
    set(key, value) {
      this.visualizer[key] = value;
      if (SHOW_KEYS.includes(key)) this.$show.refreshSaveState();
      this.version += 1;
    },
    /**
     * Makes the view on screen the show's Home
     *
     * @public
     */
    setHome() {
      this.visualizer.setHomeFromView();
      this.$show.refreshSaveState();
      this.version += 1;
    },
    /**
     * Puts back every value the popup opened with, then closes it
     *
     * @public
     */
    resetInitialValues() {
      if (this.initialValues) {
        Object.entries(this.initialValues).forEach(([key, value]) => {
          if (this.visualizer[key] !== value) this.visualizer[key] = value;
        });
        this.$show.refreshSaveState();
      }
      this.close();
    },
  },
};
</script>

<style scoped>
/* As tall as the longest page */
.visualizer_settings {
  height: calc(8 * var(--row-height));
}
/* The footer's border closes the list: no second line under the last section */
.visualizer_settings_sections :deep(.uikit_list_item:last-child) {
  border-bottom-color: transparent;
}
.visualizer_settings_sections {
  width: 160px;
  border-right: var(--border-width) solid var(--primary-dark);
}
.visualizer_settings_side {
  flex: 1;
  width: 360px;
  overflow-y: auto;
  padding-right: var(--space-5);
}
.visualizer_settings_heading {
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
  padding: var(--space-5) 0 var(--space-4);
  margin-bottom: var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.visualizer_settings_heading_icon {
  flex-shrink: 0;
  width: var(--icon-lg) !important;
  height: var(--icon-lg) !important;
  fill: var(--secondary-lighter);
}
.visualizer_settings_heading_title {
  font-family: Roboto-Medium;
  font-size: var(--font-md);
  color: var(--secondary-lighter);
}
.visualizer_settings_heading_text {
  margin-top: var(--space-2);
  font-family: Roboto-Regular;
  font-size: var(--font-sm);
  color: var(--secondary-light);
  white-space: normal;
}
.visualizer_settings_row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: var(--control-height);
  margin-bottom: var(--space-4);
}
.visualizer_settings_row_label {
  font-family: Roboto-Medium;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
.visualizer_settings_num {
  width: 64px;
}
.visualizer_settings_select {
  width: 120px;
}
.visualizer_settings_color {
  width: 120px;
}
</style>
