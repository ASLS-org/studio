<template>
  <uk-popup
    v-model="state"
    backdrop
    :movable="false"
    :cancelable="false"
    :header="headerData"
    validate-txt="open"
    :valid="!importing"
    @submit="open"
  >
    <uk-flex
      col
      class="missing_body"
      :class="{ dragging }"
      gap="12"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="dropFiles"
    >
      <p>
        This show plays audio files that are not on this device. Locate each one (the same song,
        or another to play in its place), or skip it: its clips stay in place, silent, and can be
        located later from the clip panel.
      </p>
      <ul class="missing_list">
        <li
          v-for="file in files"
          :key="file.hash"
          :class="file.status"
        >
          <uk-icon
            :name="file.status === 'found' ? 'tick' : 'cross'"
            class="missing_icon"
          />
          <p class="missing_name">
            {{ file.name }}
          </p>
          <p class="missing_length">
            {{ file.status === 'skipped' ? 'Skipped' : clock(file.duration) }}
          </p>
          <uk-button
            v-if="file.status !== 'found'"
            label="Locate…"
            :disabled="importing"
            :title="`Find ${file.name} on this computer: its clips play it`"
            @click="pick(file)"
          />
          <uk-button
            v-if="file.status === 'missing'"
            label="Skip"
            :disabled="importing"
            title="Open the show without it: its clips stay, silent"
            @click="file.status = 'skipped'"
          />
        </li>
      </ul>
      <input
        ref="audioFile"
        type="file"
        accept="audio/*"
        hidden
        @change="picked"
      >
    </uk-flex>
  </uk-popup>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import EventBus from '@/plugins/eventbus';
import AudioStore, { hashOf } from '@/models/audio/audio.store';
import { MISSING_AUDIO_EVENT } from '@/models/DMX/show.model';

/** m:ss */
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * @component Asks for the audio files a show plays that are missing on this device, while the
 * show opens (as the missing fixtures popup): each is located (a file imported, its clips point
 * at it) or skipped; files dropped on it are matched by content, else by name. Opening goes on
 * with the rest skipped
 */
export default {
  name: 'PopupMissingAudio',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  data() {
    return {
      /**
       * Popup header definition
       */
      headerData: { title: 'Missing audio' },
      /**
       * The missing files: `hash`, `name`, `duration`, `status` ('missing', 'found', 'skipped')
       */
      files: [],
      /**
       * The file being located, an import in progress, files dragged over the popup
       */
      locating: null,
      importing: false,
      dragging: false,
      /**
       * Resumes loading the show
       */
      done: null,
    };
  },
  computed: {
    /**
     * Popup display state
     */
    state: modal('app.missing-audio', 'app', true),
  },
  watch: {
    state(state) {
      // Closing the popup from its header opens the show as it is
      if (!state && this.done) this.open();
    },
  },
  mounted() {
    EventBus.on(MISSING_AUDIO_EVENT, this.ask);
  },
  beforeUnmount() {
    EventBus.off(MISSING_AUDIO_EVENT, this.ask);
  },
  methods: {
    clock,
    /**
     * Shows the popup for a show being opened
     *
     * @public
     * @param {Object} request Missing audio event payload
     * @param {Array<Object>} request.missing the missing files ({ hash, name, duration })
     * @param {Function} request.done Resumes loading the show
     */
    ask({ missing, done }) {
      this.files = missing.map((f) => ({ ...f, status: 'missing' }));
      this.done = done;
      this.state = true;
    },
    /**
     * Opens the file picker to locate one file
     *
     * @public
     * @param {Object} file
     */
    pick(file) {
      this.locating = file;
      this.$refs.audioFile.click();
    },
    /**
     * A file picked: imported, the file being located plays it
     *
     * @public
     * @param {Event} event File input change event
     */
    async picked(event) {
      const [picked] = event.target.files || [];
      event.target.value = '';
      const file = this.locating;
      this.locating = null;
      if (picked && file) await this.locate(file, picked);
    },
    /**
     * Imports a file and points a missing file's clips at it (while the show opens: no undo step;
     * the same content changes nothing in the show)
     *
     * @public
     * @async
     * @param {Object} file the missing file
     * @param {File} picked
     */
    async locate(file, picked) {
      this.importing = true;
      try {
        const info = await AudioStore.import(picked);
        if (info.hash !== file.hash) this.$show.timeline.relinkAudio(file.hash, info);
        file.status = 'found';
      } catch (error) {
        EventBus.emit('app_error', error);
      } finally {
        this.importing = false;
      }
    },
    /**
     * Files dropped on the popup: each locates the missing file with its content, else the one
     * with its name
     *
     * @public
     * @async
     * @param {DragEvent} event Drop event
     */
    async dropFiles(event) {
      this.dragging = false;
      const dropped = [...event.dataTransfer.files];
      // eslint-disable-next-line no-restricted-syntax
      for (const picked of dropped) {
        const open = this.files.filter((f) => f.status !== 'found');
        // eslint-disable-next-line no-await-in-loop
        const hash = await hashOf(await picked.arrayBuffer());
        const file = open.find((f) => f.hash === hash) || open.find((f) => f.name === picked.name);
        // eslint-disable-next-line no-await-in-loop
        if (file) await this.locate(file, picked);
      }
    },
    /**
     * Opens the show, with the files located meanwhile (the others skipped)
     *
     * @public
     */
    open() {
      this.state = false;
      const { done } = this;
      this.done = null;
      if (done) done();
    },
  },
};
</script>

<style scoped>
/* As the missing fixtures popup */
.missing_body {
  width: 520px;
  padding: var(--space-7);
}
.missing_body.dragging {
  outline: var(--border-width) dashed var(--accent-blue);
  outline-offset: -4px;
}
.missing_list {
  list-style: none;
  margin: 0;
  padding: 0;
  border: var(--border-width) solid var(--primary-dark);
}
.missing_list li {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
}
.missing_list li + li {
  border-top: var(--border-width) solid var(--primary-dark);
}
.missing_icon {
  width: 12px;
  height: 12px;
}
.missing_name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.missing_length {
  opacity: 0.6;
}
.found .missing_name,
.skipped .missing_name {
  opacity: 0.6;
}
</style>
