<template>
  <uk-popup
    v-model="state"
    :header="{ title: widget ? 'Widget' : 'New widget' }"
    :validate-txt="widget ? 'ok' : 'create'"
    @submit="submit"
    @input="update()"
  >
    <div class="console_panel">
      <div class="console_panel_row">
        <div class="console_panel_label">
          Kind
        </div>
        <uk-select-input
          class="console_panel_field console_panel_kind"
          :model-value="kindKeys.indexOf(draft.kind)"
          :options="kindOptions"
          @update:model-value="(i) => setKind(kindKeys[i])"
        />
      </div>
      <div class="console_panel_row">
        <div class="console_panel_label">
          Target
        </div>
        <!-- A select whose list is the target picker (by section and category, searchable) -->
        <uk-select-input
          class="console_panel_field console_panel_target"
          external
          placeholder="Choose a target"
          :title="target ? pathOf(target) : 'Choose what it drives'"
          :model-value="target ? 0 : -1"
          :options="target ? [pathOf(target)] : []"
          @open="pickerOpen = true"
        />
      </div>
      <div
        v-if="draft.kind === 'button'"
        class="console_panel_row"
      >
        <div class="console_panel_label">
          Mode
        </div>
        <uk-select-input
          class="console_panel_field console_panel_mode"
          :model-value="modeKeys.indexOf(draft.mode)"
          :options="modeOptions"
          @update:model-value="(i) => { draft.mode = modeKeys[i]; }"
        />
      </div>
      <div
        v-if="holdsCue"
        class="console_panel_row"
      >
        <div class="console_panel_label">
          Fades
        </div>
        <uk-select-input
          class="console_panel_field console_panel_fades"
          :model-value="draft.followFade ? 1 : 0"
          :options="fadeOptions"
          @update:model-value="(i) => { draft.followFade = i === 1; }"
        />
      </div>
      <div class="console_panel_row">
        <div class="console_panel_label">
          Label
        </div>
        <uk-txt-input
          class="console_panel_field console_panel_text"
          :model-value="draft.label || ''"
          :placeholder="defaultLabel"
          auto-update
          @update:model-value="(label) => { draft.label = label || null; }"
        />
      </div>
      <div
        v-if="draft.kind !== 'button'"
        class="console_panel_row"
      >
        <div class="console_panel_label">
          Colour
        </div>
        <uk-flex :gap="4">
          <uk-color-input
            v-if="custom"
            class="console_panel_colour"
            :model-value="draft.color || '#b6b7b5'"
            @update:model-value="(color) => { draft.color = color; }"
          />
          <uk-select-input
            class="console_panel_field console_panel_colours"
            :class="{ narrow: custom }"
            :model-value="colourIndex"
            :options="colourOptions"
            @update:model-value="pickColour"
          />
        </uk-flex>
      </div>
    </div>
  </uk-popup>
  <console-popup-target
    v-model="pickerOpen"
    :targets="targets"
    :current="draft.target"
    @pick="(address) => setTarget(targets.find((t) => t.address === address))"
  />
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import Targets, { TARGET_KINDS } from '@/models/DMX/targets';
import ukColors from '@/views/components/uikit/colors/uikit.colors';
import { WIDGET_KINDS, BUTTON_MODES } from '@/models/DMX/console.model';
import { pathOf } from '@/views/utils/target.tree';
import ConsolePopupTarget from './console.popup.target.vue';

const KIND_NAMES = { button: 'Button', fader: 'Fader', knob: 'Knob' };

/** The palette's colours, in its order */
const PALETTE = Object.entries(ukColors);

/** A palette option: its swatch and its name */
const swatch = (color, name) => `<span style="height:12px;width:12px;background:${color};`
  + `margin-right:8px"></span><h4>${name}</h4>`;

/**
 * The target kinds a widget kind can drive
 *
 * @param {String} kind a `WIDGET_KINDS` value
 * @returns {Array<String>} `TARGET_KINDS` values
 */
const drives = (kind) => (kind === WIDGET_KINDS.BUTTON
  ? [TARGET_KINDS.TRIGGER, TARGET_KINDS.TOGGLE]
  : [TARGET_KINDS.LEVEL]);

/** A new widget's settings */
const NEW_WIDGET = {
  kind: WIDGET_KINDS.BUTTON,
  target: null,
  mode: BUTTON_MODES.CUE,
  followFade: false,
  label: null,
  color: null,
};

/**
 * @component The console's widget popup: a new widget's settings, or a widget's, as a draft
 * (kind, target from a filterable list, mode, a held cue's fades, label, and for faders and
 * knobs a colour from the palette, its target's or a custom one). OK hands the draft over (the
 * console makes it one undo step); Cancel or closing drops it.
 */
