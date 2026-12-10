<template>
  <uk-flex>
    <!-- Fade in from what the fixtures show when started, then hold; fade out when turned off,
      into what takes its families back -->
    <widget-curve
      class="scene_fade_in"
      :fade="scene ? scene.fadeIn : undefined"
      timed
    />
    <widget-curve
      class="scene_fade_out"
      :fade="scene ? scene.fadeOut : undefined"
      timed
    />
    <widget-scene-fixtures
      v-show="fixtureValue"
      :scene="scene ? scene : undefined"
      :selection="selectedIds"
      @selection="selectFixtures"
    />
    <modifier-widget-cells
      v-if="fixtureValue && sceneCells.length"
      :key="selectionKey"
      :cells="sceneCells"
      :model-value="selectedCells"
      @change="selectCells"
    />
    <widget-fixture-channels
      v-show="fixtureValue"
      ref="channels"
      tabindex="0"
      :channels="channelValues"
      toggleable
      :spread-target="makeSpreadTarget"
      :spreadable="selectedFixtureValues.length > 1"
      class="modifier_widget"
      @input="updateFixtureChannels"
    />
    <widget-color-picker
      v-show="colorPickerState && fixtureValue"
      ref="colorPicker"
      tabindex="0"
      :rgb-data="fixtureValue ? fixtureValue.getColor(selectedCells) : undefined"
      :model-value="fixtureValue ? fixtureValue.getColor(selectedCells) : undefined"
      :presets-savable="savable.colour"
      :spread-target="makeSpreadTarget"
      :spreadable="selectedFixtureValues.length > 1"
      @input="updateFixtureColor"
      @preset="applyPreset"
      @save-preset="savePreset"
    />
    <widget-pan-tilt
      v-show="panTiltPickerState && fixtureValue"
      ref="panTiltPicker"
      tabindex="0"
      :pan-tilt="fixtureValue ? fixtureValue.getPanTilt(selectedCells) : undefined"
      :ranges="panTiltRanges"
      :presets-savable="savable.position"
      :spread-target="makeSpreadTarget"
      :spreadable="selectedFixtureValues.length > 1"
      @input="updateFixturePanTilt"
      @preset="applyPreset"
      @save-preset="savePreset"
    />
  </uk-flex>
</template>

<script>
import { sameRanges } from '@/views/utils/channel.presets';
import {
  FAMILIES, FAMILY_KEYS, familyAt, familyIndex, familyOfAttribute,
} from '@/models/DMX/families';
import Palettes from '@/models/DMX/palettes';
import { savePreset } from '@/views/utils/presets';
import { rangesOf } from '@/models/DMX/aim';
import { sceneTarget } from '@/views/utils/spread.target';
import WidgetCurve from '../_widgets/modifier.widget.curve.vue';
import WidgetColorPicker from '../_widgets/modifier.widget.colorpicker.vue';
import WidgetPanTilt from '../_widgets/modifier.widget.pantilt.vue';
import WidgetFixtureChannels from '../_widgets/modifier.widget.fixture.channels.vue';
import ModifierWidgetCells from '../_widgets/modifier.widget.cells.vue';

import WidgetSceneFixtures from './_widgets/group.scene.modifier.widget.fixtures.vue';

