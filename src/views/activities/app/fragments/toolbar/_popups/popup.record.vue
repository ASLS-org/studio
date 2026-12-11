<template>
  <uk-popup
    v-model="state"
    :header="headerData"
    :valid="!!group && fixtures.length > 0 && families.length > 0"
    validate-txt="record"
    @submit="record()"
    @input="update()"
  >
    <uk-flex
      v-if="group"
      class="record_popup"
      col
      :gap="12"
    >
      <!-- Every group of the show, with how many fixtures it holds -->
      <uk-select-input
        class="record_popup_group"
        label="Group"
        :model-value="groupIndex"
        :options="groupOptions"
        @input="pickGroup"
      />
      <!-- The group's fixtures selected in the universe view, or all of them -->
      <uk-choice
        class="record_popup_fixtures"
        label="Fixtures"
        :model-value="scope"
        :options="scopeOptions"
        @update:model-value="pickScope"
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
import { PANELS } from '@/views/view.state';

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
 * Which fixtures of the group are recorded
 *
 * @constant {Object} SCOPES
 */
const SCOPES = Object.freeze({
  /** Those selected in the universe view */
  SELECTED: 'selected',
  /** All of the group's */
  GROUP: 'group',
});

/**
 * @component PopupRecord Records what fixtures send now (hand-set values, else what the cues
 * give them, before the masters) into a group's scenes: the group, its fixtures (those selected
 * in the universe view, or all), the families to record (one scene each), and, for one family, a
 * new cue or an existing scene with Merge or Replace. Nothing on stage changes. App-wide (the
 * toolbar's RECORD, Ctrl+Shift+R)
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
       * The group's index in the show's groups
       */
      groupIndex: 0,
      /**
       * Which of the group's fixtures are recorded (SCOPES)
       */
      scope: SCOPES.GROUP,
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
     * The group recorded into
     *
     * @type {?Group}
     */
    group() {
      return this.$show.groupPool.groups[this.groupIndex] || null;
    },
    groupOptions() {
      return this.$show.groupPool.groups.map((group) => {
        const count = group.fixturePool.fixtures.length;
        return `${group.name} · ${count} fixture${count === 1 ? '' : 's'}`;
      });
    },
    /**
     * The group's fixtures selected in the universe view
     *
     * @type {Array<Fixture>}
     */
    selected() {
      if (!this.group) return [];
      const ids = new Set(this.$view.universeFixtures.map((fixture) => fixture.id));
      return this.group.fixturePool.fixtures.filter((fixture) => ids.has(fixture.id));
    },
    scopeOptions() {
      const all = this.group ? this.group.fixturePool.fixtures.length : 0;
      return [
        {
          key: SCOPES.SELECTED,
          label: `Selected (${this.selected.length})`,
          disabled: !this.selected.length,
          title: this.selected.length
            ? 'The fixtures of this group selected in the universe view'
            : 'No fixture of this group is selected in the universe view',
        },
        { key: SCOPES.GROUP, label: `Whole group (${all})` },
      ];
    },
    /**
     * The fixtures recorded
     *
     * @type {Array<Fixture>}
     */
    fixtures() {
      if (!this.group) return [];
      return this.scope === SCOPES.SELECTED ? this.selected : this.group.fixturePool.fixtures;
    },
    /**
     * The families those fixtures have, and those holding hand-set values
     *
     * @type {{families: Array<String>, handSet: Array<String>}}
     */
    available() {
      return Record.families(this.fixtures);
    },
    familyOptions() {
      return this.available.families.map((key) => ({ key, label: FAMILY_LOOKS[key].label }));
    },
    /**
     * The scenes of the one family ticked (an existing scene takes one family only)
     *
     * @type {Array<Object>}
     */
    scenes() {
      if (!this.group || this.families.length !== 1) return [];
      const [key] = this.families;
      return this.group.cuePool.cues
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
      // Each opening reads the selection and the programmer afresh
      if (open) this.reset();
    },
  },
  methods: {
    /**
     * Chooses the group open in the group or chase view, else the first group holding a fixture
     * selected in the universe view, else the first group
     *
     * @public
     */
    reset() {
      const { groups } = this.$show.groupPool;
      const ids = new Set(this.$view.universeFixtures.map((fixture) => fixture.id));
      const open = [PANELS.GROUP, PANELS.CHASE].includes(this.$view.panel) && this.$view.group;
      const holding = groups.findIndex((group) => group.fixturePool.fixtures
        .some((fixture) => ids.has(fixture.id)));
      const index = open ? groups.indexOf(open) : holding;
      this.pickGroup(Math.max(index, 0));
    },
    /**
     * Picks a group: its selected fixtures when it has some, else all of them
     *
     * @public
     * @param {Number} index
     */
    pickGroup(index) {
      this.groupIndex = Number(index);
      this.pickScope(this.selected.length ? SCOPES.SELECTED : SCOPES.GROUP);
    },
    /**
     * Picks the fixtures recorded: the families holding hand-set values ticked (else all), into
     * new cues
     *
     * @public
     * @param {String} scope SCOPES
     */
    pickScope(scope) {
      this.scope = scope;
      const { families, handSet } = this.available;
      this.families = (handSet.length ? handSet : families).slice();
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
      this.families = this.available.families.filter((k) => ticked.includes(k));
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
      const count = this.group.cuePool.cues.filter((cue) => cue.family === key).length;
      return `${FAMILY_LOOKS[key].label} ${count + 1}`;
    },
    /**
     * Records, then closes
     *
     * @public
     */
    record() {
      Record.record({
        group: this.group,
        fixtures: this.fixtures,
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