export default {
  name: 'ConsolePopupWidget',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ConsolePopupTarget,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The widget whose settings these are, or null for a new one
     */
    widget: {
      type: Object,
      default: null,
    },
  },
  emits: ['update:modelValue', 'input', 'submit'],
  data() {
    return {
      kindKeys: Object.values(WIDGET_KINDS),
      kindOptions: Object.values(WIDGET_KINDS).map((k) => KIND_NAMES[k]),
      modeKeys: [BUTTON_MODES.CUE, BUTTON_MODES.TOGGLE, BUTTON_MODES.HOLD],
      modeOptions: [
        'As the cue: held for a Temporary cue, else once per press',
        'Toggle: acts once per press',
        'Hold: acts while held',
      ],
      fadeOptions: [
        "The cue's own",
        'Fade master',
      ],
      /**
       * The target picker shown
       */
      pickerOpen: false,
      /**
       * The settings being changed: applied on OK only
       */
      draft: { ...NEW_WIDGET },
      /**
       * Custom colour picked (shows the colour field)
       */
      customPicked: false,
    };
  },
  computed: {
    /**
     * Targets the draft's kind can drive
     *
     * @type {Array<Object>}
     */
    targets() {
      const kinds = drives(this.draft.kind);
      return Targets.list(this.$show).filter((t) => kinds.includes(t.kind));
    },
    /**
     * The chosen target, or null
     *
     * @type {?Object}
     */
    target() {
      return this.targets.find((t) => t.address === this.draft.target) || null;
    },
    /**
     * Whether the draft is a button holding a cue (Hold, or As the cue on a Temporary cue): its
     * Fades setting shows
     *
     * @type {Boolean}
     */
    holdsCue() {
      const { target } = this;
      if (this.draft.kind !== WIDGET_KINDS.BUTTON || !target) return false;
      if (!target.address.startsWith('lighting.cue.')) return false;
      return this.draft.mode === BUTTON_MODES.HOLD
        || (this.draft.mode === BUTTON_MODES.CUE && !!target.temporary);
    },
    /**
     * The label shown when the widget has none of its own
     *
     * @type {String}
     */
    defaultLabel() {
      return this.target ? this.target.label : "The target's name";
    },
    /**
     * The colour menu: the target's, the palette's, custom
     *
     * @type {Array<String>}
     */
    colourOptions() {
      return [
        swatch(this.target?.color || 'var(--secondary-lighter)', "Target's"),
        ...PALETTE.map(([name, color]) => swatch(color, name)),
        swatch(this.draft.color || 'transparent', 'Custom…'),
      ];
    },
    /**
     * Whether the colour is its own, out of the palette (or Custom was picked)
     *
     * @type {Boolean}
     */
    custom() {
      const { color } = this.draft;
      return this.customPicked || (!!color && !PALETTE.some(([, c]) => c === color));
    },
    /**
     * The colour menu's index: the target's (0), a palette colour, or custom (last)
     *
     * @type {Number}
     */
    colourIndex() {
      if (this.custom) return PALETTE.length + 1;
      if (!this.draft.color) return 0;
      return PALETTE.findIndex(([, c]) => c === this.draft.color) + 1;
    },
  },
  watch: {
    // Each opening starts from the widget's settings (or a new widget's)
    modelValue: {
      immediate: true,
      handler(open) {
        if (!open) return;
        const w = this.widget;
        this.draft = w ? {
          kind: w.kind,
          target: w.target,
          mode: w.mode,
          followFade: w.followFade,
          label: w.label,
          color: w.color,
        } : { ...NEW_WIDGET };
        this.customPicked = false;
      },
    },
  },
  methods: {
    pathOf,
    /**
     * OK: the draft goes to the console, the popup closes
     *
     * @public
     */
    submit() {
      this.$emit('submit', { ...this.draft });
      this.close();
    },
    /**
     * A colour picked in the menu: the target's (none of its own), a palette colour, or custom
     * (the colour field shows)
     *
     * @public
     * @param {Number} index
     */
    pickColour(index) {
      this.customPicked = index > PALETTE.length;
      if (index === 0) this.draft.color = null;
      else if (index <= PALETTE.length) [, this.draft.color] = PALETTE[index - 1];
    },
    /**
     * A target chosen (a button's mode As the cue follows it)
     *
     * @public
     * @param {Object} target
     */
    setTarget(target) {
      if (!target) return;
      this.draft.target = target.address;
    },
    /**
     * A kind chosen: a target it can't drive is let go
     *
     * @public
     * @param {String} kind
     */
    setKind(kind) {
      const target = Targets.resolve(this.$show, this.draft.target);
      this.draft.kind = kind;
      if (target && !drives(kind).includes(target.kind)) this.draft.target = null;
    },
  },
};
</script>

<style scoped>
/* Rows pad themselves; their separators run the panel's full width */
.console_panel {
  display: flex;
  flex-direction: column;
  width: var(--widget-width-md);
}
.console_panel_row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: var(--row-height-tall);
  padding: 0 var(--space-5);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.console_panel_row:last-child {
  border-bottom: none;
}
.console_panel_label {
  font-family: Roboto-Medium;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
.console_panel_field {
  width: 180px;
}
.console_panel_field.narrow {
  width: 110px;
}
</style>
