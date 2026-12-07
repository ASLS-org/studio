<template>
  <uk-popup
    v-model="state"
    :header="headerData"
    :valid="!!entry && families.length > 0"
    validate-txt="record"
    @submit="record()"
    @input="update()"
  >
    <uk-flex
      v-if="entry"
      class="record_popup"
      col
      :gap="12"
    >
      <!-- The groups holding hand-set fixtures, with how many will be recorded -->
      <uk-select-input
        class="record_popup_group"
        label="Group"
        :model-value="groupIndex"
        :options="groupOptions"
        @input="pickGroup"
      />
      <uk-flex
        col
        :gap="4"
      >
        <div class="label">
          Families
        </div>
        <uk-flex :gap="16">
          <uk-checkbox
            v-for="option in familyOptions"
            :key="option.key"
            :label="option.label"
            :model-value="families.includes(option.key)"
            @update:model-value="toggleFamily(option.key, $event)"
          />
        </uk-flex>
      </uk-flex>
      <!-- A new cue per family, or one existing scene of the one family ticked -->
      <uk-select-input
        class="record_popup_into"
        label="Into"
        :model-value="intoIndex"
        :options="intoOptions"
        :disabled="families.length !== 1"
        @input="intoIndex = Number($event)"
      />
      <uk-choice
        v-if="into"
        label="Existing cue"
        :model-value="mode"
        :options="modeOptions"
        @update:model-value="mode = $event"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import Record, { RECORD_MODES } from '@/models/DMX/record';
import { CUE_TYPES } from '@/models/DMX/cue.model';
import { FAMILY_LOOKS } from '@/views/utils/cue.families';

/**
 * Merge or Replace, for an existing scene
 *
 * @constant {Array<Object>} MODE_OPTIONS
 */
const MODE_OPTIONS = [
  {
    key: RECORD_MODES.MERGE,
    label: 'Merge',
    icon: 'add',
    title: "Adds these values and keeps the cue's others",
  },
  {
    key: RECORD_MODES.REPLACE,
    label: 'Replace',
    icon: 'redo',
    title: "Keeps only these values for this family; the cue's others in it are turned off",
  },
];

/**
 * @component PopupRecord Records the programmer's hand-set values into a group's
 * scenes: the group (among those holding hand-set fixtures), the families to record (one scene
 * each), and, for one family, a new cue or an existing scene with Merge or Replace. Recorded
 * values leave the programmer and the scenes play at full, so the stage doesn't change. App-wide
 * (Preferences → Record, Ctrl+Shift+R, the Channels widget's Record)
 */
export default {
  name: 'PopupRecord',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  data() {
    return {
      /**
       * What can be recorded, read when the popup opens (Record.recordable)
       */
      entries: [],
      /**
       * The group's index in `entries`
       */
      groupIndex: 0,
      /**
       * Family keys ticked
       */
      families: [],
      /**
       * 0: new cues; else the scene at `intoIndex - 1` of the family's scenes
       */
      intoIndex: 0,
      /**
       * Merge or Replace, for an existing scene
       */
      mode: RECORD_MODES.MERGE,
      modeOptions: MODE_OPTIONS,
    };
  },
  computed: {
    headerData() {
      return { title: 'Record' };
    },
    /**
     * The group recorded into, with its hand-set fixtures and their families
     *
     * @type {?Object}
     */
    entry() {
      return this.entries[this.groupIndex] || null;
    },
    groupOptions() {
      return this.entries.map(({ group, fixtures }) => {
        const count = fixtures.length;
        return `${group.name} · ${count} fixture${count > 1 ? 's' : ''}`;
      });
    },
    familyOptions() {
      return (this.entry ? this.entry.families : []).map((key) => ({
        key,
        label: FAMILY_LOOKS[key].label,
      }));
    },
    /**
     * The scenes of the one family ticked (an existing scene takes one family only)
     *
     * @type {Array<Object>}
     */
    scenes() {
      if (!this.entry || this.families.length !== 1) return [];
      const [key] = this.families;
      return this.entry.group.cuePool.cues
        .filter((cue) => cue.family === key && cue.type === CUE_TYPES.SCENE);
    },
    intoOptions() {
      const fresh = this.families.length > 1 ? 'New cues' : 'New cue';
      return [fresh, ...this.scenes.map((scene) => scene.name)];
    },
    /**
     * The existing scene chosen, or null for new cues
     *
     * @type {?Object}
     */
    into() {
      return this.intoIndex > 0 ? this.scenes[this.intoIndex - 1] || null : null;
    },
  },
  watch: {
    modelValue(open) {
      // Each opening reads the programmer afresh
      if (open) this.reset();
    },
  },
  methods: {
    /**
     * Reads what can be recorded; the last opened group first when it holds hand-set fixtures
     *
     * @public
     */
    reset() {
      this.entries = Record.recordable(this.$show.groupPool.groups);
      const last = this.entries.findIndex(({ group }) => group.id === this.$view.groupId);
      this.pickGroup(Math.max(last, 0));
    },
    /**
     * Picks a group: its families all ticked, into new cues
     *
     * @public
     * @param {Number} index
     */
    pickGroup(index) {
      this.groupIndex = Number(index);
      this.families = this.entry ? this.entry.families.slice() : [];
      this.intoIndex = 0;
      this.mode = RECORD_MODES.MERGE;
    },
    /**
     * Ticks or unticks a family (back to new cues, since an existing scene takes one family)
     *
     * @public
     * @param {String} key
     * @param {Boolean} on
     */
    toggleFamily(key, on) {
      const ticked = this.families.filter((k) => k !== key);
      if (on) ticked.push(key);
      this.families = this.entry.families.filter((k) => ticked.includes(k));
      this.intoIndex = 0;
    },
    /**
     * A new scene's name, as Add Cue names one ("Colour 3")
     *
     * @public
     * @param {String} key family key
     * @returns {String}
     */
    nameOf(key) {
      const count = this.entry.group.cuePool.cues.filter((cue) => cue.family === key).length;
      return `${FAMILY_LOOKS[key].label} ${count + 1}`;
    },
    /**
     * Records, then closes
     *
     * @public
     */
    record() {
      Record.record({
        group: this.entry.group,
        families: this.families,
        into: this.into,
        mode: this.mode,
        name: this.nameOf,
        palettes: this.$show.palettePool,
      });
      this.$liveTicker.bump();
      this.$show.refreshSaveState();
      this.close();
    },
  },
};
</script>

<style scoped>
.record_popup {
  height: 100%;
  width: 100%;
  padding: var(--space-5);
  min-width: var(--widget-width-md);
}
</style>
