<template>
  <uk-popup
    v-model="state"
    backdrop
    :header="headerData"
    validate-txt="restore"
    cancel-txt="close"
    :valid="selected !== null"
    @submit="restore"
    @input="update()"
  >
    <uk-flex
      col
      class="versions"
    >
      <!-- The show and how many of its versions are kept -->
      <uk-flex
        class="versions_head"
        center-h
      >
        <h4 class="versions_name">
          {{ $show.name || 'Untitled' }}
        </h4>
        <p class="versions_count">
          {{ versions.length }} kept
        </p>
      </uk-flex>
      <uk-list
        class="versions_list"
        :items="items"
        :selection="selected === null ? [] : [selected]"
        empty-text="No versions yet: each save keeps one"
        @select="(item) => (selected = item.id)"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import ShowStore from '@/models/DMX/show.store';
import formatWhen from '@/views/utils/when';

/**
 * What each kind of version is, as listed
 *
 * @constant {Object} KINDS
 */
const KINDS = {
  saved: 'saved',
  discarded: 'discarded changes',
  restore: 'before restore',
};

/**
 * File → Versions…: the show's last saves kept on this device, newest first; Restore opens the
 * one selected, the current show kept as a version first (models/DMX/show.store.js)
 */
export default {
  name: 'PopupVersions',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  data() {
    return {
      /**
       * Popup header definition
       */
      headerData: { title: 'Versions' },
      /**
       * The show's versions (without their data), newest first
       */
      versions: [],
      /**
       * The selected version's id
       */
      selected: null,
    };
  },
  computed: {
    /**
     * One list row per version: when, then its kind and size
     *
     * @type {Array<Object>}
     */
    items() {
      return this.versions.map((version) => ({
        id: version.id,
        name: formatWhen(version.at),
        more: `${KINDS[version.kind] || version.kind} · ${Math.max(1, Math.round(version.size / 1024))} KB`,
      }));
    },
  },
  watch: {
    state(open) {
      if (open) this.refresh();
    },
  },
  methods: {
    /**
     * Reads the show's versions
     *
     * @public
     */
    async refresh() {
      this.selected = null;
      try {
        this.versions = await ShowStore.listVersions(this.$show.name);
      } catch (err) {
        this.versions = [];
        this.$show.reportStoreError(err);
      }
    },
    /**
     * Opens the selected version (the current show is kept as a version first)
     *
     * @public
     */
    async restore() {
      const id = this.selected;
      if (id === null) return;
      this.close();
      await this.$show.restoreVersion(id);
      // As after opening a showfile: the views start afresh on the restored show
      window.location.reload();
    },
  },
};
</script>

<style scoped>
.versions {
  width: var(--widget-width-xl);
}
.versions_head {
  padding: var(--space-5) var(--space-7);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.versions_name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.versions_count {
  color: var(--secondary-light);
}
.versions_list {
  min-height: 240px;
  max-height: 240px;
}
</style>
