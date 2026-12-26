<template>
  <uk-popup
    v-model="state"
    backdrop
    :header="headerData"
    :validate-txt="writing ? 'exporting…' : 'export'"
    :valid="!writing"
    @submit="submit"
    @input="update()"
  >
    <uk-flex
      col
      class="export"
    >
      <!-- The file, and what its files weigh -->
      <uk-flex
        class="export_head"
        center-h
      >
        <h4 class="export_name">
          {{ $show.name }}.asls
        </h4>
        <p class="export_size">
          {{ chosen.length ? sizeOf(chosen) : 'Show only' }}
        </p>
      </uk-flex>
      <uk-flex
        v-for="kind in kinds"
        :key="kind.key"
        class="export_row"
        center-h
      >
        <uk-checkbox
          class="export_name"
          :label="kind.label"
          :model-value="!left.includes(kind.key)"
          :disabled="writing"
          @update:model-value="toggle(kind.key, $event)"
        />
        <p class="export_size">
          {{ kind.files.length }} file{{ kind.files.length === 1 ? '' : 's' }}
          · {{ sizeOf(kind.files) }}
        </p>
      </uk-flex>
      <template v-if="assets.missing.length">
        <h4 class="export_band">
          Not on this computer, so not in the file
        </h4>
        <uk-flex
          v-for="name in assets.missing"
          :key="name"
          class="export_row"
          center-h
        >
          <uk-icon
            name="cross"
            class="export_missing"
          />
          <p class="export_name">
            {{ name }}
          </p>
        </uk-flex>
      </template>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import exportShow from '@/views/utils/export.show';
import formatSize from '@/views/utils/size';

/**
 * File → Export Showfile, when the show uses files that don't ship with Studio: which of them go
 * in the exported file, and which can't as they aren't on this computer
 */
export default {
  name: 'PopupExport',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The files the show uses (ShowPackage.assets): `fixtures`, `music`, and the names `missing`
     */
    assets: {
      type: Object,
      default: () => ({ fixtures: [], music: [], missing: [] }),
    },
  },
  data() {
    return {
      /**
       * Popup header definition
       */
      headerData: { title: 'Export Show' },
      /**
       * The kinds of files left out ('fixtures', 'music')
       */
      left: [],
      /**
       * The file being written
       */
      writing: false,
    };
  },
  computed: {
    /**
     * The kinds of files the show uses
     *
     * @type {Array<Object>}
     */
    kinds() {
      return [
        { key: 'fixtures', label: 'Fixtures', files: this.assets.fixtures },
        { key: 'music', label: 'Music', files: this.assets.music },
      ].filter((kind) => kind.files.length);
    },
    /**
     * The files that go in
     *
     * @type {Array<Object>}
     */
    chosen() {
      return this.kinds.filter((kind) => !this.left.includes(kind.key))
        .flatMap((kind) => kind.files);
    },
  },
  watch: {
    state(open) {
      if (open) this.left = [];
    },
  },
  methods: {
    /**
     * What files weigh together
     *
     * @public
     * @param {Array<Object>} files
     * @returns {String}
     */
    sizeOf(files) {
      return formatSize(files.reduce((sum, file) => sum + file.size, 0));
    },
    /**
     * Puts a kind of files in, or leaves it out
     *
     * @public
     * @param {String} key
     * @param {Boolean} ticked
     */
    toggle(key, ticked) {
      this.left = this.left.filter((k) => k !== key);
      if (!ticked) this.left.push(key);
    },
    /**
     * Exports the show with the files chosen; when it can't, they can be chosen again
     *
     * @public
     */
    async submit() {
      this.writing = true;
      const done = await exportShow(this.$show, this.chosen);
      this.writing = false;
      if (done) this.close();
    },
  },
};
</script>

<style scoped>
.export {
  width: var(--widget-width-lg);
}
.export_head,
.export_band {
  padding: var(--space-5) var(--space-7);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.export_band {
  border-top: var(--border-width) solid var(--primary-dark);
}
.export_row {
  align-items: center;
  min-height: var(--row-height-tall);
  padding: 0 var(--space-7);
}
.export_name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.export_size {
  color: var(--secondary-light);
}
.export_missing {
  width: 12px;
  height: 12px;
  margin-right: var(--space-4);
  fill: var(--accent-red) !important;
}
</style>