export default {
  name: 'GroupSceneModifierFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    WidgetCurve,
    WidgetFixtureChannels,
    WidgetSceneFixtures,
    WidgetColorPicker,
    WidgetPanTilt,
    ModifierWidgetCells,
  },
  props: {
    /**
     * Handle to group scene instance
     */
    scene: {
      type: Object,
      default: () => ({}),
    },
  },
  computed: {
    /**
     * The shown fixture's pan and tilt ranges (degrees), for Pan/Tilt
     *
     * @type {Object}
     */
    panTiltRanges() {
      return rangesOf(this.fixtureValue ? this.fixtureValue.fixture : null);
    },
    /**
     * Whether the scene's selected fixtures have a colour, a position to save as a preset
     *
     * @type {{colour: Boolean, position: Boolean}}
     */
    savable() {
      const fixtures = this.selectedFixtureValues.map((value) => value.fixture);
      const read = this.scene ? Palettes.sceneReader(this.scene) : () => null;
      const has = (family) => Object.keys(Palettes.capture(fixtures, family, read).values)
        .length > 0;
      return { colour: has('colour'), position: has('position') };
    },
    /**
     * Fixture ids selected in the group (shared with its fixture pool)
     *
     * @type {Array<Number>}
     */
    selectedIds() {
      return this.$view.groupFixtures.map((fixture) => fixture.id);
    },
    /**
     * The scene's values of the selected fixtures, else of its first fixture
     *
     * @type {Array<Object>}
     */
    selectedFixtureValues() {
      const values = this.scene?.fixtureValues || [];
      const found = this.selectedIds
        .map((id) => values.find((fixtureValue) => fixtureValue.fixture.id === id))
        .filter(Boolean);
      if (found.length) return found;
      return values.length ? [values[0]] : [];
    },
    /**
     * Value whose fixture the colour and pan/tilt pickers show (the last selected)
     *
     * @type {?Object}
     */
    fixtureValue() {
      return this.selectedFixtureValues[this.selectedFixtureValues.length - 1] || null;
    },
    /**
     * Whether a selected fixture has colour
     *
     * @type {Boolean}
     */
    colorPickerState() {
      return this.showsFamily(FAMILIES.COLOUR)
        && this.selectedFixtureValues.some((f) => f.fixture.hasColor);
    },
    /**
     * Whether a selected fixture has pan or tilt
     *
     * @type {Boolean}
     */
    panTiltPickerState() {
      return this.showsFamily(FAMILIES.POSITION)
        && this.selectedFixtureValues.some((f) => f.fixture.hasPan || f.fixture.hasTilt);
    },
    /**
     * Cells the controls apply to, null for all (remembered with the group)
     *
     * @type {?Array<String>}
     */
    selectedCells() {
      return this.$view.groupCells;
    },
    /**
     * Fader rows: each whole-fixture channel, then one row per channel kind and colour for the
     * selected cells. A row writes every matching channel of the selected fixtures (its targets)
     */
    channelValues() {
      const rows = [];
      const byKey = new Map();
      const cells = this.selectedCells;
      this.selectedFixtureValues.forEach((fixtureValue) => {
        const ranks = new Map();
        fixtureValue.fixture.channels.forEach((channel, index) => {
          const entry = fixtureValue.entryOf(index);
          // A scene shows its family's channels (fine ones included) and those of no family
          if (!entry || !this.showsFamily(familyOfAttribute(channel.attribute))) return;
          let key;
          if (!channel.cell) {
            key = `fixture|${channel.type}|${channel.color}|${channel.qaIndex}`;
          } else if (!cells || cells.includes(channel.cell)) {
            // The n-th channel of a kind and colour in its cell
            const rankKey = `${channel.cell}|${channel.kind}|${channel.color}`;
            const rank = ranks.get(rankKey) || 0;
            ranks.set(rankKey, rank + 1);
            key = `cell|${channel.kind}|${channel.color}|${rank}`;
          } else {
            return;
          }
          if (!byKey.has(key)) {
            const row = {
              type: channel.cell ? channel.kind : channel.type,
              color: channel.color,
              attribute: channel.attribute,
              name: channel.name,
              isFine: channel.isFine,
              capabilities: channel.capabilities,
              value: entry.value,
              active: entry.active,
              targets: [],
            };
            byKey.set(key, row);
            rows.push(row);
          }
          const row = byKey.get(key);
          // Presets only when every fixture behind the fader has the same ranges
          if (!sameRanges(row.capabilities, channel.capabilities)) row.capabilities = null;
          row.targets.push({ fixtureValue, type: entry.type, qaIndex: entry.qaIndex });
        });
      });
      return rows;
    },
    /**
     * Cell names of the selected fixtures, in fixture order
     */
    sceneCells() {
      const names = [];
      this.selectedFixtureValues.forEach((fixtureValue) => {
        fixtureValue.fixture.cells.forEach((cell) => {
          if (!names.includes(cell.name)) names.push(cell.name);
        });
      });
      return names;
    },
    /**
     * Resets the cell selector when the fixture selection changes
     */
    selectionKey() {
      return this.selectedFixtureValues.map((fixtureValue) => fixtureValue.fixture.id).join(',');
    },
  },
  methods: {
    /**
     * Spread in the scene: its values of the selected fixtures, in the order picked
     *
     * @public
     * @returns {Object} a spread target
     */
    makeSpreadTarget() {
      return sceneTarget(
        this.selectedFixtureValues.slice(),
        this.selectedCells,
        () => this.$show.refreshSaveState(),
      );
    },
    /**
     * A saved preset picked: the scene's selected fixtures take its values and link to it
     *
     * @public
     * @param {Palette} preset
     */
    applyPreset(preset) {
      // A scene sets its own family only
      if (this.scene?.family && preset.family !== this.scene.family) return;
      Palettes.applyScene(preset, this.selectedFixtureValues);
      this.$show.refreshSaveState();
    },
    /**
     * SAVE in the colour picker or Pan/Tilt: the scene's values of its selected fixtures, as a
     * new preset or into an existing one
     *
     * @public
     * @param {Object} data `{ family, name, into }`
     */
    savePreset({ family, name, into }) {
      if (!this.scene) return;
      savePreset(this.$show, {
        family,
        name,
        into,
        fixtures: this.selectedFixtureValues.map((value) => value.fixture),
        read: Palettes.sceneReader(this.scene),
      });
    },
    /**
     * Whether the scene's editor shows a family: its own, and the channels of no family
     *
     * @public
     * @param {Number} family family index (-1: none)
     * @returns {Boolean}
     */
    showsFamily(family) {
      const own = this.scene?.family;
      return !own || family < 0 || familyIndex(own) === family;
    },
    /**
     * Selects fixtures of the group (a new main fixture shows all its cells again)
     *
     * @public
     * @param {Array<Number>} ids fixture ids, main one first
     */
    selectFixtures(ids) {
      const main = this.$view.groupFixtures[0]?.id;
      this.$view.selectFixtures(ids);
      if (this.$view.groupFixtures[0]?.id !== main) this.$view.selectCells(null);
    },
    /**
     * Selects the cells the controls apply to
     *
     * @public
     * @param {?Array<String>} cells cell names, null for all
     */
    selectCells(cells) {
      this.$view.selectCells(cells);
    },
    /**
     * Sets the selected fixtures' channel values
     *
     * @public
     * @param {Object} channel the channel row that changed
     */
    updateFixtureChannels(channel) {
      channel.targets.forEach((target) => {
        const { fixtureValue } = target;
        fixtureValue.setQuickAccessor({
          type: target.type,
          qaIndex: target.qaIndex,
          value: channel.value,
          active: channel.active,
        });
        // A value set by hand: the fixture no longer follows its palette for that family
        const accessor = fixtureValue.getQuickAccessor(target);
        if (accessor) {
          const { channels } = fixtureValue.fixture;
          fixtureValue.unlink(FAMILY_KEYS[familyAt(channels, accessor.id - 1)]);
        }
      });
    },
    /**
     * Updates every selected fixture's color intensity channels
     *
     * @public
     * @param {Array} rgbValue an array containing [R,G,B] values
     */
    updateFixtureColor(rgbValue) {
      this.selectedFixtureValues.forEach((fixtureValue) => {
        fixtureValue.setColor(rgbValue, this.selectedCells);
        fixtureValue.unlink('colour');
      });
    },
    /**
     * Updates every selected fixture's pan(fine)/tilt(fine) channels
     *
     * @public
     * @param {Object} panTilt a panTilt object containing pan(fine)/tilt(fine) values
     * @param {Number} panTilt.pan the fixtures' new pan value
     * @param {Number} panTilt.panFine the fixtures' new pan fine value
     * @param {Number} panTilt.tilt the fixtures' new tilt value
     * @param {Number} panTilt.tiltFine the fixtures' new tilt fine value
     */
    updateFixturePanTilt(panTilt) {
      this.selectedFixtureValues.forEach((fixtureValue) => {
        fixtureValue.setPanTilt(panTilt, this.selectedCells);
        fixtureValue.unlink('position');
      });
    },
  },
};
</script>
