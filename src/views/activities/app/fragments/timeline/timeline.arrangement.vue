<template>
  <div
    class="arrangement"
    tabindex="0"
  >
    <div class="arrangement_header">
      <h3 class="arrangement_title">
        Timeline
      </h3>
      <uk-spacer />
      <uk-button
        icon="add"
        icon-size="xs"
        label="Music lane"
        title="Add a music lane"
        @click="addMusicLane"
      />
    </div>
    <uk-timeline
      ref="grid"
      class="arrangement_grid"
      :ticks="length * PER_BAR"
      :ticks-per-bar="PER_BAR"
      :end="timeline.end * PER_BAR"
      :position="playheadTick"
      :min-cell="MIN_CELL"
      :max-zoom="MAX_ZOOM"
      :finest-line="PER_BAR * CLIP_GRID"
      follow
      grid-over
      @seek="seek"
    >
      <template #corner>
        <timeline-position :timeline="timeline" />
      </template>
      <!-- The tempo lane, under the ruler: its head as a group lane's, in the BPM pulse's
           colour, with its points and scale; its bottom border resizes it -->
      <template #band-head>
        <div class="arrangement_tempo_head">
          <div
            class="arrangement_head tempo"
            :style="{ height: `${tempoHeight}px` }"
          >
            <div class="arrangement_head_top">
              <h4 class="arrangement_head_name">
                Tempo
              </h4>
              <uk-button
                class="arrangement_add"
                square
                icon="add"
                icon-size="xs"
                title="Add a tempo point (or double-click the tempo lane)"
                @click="openTempo()"
              />
            </div>
            <p class="arrangement_head_more">
              {{ tempoSummary }}
            </p>
          </div>
          <uk-resize-handle
            axis="y"
            :size="tempoHeight"
            title="Drag to resize the tempo lane; double-click to give it back its height"
            @resize="resizeTempo"
            @reset="resizeTempo(null)"
          />
        </div>
      </template>
      <template #band="{ cell, width, tickAt }">
        <timeline-tempo
          :timeline="timeline"
          :cell="cell"
          :per-bar="PER_BAR"
          :width="width"
          :height="tempoHeight"
          :scale="tempoScale"
          :tick-at="tickAt"
          :selected="tempoSelected"
          @select="selectTempo"
          @edit="editTempo"
          @edited="afterEdit"
          @freeze="(on) => { tempoFrozen = on ? { ...tempoScale } : null; }"
        />
      </template>
      <template #heads>
        <!-- The camera lane: how many shots, a shot of the view on screen added at the playhead -->
        <div
          class="arrangement_head camera"
          :style="{ height: `${cameraHeight}px` }"
        >
          <div class="arrangement_head_top">
            <h4 class="arrangement_head_name">
              Camera
            </h4>
            <uk-button
              class="arrangement_add"
              square
              toggleable
              icon="camera"
              icon-size="xs"
              color="var(--accent-blue)"
              :model-value="$view.follow"
              title="Follow: the 3D view takes the lane's shots (moving it by hand turns this off)"
              @update:model-value="setFollow"
            />
            <uk-button
              class="arrangement_add"
              square
              icon="add"
              icon-size="xs"
              :disabled="!shotRoom"
              :title="shotRoom
                ? 'Add a shot of the view on screen at the playhead (or double-click the lane)'
                : 'No room for a shot at the playhead: a shot lasts at least a beat'"
              @click="addShot()"
            />
          </div>
          <p class="arrangement_head_more">
            {{ cameraSummary }}
          </p>
        </div>
        <uk-resize-handle
          axis="y"
          :size="cameraHeight"
          title="Drag to resize the camera lane; double-click to give it back its height"
          @resize="resizeCamera"
          @reset="resizeCamera(null)"
        />
        <!-- The music lanes: a name (double-click renames it), how many clips, add audio,
             delete when empty; their bottom border resizes them -->
        <template
          v-for="lane in musicLanes"
          :key="lane.key"
        >
          <div
            class="arrangement_head music"
            :style="{ height: `${lane.height}px` }"
          >
            <div class="arrangement_head_top">
              <uk-txt-input
                v-if="renaming === lane.lane.id"
                class="arrangement_head_rename"
                :model-value="lane.lane.name"
                @update:model-value="(name) => renameMusicLane(lane.lane, name)"
              />
              <h4
                v-else
                class="arrangement_head_name"
                title="Double-click to rename the lane"
                @dblclick="renaming = lane.lane.id"
              >
                {{ lane.lane.name }}
              </h4>
              <uk-button
                v-if="lane.deletable"
                class="arrangement_add"
                square
                icon="trash"
                icon-size="xs"
                title="Delete this empty lane"
                @click="deleteMusicLane(lane.lane)"
              />
              <uk-button
                class="arrangement_add"
                square
                icon="add"
                icon-size="xs"
                :title="`Add audio files to ${lane.lane.name} (or drop them on its lane)`"
                @click="pickAudio(lane.lane)"
              />
            </div>
            <p class="arrangement_head_more">
              {{ lane.summary }}
            </p>
          </div>
          <uk-resize-handle
            axis="y"
            :size="lane.height"
            title="Drag to resize the lane; double-click to fit it again"
            @resize="(h) => resizeLane(lane, h)"
            @reset="resizeLane(lane, null)"
          />
        </template>
        <!-- A lane per group: its colour, its name, how many clips, its add button; its bottom
             border resizes it -->
        <template
          v-for="lane in lanes"
          :key="lane.group.id"
        >
          <div
            class="arrangement_head"
            :class="{ active: lane.active }"
            :style="{ '--group': lane.group.color, height: `${lane.height}px` }"
          >
            <div class="arrangement_head_top">
              <h4 class="arrangement_head_name">
                {{ lane.group.name }}
              </h4>
              <uk-button
                class="arrangement_add"
                square
                icon="add"
                icon-size="xs"
                :title="`Add a chase of ${lane.group.name} (or double-click its lane)`"
                @click="openAdd(lane)"
              />
            </div>
            <p class="arrangement_head_more">
              {{ lane.summary }}
            </p>
          </div>
          <uk-resize-handle
            axis="y"
            :size="lane.height"
            title="Drag to resize the lane; double-click to fit it again"
            @resize="(h) => resizeLane(lane, h)"
            @reset="resizeLane(lane, null)"
          />
        </template>
      </template>
      <template #rows="{ cell, tickAt, view }">
        <!-- The camera lane: a double-click adds a shot of the view on screen -->
        <div
          class="uk_timeline_row arrangement_lane camera"
          :style="{ height: `${cameraHeight}px` }"
          @mousedown.self="selectClips([])"
          @dblclick.self="(e) => addShot(beatUnder(tickAt(e.clientX)))"
        >
          <timeline-camera
            :shots="timeline.shots"
            :moving="drag ? drag.to : null"
            :selected="$view.clipIds"
            :bar="cell * PER_BAR"
            :height="cameraHeight"
            :view="view"
            @grab="(e, shot, mode) => grab(e, shot, mode, cell)"
            @remove="deleteShot"
          />
        </div>
        <!-- The music lanes: audio files dropped on them, or added with a double-click -->
        <div
          v-for="lane in musicLanes"
          :key="lane.key"
          class="uk_timeline_row arrangement_lane music"
          :class="{ dropping: dropping === lane.lane.id }"
          :data-music-lane="lane.lane.id"
          :style="{ height: `${lane.height}px` }"
          @mousedown.self="selectClips([])"
          @dblclick.self="(e) => pickAudio(lane.lane, beatAt(tickAt(e.clientX)))"
          @dragover.prevent="dropping = lane.lane.id"
          @dragleave="dropping = null"
          @drop.prevent="(e) => dropAudio(e, lane.lane, tickAt)"
        >
          <timeline-music
            :timeline="timeline"
            :lane="lane.lane"
            :cell="cell"
            :per-bar="PER_BAR"
            :height="lane.height"
            :view="view"
            :selected="$view.clipIds"
            :importing="importing && importing.laneId === lane.lane.id ? importing : null"
            @select="selectAudio"
            @edited="afterEdit"
          />
        </div>
        <div
          v-for="lane in lanes"
          :key="lane.group.id"
          class="uk_timeline_row arrangement_lane"
          :style="{ height: `${lane.height}px` }"
          @mousedown.self="(e) => pressLane(e, tickAt)"
          @dblclick.self="(e) => openAdd(lane, tickAt(e.clientX))"
        >
          <!-- A clip: its chase's name on its colour, its sequence drawn small, a line at each
               loop -->
          <div
            v-for="clip in lane.clips"
            :key="clip.id"
            class="arrangement_clip"
            :class="{
              selected: clip.selected,
              under: view.under(clip.start * PER_BAR * cell, clip.length * PER_BAR * cell),
            }"
            :style="clipStyle(clip, cell)"
            :title="clip.title"
            @mousedown.stop="(e) => grab(e, clip, 'move', cell)"
            @contextmenu.prevent="deleteClip(clip.clip)"
            @dblclick.stop
          >
            <div class="arrangement_clip_head">
              <h4 class="arrangement_clip_name">
                {{ clip.name }}
              </h4>
              <!-- A notch at each loop, as Ableton marks them -->
              <span
                v-for="mark in clip.marks"
                :key="mark"
                class="arrangement_clip_notch"
                :style="{ left: `${(mark / clip.ticks) * 100}%` }"
              />
            </div>
            <div class="arrangement_clip_body">
              <!-- Drawn in pixels (the chase's ticks scaled to the cell), never stretched -->
              <svg
                class="arrangement_clip_svg"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <pattern
                    :id="`arrangement-clip-${clip.id}`"
                    patternUnits="userSpaceOnUse"
                    :x="-clip.offsetTicks"
                    y="0"
                    :width="clip.content.ticks"
                    :height="clip.content.lanes"
                    :patternTransform="patternOf(clip, cell)"
                  >
                    <rect
                      v-for="(rect, i) in clip.content.rects"
                      :key="i"
                      class="arrangement_clip_item"
                      :x="rect.x"
                      :y="rect.y + 0.15"
                      :width="rect.w"
                      height="0.7"
                    />
                  </pattern>
                </defs>
                <rect
                  width="100%"
                  :y="clip.band.top"
                  :height="clip.band.height"
                  :fill="`url(#arrangement-clip-${clip.id})`"
                />
              </svg>
              <span
                v-for="mark in clip.marks"
                :key="mark"
                class="arrangement_clip_mark"
                :style="{ left: `${(mark / clip.ticks) * 100}%` }"
              />
            </div>
            <span
              class="arrangement_clip_edge start"
              title="Drag to trim its start"
              @mousedown.stop="(e) => grab(e, clip, 'trim', cell)"
            />
            <span
              class="arrangement_clip_edge"
              title="Drag to resize"
              @mousedown.stop="(e) => grab(e, clip, 'resize', cell)"
            />
          </div>
        </div>
      </template>
      <template #overlay="{ cell }">
        <!-- The box being drawn over empty lanes: the clips it touches get selected -->
        <div
          v-if="marquee"
          class="arrangement_marquee"
          :style="marqueeStyle(cell)"
        />
      </template>
    </uk-timeline>
    <timeline-popup-add
      v-model="addOpen"
      :title="add.title"
      :items="add.items"
      :at="add.at"
      :empty-text="add.empty"
      @add="placeAdded"
    />
    <timeline-popup-tempo
      v-model="tempoOpen"
      :title="tempoEdit.point ? 'Tempo Point' : 'Add Tempo Point'"
      :at="tempoEdit.at"
      :tempo="tempoEdit.bpm"
      @submit="submitTempo"
    />
    <!-- The music lanes' file picker -->
    <input
      ref="audioFiles"
      class="arrangement_files"
      type="file"
      accept="audio/*"
      multiple
      @change="pickedAudio"
    >
  </div>
</template>

<script>
import History from '@/models/DMX/history';
import AudioStore from '@/models/audio/audio.store';
import EventBus from '@/plugins/eventbus';
import { CLIP_GRID, MIN_CLIP_LENGTH } from '@/models/DMX/timeline.model';
import { CameraShot } from '@/models/DMX/camera.shot.model';
import { familyIndex } from '@/models/DMX/families';
import keysMixin from '@/views/mixins/keys.mixin';
import liveMixin from '@/views/mixins/live.mixin';
import { chaseColour } from '@/views/utils/chase.colour';
import snapStep from '@/views/utils/snap';
import modal from '@/views/mixins/modal.mixin';
import { matchShortcut } from '@/views/utils/platform';
import {
  pointerSession, positionFor, lengthFor,
} from '@/views/components/uikit/timeline/timeline.gestures';
import TimelinePosition from './timeline.position.vue';
import TimelinePopupAdd from './_popups/timeline.popup.add.vue';
import TimelinePopupTempo from './_popups/timeline.popup.tempo.vue';
import TimelineTempo, { fitScale } from './timeline.tempo.vue';
import TimelineMusic from './timeline.music.vue';
import TimelineCamera from './timeline.camera.vue';

/** Ticks in a bar: a sixteenth each */
const PER_BAR = 16;
/** Pixels per tick at zoom 0: 24 px a bar */
const MIN_CELL = 1.5;
/** Most zoom (cells this many times `MIN_CELL`, plus one): about 0.2 ms a pixel at 120 BPM, the
    grid down to a 1024th of a bar, to line clips up with a song's hits by eye */
const MAX_ZOOM = 400;
/** What gestures snap to, in bars (a beat) */
const SNAP = 1 / 4;
/** Most grid steps several blocked clips are walked towards the pointer in a move */
const MAX_STEPS = 4096;
/** Bars shown after the last clip, to place more */
const ROOM = 64;
/** Most loop marks drawn in a clip */
const MAX_MARKS = 256;
/** A lane's least height (px): its head's name, add button and count */
const MIN_LANE = 56;
/** The ruler's height in `uk-timeline` (px): the lanes share what is below it */
const RULER = 25;
/** The tempo lane's height at first, and its least (px); its band's border adds 1 */
const TEMPO_HEIGHT = 64;
const MIN_TEMPO = 40;
/** The camera lane's height at first (px); its least is the tempo lane's */
const CAMERA_HEIGHT = 48;
/** A clip's height not given to its drawing (px): 1px off the lane's edges, its border, its
    16px header, 2px above and below the drawing (the styles below) */
const CLIP_CHROME = 24;
/** Most height a row of a clip's drawing takes (px): taller lanes leave room around it */
const MAX_ROW = 8;
/** Pointer travel (px) that turns a press on an empty lane into a box selection */
const BOX_THRESHOLD = 4;

/** A number of bars snapped to the beat */
const snap = (bars) => Math.round(bars / SNAP) * SNAP;

/**
 * @component The show's timeline (Timeline mode, beside the visualizer), laid out as Ableton's
 * arrangement on the chase editor's grid (`uk-timeline`): a lane per group with its chases as
 * clips, the transport, the playhead's position in the ruler's corner; above them the camera
 * lane (`timeline.camera.vue`), its shots sharing the clips' gestures. The lanes fill the height
 * (each at least `MIN_LANE`); a head's bottom border resizes its lane for the session (a
 * double-click fits it again). Clips are added from the add popup (a lane's **+**, or a
 * double-click on it); dragged (the whole selection), resized and trimmed up to their neighbours,
 * snapped to the beat; selected by a click (its chase opens below), Ctrl or Shift adding, or by a
 * box drawn over empty lanes; nudged with the arrow keys; deleted with a right-click or Delete;
 * duplicated with Ctrl+D
 */
export default {
  name: 'TimelineArrangement',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    TimelinePosition,
    TimelinePopupAdd,
    TimelinePopupTempo,
    TimelineTempo,
    TimelineMusic,
    TimelineCamera,
  },
  mixins: [keysMixin, liveMixin],
  data() {
    return {
      /**
       * The clips being dragged: { mode ('move', 'resize', 'trim'), to (a Map of each clip to
       * where it goes: start, length, offset) }
       */
      drag: null,
      /**
       * The box being drawn over empty lanes: { t0, t1 (ticks), y0, y1 (px from the top) }
       */
      marquee: null,
      /**
       * What the add popup places: the group id of a lane's chases, and where at first, in bars
       */
      adding: { groupId: null, at: 0 },
      /**
       * The tempo point selected (its id), or null: Delete deletes it
       */
      tempoSelected: null,
      /**
       * What the tempo popup edits: the point (null: a new one), where and what tempo at first
       */
      tempoEdit: { point: null, at: 0, bpm: 120 },
      /**
       * The tempo lane's height (px), for the session
       */
      tempoHeight: TEMPO_HEIGHT,
      /**
       * The tempo lane's scale held while a point is dragged, else null
       */
      tempoFrozen: null,
      /**
       * The camera lane's height (px), for the session
       */
      cameraHeight: CAMERA_HEIGHT,
      /**
       * The music lane being renamed (its id), the one files are dragged over, and where picked
       * files go ({ lane, at seconds })
       */
      renaming: null,
      dropping: null,
      picking: null,
      /**
       * The file being imported, shown on its lane until it is placed: { laneId, at seconds,
       * name, step ('reading', 'decoding', 'tempo'), left (files after it) }, else null
       */
      importing: null,
      /**
       * Lane heights set by hand (px), by group id, for the session; the others share the rest
       */
      heights: {},
      /**
       * Height under the ruler (px), followed with a ResizeObserver
       */
      viewHeight: 0,
      /**
       * Ticks in a bar, pixels per tick at zoom 0 (for the template)
       */
      PER_BAR,
      MIN_CELL,
      MAX_ZOOM,
      CLIP_GRID,
    };
  },
  computed: {
    /**
     * The show's timeline
     *
     * @type {Object}
     */
    timeline() {
      return this.$show.timeline;
    },
    /**
     * The selected clips
     *
     * @type {Array<Object>}
     */
    selected() {
      return this.$view.clips;
    },
    /**
     * The audio clips selected
     *
     * @type {Array<Object>}
     */
    selectedAudio() {
      return this.$view.audioClips;
    },
    /**
     * The camera's shots selected
     *
     * @type {Array<Object>}
     */
    selectedShots() {
      return this.$view.shots;
    },
    /**
     * Whether a shot can be added at the playhead (read live)
     *
     * @type {Boolean}
     */
    shotRoom() {
      return !!this.timeline.shotRoom(snap(this.live(this.timeline.position)));
    },
    /**
     * The camera lane's head: how many shots
     *
     * @type {String}
     */
    cameraSummary() {
      const n = this.timeline.shots.length;
      if (!n) return 'Empty';
      return `${n} shot${n === 1 ? '' : 's'}`;
    },
    /**
     * Bars shown: up to the last clip and room after it
     *
     * @type {Number}
     */
    length() {
      const shots = this.timeline.shots.reduce((max, s) => Math.max(max, s.end), 0);
      return Math.ceil(Math.max(this.timeline.end, shots)) + ROOM;
    },
    /**
     * The add popup's display state
     */
    addOpen: modal('timeline.add'),
    /**
     * The tempo popup's display state
     */
    tempoOpen: modal('timeline.tempo'),
    /**
     * The tempo lane's head: how many changes, else that it follows the show's BPM
     *
     * @type {String}
     */
    tempoSummary() {
      const n = this.timeline.tempos.length;
      if (!n) return "Follows the show's BPM";
      const { lo, hi } = this.tempoScale;
      return `${n === 1 ? '1 point' : `${n} points`} · ${lo}–${hi} BPM`;
    },
    /**
     * The tempo lane's BPM scale: fitted to its points, held while one is dragged
     *
     * @type {{lo: Number, hi: Number}}
     */
    tempoScale() {
      return this.tempoFrozen || fitScale(this.timeline.tempos, this.$show.bpm);
    },
    /**
     * The music lanes as drawn: the lane, its height, how many clips, whether it can go
     *
     * @type {Array<Object>}
     */
    musicLanes() {
      const { timeline } = this;
      const last = timeline.musicLanes.length < 2;
      return timeline.musicLanes.map((lane) => {
        const n = timeline.audioOf(lane.id).length;
        return {
          key: `m${lane.id}`,
          lane,
          height: this.laneHeights[`m${lane.id}`],
          summary: n ? `${n} clip${n === 1 ? '' : 's'}` : 'Drop audio files here',
          deletable: !n && !last,
        };
      });
    },
    /**
     * Height of the music lanes, above the group lanes (px)
     *
     * @type {Number}
     */
    musicHeight() {
      return this.musicLanes.reduce((sum, l) => sum + l.height, 0);
    },
    /**
     * What the add popup shows: a lane's chases
     *
     * @type {{title: String, items: Array<Object>, at: Number, empty: String}}
     */
    add() {
      const { groupId, at } = this.adding;
      const lane = this.lanes.find((l) => l.group.id === groupId);
      if (!lane) return { title: '', items: [], at };
      return {
        title: `Add a chase of ${lane.group.name}`,
        items: lane.chases,
        at,
        empty: 'This group has no chase',
      };
    },
    /**
     * Each lane's height (px), by group id: set by hand, else a share of what the others leave
     * (the last lane taking the rounding), at least `MIN_LANE`
     *
     * @type {Object}
     */
    laneHeights() {
      // Music lanes (keyed m<id>), then groups
      const ids = [...this.timeline.musicLanes.map((l) => `m${l.id}`),
        ...this.$show.groupPool.groups.map((g) => g.id)];
      const free = ids.filter((id) => !this.heights[id]);
      const taken = ids.reduce((sum, id) => sum + (this.heights[id] || 0), 0);
      // Under the tempo lane and its border, and the camera lane
      const left = Math.max(0, this.viewHeight - this.tempoHeight - 1 - this.cameraHeight - taken);
      const share = free.length ? Math.floor(left / free.length) : 0;
      const out = {};
      ids.forEach((id) => {
        out[id] = this.heights[id] || Math.max(MIN_LANE, share);
      });
      if (free.length && share >= MIN_LANE) {
        out[free[free.length - 1]] += left - share * free.length;
      }
      return out;
    },
    /**
     * Each placed chase's sequence drawn small, by its permanent id: its length and lanes in
     * ticks, its items as rects (a row per lane holding items, in the Sequence's family order).
     * Recomputed on edits, so every clip of a chase redraws
     *
     * @type {Object}
     */
    contents() {
      const byUid = {};
      this.timeline.clips.forEach((clip) => {
        const chase = this.timeline.chaseOf(clip);
        if (!chase || byUid[chase.uid]) return;
        const lanes = chase.cues.filter((lane) => lane.items.length)
          .sort((a, b) => (familyIndex(a.cue.family) - familyIndex(b.cue.family))
            || (a.cue.id - b.cue.id));
        const rects = [];
        lanes.forEach((lane, y) => {
          lane.items.forEach((item) => {
            rects.push({ x: item.tick, w: item.length, y });
          });
        });
        byUid[chase.uid] = {
          ticks: chase.duration * chase.barSubDiv,
          perBar: chase.barSubDiv,
          lanes: Math.max(1, lanes.length),
          rects,
        };
      });
      return byUid;
    },
    /**
     * A lane per group: its height, its chases (for the add popup) and its clips as drawn (the
     * ones dragged where they go)
     *
     * @type {Array<Object>}
     */
    lanes() {
      const { timeline } = this;
      const selected = new Set(this.$view.clipIds);
      const current = this.$view.clip;
      const moving = this.drag ? this.drag.to : null;
      return this.$show.groupPool.groups.map((group) => {
        const height = this.laneHeights[group.id];
        const clips = timeline.clipsOf(group.id);
        const body = Math.max(0, height - CLIP_CHROME);
        return {
          group,
          height,
          active: !!current && current.groupId === group.id,
          summary: clips.length ? `${clips.length} clip${clips.length === 1 ? '' : 's'}` : 'Empty',
          chases: group.chasePool.chases.map((chase, index) => ({
            id: index,
            name: chase.name,
            more: `${chase.duration} bar${chase.duration === 1 ? '' : 's'}`,
            color: chaseColour(this.$show, chase, group) || group.color,
            chase,
          })),
          clips: clips.map((clip) => {
            const chase = timeline.chaseOf(clip);
            const at = (moving && moving.get(clip)) || clip;
            const content = this.contents[chase.uid];
            const ticks = at.length * content.perBar;
            const row = Math.min(MAX_ROW, body / content.lanes);
            return {
              id: clip.id,
              clip,
              name: chase.name,
              selected: selected.has(clip.id),
              title: `${chase.name}: bar ${at.start + 1}, ${at.length} bar${at.length === 1 ? '' : 's'}`
                + `${at.length > chase.duration ? ' (loops)' : ''}`,
              start: at.start,
              length: at.length,
              color: chaseColour(this.$show, chase, group) || group.color,
              content,
              ticks,
              offsetTicks: at.offset * content.perBar,
              band: { row, top: (body - row * content.lanes) / 2, height: row * content.lanes },
              marks: this.marksOf(at.offset, at.length, chase.duration, content.perBar),
            };
          }),
        };
      });
    },
  },
  mounted() {
    const el = this.$refs.grid.$el;
    this.observer = new ResizeObserver(() => {
      this.viewHeight = Math.max(0, el.clientHeight - RULER);
    });
    this.observer.observe(el);
  },
  beforeUnmount() {
    if (this.session) this.session();
    if (this.observer) this.observer.disconnect();
  },
  methods: {
    /**
     * The playhead in ticks (read each frame by the timeline's playhead: where the music heard is
     * at that moment while it plays)
     *
     * @public
     * @returns {Number}
     */
    playheadTick() {
      return this.timeline.positionNow() * PER_BAR;
    },
    /**
     * A clip's place and colour
     *
     * @public
     * @param {Object} clip as drawn
     * @param {Number} cell pixels per tick
     * @returns {Object} css
     */
    // eslint-disable-next-line class-methods-use-this
    clipStyle(clip, cell) {
      return {
        left: `${clip.start * PER_BAR * cell}px`,
        width: `${clip.length * PER_BAR * cell - 1}px`,
        '--clip': clip.color,
      };
    },
    /**
     * A clip drawing's pattern transform: its chase's ticks to pixels, its rows into its band
     *
     * @public
     * @param {Object} clip as drawn
     * @param {Number} cell pixels per tick (the arrangement's)
     * @returns {String}
     */
    // eslint-disable-next-line class-methods-use-this
    patternOf(clip, cell) {
      const x = (cell * PER_BAR) / clip.content.perBar;
      return `translate(0 ${clip.band.top}) scale(${x} ${clip.band.row})`;
    },
    /**
     * Where a clip's chase starts again, in the chase's ticks from the clip's start
     *
     * @public
     * @param {Number} offset the clip's, in bars
     * @param {Number} length the clip's, in bars
     * @param {Number} duration its chase's, in bars
     * @param {Number} perBar the chase's ticks in a bar
     * @returns {Array<Number>}
     */
    // eslint-disable-next-line class-methods-use-this
    marksOf(offset, length, duration, perBar) {
      const marks = [];
      let t = duration - (offset % duration);
      while (t < length - 1e-6 && marks.length < MAX_MARKS) {
        marks.push(t * perBar);
        t += duration;
      }
      return marks;
    },
    /**
     * A lane resized from its head's border (null: back to sharing the height)
     *
     * @public
     * @param {Object} lane
     * @param {?Number} height px
     */
    resizeLane(lane, height) {
      const key = lane.key || lane.group.id;
      const heights = { ...this.heights };
      if (height === null) delete heights[key];
      else heights[key] = Math.max(MIN_LANE, Math.round(height));
      this.heights = heights;
    },
    /**
     * The beat under a position in ticks, in seconds through the tempo lane
     *
     * @public
     * @param {Number} tick
     * @returns {Number}
     */
    beatAt(tick) {
      return this.timeline.secondsAt(Math.floor(tick / (PER_BAR * SNAP)) * SNAP);
    },
    /**
     * Adds a music lane (one undo step)
     *
     * @public
     */
    addMusicLane() {
      History.step('Add Music Lane', () => this.timeline.addMusicLane());
      this.afterEdit();
    },
    /**
     * Renames a music lane (one undo step)
     *
     * @public
     * @param {Object} lane
     * @param {String} name
     */
    renameMusicLane(lane, name) {
      this.renaming = null;
      if (!name.trim() || name.trim() === lane.name) return;
      History.step('Rename Music Lane', () => { lane.name = name; });
      this.afterEdit();
    },
    /**
     * Deletes an empty music lane (one undo step)
     *
     * @public
     * @param {Object} lane
     */
    deleteMusicLane(lane) {
      History.step('Delete Music Lane', () => this.timeline.deleteMusicLane(lane));
      this.afterEdit();
    },
    /**
     * Opens the file picker for a music lane: the files go at a time (the playhead by default)
     *
     * @public
     * @param {Object} lane
     * @param {Number} [at] seconds
     */
    pickAudio(lane, at = this.timeline.secondsAt(snap(this.timeline.position))) {
      this.picking = { lane, at };
      this.$refs.audioFiles.value = '';
      this.$refs.audioFiles.click();
    },
    /**
     * Files picked: added where the picker was opened for
     *
     * @public
     * @param {Event} e
     */
    pickedAudio(e) {
      const files = [...e.target.files];
      if (this.picking && files.length) this.importAudio(files, this.picking.lane, this.picking.at);
      this.picking = null;
    },
    /**
     * Files dropped on a music lane: added at the beat under the pointer
     *
     * @public
     * @param {DragEvent} e
     * @param {Object} lane
     * @param {Function} tickAt the timeline's pointer position in ticks
     */
    dropAudio(e, lane, tickAt) {
      this.dropping = null;
      const files = [...(e.dataTransfer?.files || [])];
      if (files.length) this.importAudio(files, lane, this.beatAt(tickAt(e.clientX)));
    },
    /**
     * Keeps files in the device's audio store and places them one after the other on a lane
     * (one undo step each), each shown on the lane while it is read; a file that isn't audio is
     * reported by name
     *
     * @public
     * @async
     * @param {Array<File>} files
     * @param {Object} lane
     * @param {Number} at seconds
     */
    async importAudio(files, lane, at) {
      let start = at;
      const added = [];
      // eslint-disable-next-line no-restricted-syntax
      for (const [i, file] of files.entries()) {
        this.importing = {
          laneId: lane.id, at: start, name: file.name, step: 'reading', left: files.length - i - 1,
        };
        try {
          // eslint-disable-next-line no-await-in-loop
          const info = await AudioStore.import(file, file.name, (step) => {
            this.importing.step = step;
          });
          const from = start;
          const clip = History.step('Add Audio Clip', () => this.timeline.addAudio(lane, info, from));
          if (clip) {
            added.push(clip.id);
            start = clip.end;
          }
        } catch (err) {
          EventBus.emit('app_error', err);
        }
      }
      this.importing = null;
      if (added.length) this.selectClips(added);
      this.afterEdit();
    },
    /**
     * An audio clip pressed: selects it (Ctrl or Shift adds or takes it out)
     *
     * @public
     * @param {Number} id
     * @param {Boolean} additive
     */
    selectAudio(id, additive) {
      this.$el.focus({ preventScroll: true });
      if (additive) {
        const ids = new Set(this.$view.clipIds);
        if (ids.has(id)) ids.delete(id); else ids.add(id);
        this.selectClips([...ids], ids.has(id) ? id : null);
      } else if (!this.$view.clipIds.includes(id)) {
        this.selectClips([id]);
      } else {
        this.$view.selectClips(this.$view.clipIds, id);
      }
    },
    /**
     * Opens the add popup: a lane's chases, at the beat double-clicked, else at the playhead
     *
     * @public
     * @param {Object} lane
     * @param {Number} [tick] where, in ticks (none: the playhead)
     */
    openAdd(lane, tick) {
      const at = tick === undefined ? snap(this.timeline.position)
        : Math.floor(tick / (PER_BAR * SNAP)) * SNAP;
      this.adding = { groupId: lane.group.id, at };
      this.addOpen = true;
    },
    /**
     * The add popup's OK: places its chase
     *
     * @public
     * @param {{id: Number, at: Number}} picked the chase's id, where in bars
     */
    placeAdded({ id, at }) {
      const lane = this.lanes.find((l) => l.group.id === this.adding.groupId);
      if (lane) this.placeChase(lane, id, at);
    },
    /**
     * Selects clips
     *
     * @public
     * @param {Array<Number>} ids
     * @param {?Number} [last] the one clicked
     */
    selectClips(ids, last) {
      this.tempoSelected = null;
      this.$view.selectClips(ids, last);
    },
    /**
     * Selects a tempo point (null: none); the clips' selection clears
     *
     * @public
     * @param {?Number} id
     */
    selectTempo(id) {
      this.$el.focus({ preventScroll: true });
      if (id !== null) this.$view.selectClips([]);
      this.tempoSelected = id;
    },
    /**
     * Resizes the tempo lane for the session (null: back to its height at first)
     *
     * @public
     * @param {?Number} height px
     */
    resizeTempo(height) {
      this.tempoHeight = height === null ? TEMPO_HEIGHT : Math.max(MIN_TEMPO, Math.round(height));
    },
    /**
     * Resizes the camera lane for the session (null: back to its height at first)
     *
     * @public
     * @param {?Number} height px
     */
    resizeCamera(height) {
      this.cameraHeight = height === null ? CAMERA_HEIGHT
        : Math.max(MIN_TEMPO, Math.round(height));
    },
    /**
     * The beat a position in ticks is in, in bars
     *
     * @public
     * @param {Number} tick
     * @returns {Number}
     */
    beatUnder(tick) {
      return Math.floor(tick / (PER_BAR * SNAP)) * SNAP;
    },
    /**
     * Follow pressed: on, the 3D view takes the lane's view at the playhead
     *
     * @public
     * @param {Boolean} on
     */
    setFollow(on) {
      this.$view.setFollow(on);
      if (on) this.$show.visualizerHandle?.goToLane();
    },
    /**
     * Adds a shot of the view on screen (at the playhead by default) and selects it; the camera
     * follows the lane again from there. One undo step
     *
     * @public
     * @param {Number} [at] in bars
     */
    addShot(at = snap(this.timeline.position)) {
      const visualizer = this.$show.visualizerHandle;
      if (!visualizer || !this.timeline.shotRoom(at)) return;
      const view = visualizer.currentView();
      const shot = History.step('Add Shot', () => this.timeline.placeShot(view, at));
      this.$el.focus({ preventScroll: true });
      this.selectClips([shot.id]);
      this.$view.setFollow(true);
      this.afterEdit();
    },
    /**
     * Deletes a shot (a right-click; one undo step)
     *
     * @public
     * @param {Object} shot
     */
    deleteShot(shot) {
      History.step('Delete Shot', () => this.timeline.deleteShot(shot));
      this.afterEdit();
    },
    /**
     * Opens the tempo popup for a new point: at a beat (the playhead's by default), with the
     * tempo there
     *
     * @public
     * @param {Number} [at] in bars
     */
    openTempo(at = snap(this.timeline.position)) {
      this.tempoEdit = { point: null, at, bpm: Math.round(this.timeline.bpmAt(at) * 10) / 10 };
      this.tempoOpen = true;
    },
    /**
     * Opens the tempo popup on a point (a double-click on it)
     *
     * @public
     * @param {Object} point
     */
    editTempo(point) {
      this.selectTempo(point.id);
      this.tempoEdit = { point, at: point.at, bpm: point.bpm };
      this.tempoOpen = true;
    },
    /**
     * The tempo popup's OK: edits its point (kept between its neighbours), or adds one (one undo
     * step)
     *
     * @public
     * @param {{at: Number, bpm: Number}} to
     */
    submitTempo(to) {
      const { point } = this.tempoEdit;
      if (point) {
        History.step('Edit Tempo Point', () => this.timeline.setTempo(point, to));
      } else {
        const added = History.step('Add Tempo Point', () => this.timeline.addTempo(to));
        this.selectTempo(added.id);
      }
      this.afterEdit();
    },
    /**
     * The ruler pressed or the playhead dragged: the playhead goes there, snapped to the beat
     *
     * @public
     * @param {Number} tick
     */
    seek(tick) {
      this.timeline.seek(snap(tick / PER_BAR));
      this.$liveTicker.bump();
    },
    /**
     * The clips sharing a clip's lane, itself included
     *
     * @param {Object} clip a chase clip or a shot
     * @returns {Array<Object>}
     */
    laneOf(clip) {
      return clip instanceof CameraShot ? this.timeline.shots
        : this.timeline.clipsOf(clip.groupId);
    },
    /**
     * A lane's other clips, as the gestures read them
     *
     * @param {Object} clip
     * @returns {{items: Array<Object>, self: Object}}
     */
    laneItems(clip) {
      const items = this.laneOf(clip)
        .map((c) => ({ tick: c.start, length: c.length, clip: c }));
      return { items, self: items.find((i) => i.clip === clip) };
    },
    /**
     * Whether clips moved together by `d` bars stay on the timeline and off their lanes' other
     * clips
     *
     * @public
     * @param {Array<Object>} clips
     * @param {Number} d bars
     * @returns {Boolean}
     */
    fits(clips, d) {
      const moving = new Set(clips);
      return clips.every((c) => {
        const start = c.start + d;
        if (start < 0) return false;
        return this.laneOf(c).every((o) => moving.has(o)
          || start >= o.start + o.length - 1e-6 || start + c.length <= o.start + 1e-6);
      });
    },
    /**
     * Moves clips together by `d` bars (one undo step), audio clips through the tempo lane
     *
     * @public
     * @param {Array<Object>} clips chase clips
     * @param {Number} d bars
     * @param {String} label the undo step's
     * @param {Array<Object>} [audio] audio clips
     */
    moveClips(clips, d, label, audio = []) {
      if (!d || (!clips.length && !audio.length)) return;
      const { timeline } = this;
      History.step(label, () => {
        clips.forEach((c) => timeline.setClip(c, { start: c.start + d }));
        audio.forEach((c) => {
          timeline.setAudio(c, { start: timeline.secondsAt(timeline.positionAt(c.start) + d) });
        });
      });
      this.afterEdit();
    },
    /**
     * Whether audio clips moved together by `d` bars stay after the timeline's start and off the
     * other clips of their lanes
     *
     * @public
     * @param {Array<Object>} clips
     * @param {Number} d bars
     * @returns {Boolean}
     */
    audioFits(clips, d) {
      const { timeline } = this;
      const ids = new Set(clips.map((c) => c.id));
      return clips.every((c) => {
        const at = timeline.positionAt(c.start) + d;
        if (at < -1e-9) return false;
        const start = timeline.secondsAt(at);
        const end = start + c.length;
        return timeline.audioOf(c.laneId).every((o) => ids.has(o.id)
          || start >= o.end - 1e-6 || end <= o.start + 1e-6);
      });
    },
    /**
     * A clip pressed: selects it (Ctrl or Shift adds or takes it out), then moves the selection,
     * resizes it from its right edge or trims it from its left one (its end stays, its chase
     * starts further on), while the button is held; one undo step on release
     *
     * @public
     * @param {MouseEvent} e
     * @param {Object} row the clip as drawn
     * @param {String} mode 'move', 'resize' or 'trim'
     * @param {Number} cell pixels per tick
     */
    grab(e, row, mode, cell) {
      if (e.button !== 0) return;
      const { clip } = row;
      this.$el.focus({ preventScroll: true });
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        const ids = new Set(this.$view.clipIds);
        if (ids.has(clip.id)) ids.delete(clip.id); else ids.add(clip.id);
        this.selectClips([...ids], ids.has(clip.id) ? clip.id : null);
        return;
      }
      if (!this.$view.clipIds.includes(clip.id)) this.selectClips([clip.id]);
      else this.$view.selectClips(this.$view.clipIds, clip.id);
      const x0 = e.clientX;
      // The grid's finest ticks at this zoom: the edge dragged lands on one (Alt: free)
      const step = snapStep(cell * PER_BAR, CLIP_GRID);
      const travel = (ev, edge) => {
        const at = edge + (ev.clientX - x0) / (cell * PER_BAR);
        return (ev.altKey ? at : Math.round(at / step) * step) - edge;
      };
      this.$utils.setCapture(e.currentTarget, mode === 'move' ? 'grabbing' : 'col-resize');
      const group = mode === 'move' ? [...this.selected, ...this.selectedShots] : [clip];
      if (group.length > 1) {
        this.grabMany(group, (ev) => travel(ev, clip.start), step);
        return;
      }
      const from = { start: clip.start, length: clip.length, offset: clip.offset };
      const { items, self } = this.laneItems(clip);
      const end = from.start + from.length;
      // A shot has no offset: its view stays
      const { duration } = clip instanceof CameraShot ? {} : this.timeline.chaseOf(clip);
      // Trimming: the start goes no further back than the clip before
      const before = items.filter((i) => i !== self && i.tick < from.start)
        .reduce((max, i) => Math.max(max, i.tick + i.length), 0);
      this.drag = { mode, to: new Map([[clip, { ...from }]]) };
      this.session = pointerSession((ev) => {
        if (!this.drag) return;
        let to;
        if (mode === 'move') {
          const d = travel(ev, from.start);
          to = { ...from, start: positionFor(from.start + d, from.length, self, items) };
        } else if (mode === 'trim') {
          const d = travel(ev, from.start);
          const start = Math.min(end - MIN_CLIP_LENGTH, Math.max(before, from.start + d));
          const offset = duration === undefined ? undefined
            : (((from.offset + start - from.start) % duration) + duration) % duration;
          to = { start, length: end - start, offset };
        } else {
          const d = travel(ev, end);
          const room = lengthFor(Math.max(MIN_CLIP_LENGTH, from.length + d), self, items);
          to = { ...from, length: room >= MIN_CLIP_LENGTH ? room : from.length };
        }
        this.drag = { mode, to: new Map([[clip, to]]) };
      }, () => this.drop());
    },
    /**
     * Several selected clips dragged: they move together, as far as the first one stopped by a
     * neighbour or the timeline's start allows
     *
     * @public
     * @param {Array<Object>} clips
     * @param {Function} bars the pointer's travel in bars, snapped
     * @param {Number} step the grid's step (bars): how far they go at a time when blocked
     */
    grabMany(clips, bars, step) {
      let at = 0;
      const place = () => new Map(clips.map((c) => [c, {
        start: c.start + at, length: c.length, offset: c.offset,
      }]));
      this.drag = { mode: 'move', to: place() };
      this.session = pointerSession((ev) => {
        if (!this.drag) return;
        const d = bars(ev);
        if (this.fits(clips, d)) at = d;
        else {
          // Blocked: as far towards it as they fit, a step at a time
          const dir = Math.sign(d - at);
          for (let n = 0; n < MAX_STEPS && dir * (d - at) >= step - 1e-9; n++) {
            if (!this.fits(clips, at + dir * step)) break;
            at += dir * step;
          }
        }
        this.drag = { mode: 'move', to: place() };
      }, () => this.drop());
    },
    /**
     * The button let go: the clips go where they were dragged (one undo step)
     *
     * @public
     */
    drop() {
      const { drag } = this;
      this.session = null;
      this.drag = null;
      if (!drag) return;
      const changed = [...drag.to].filter(([c, to]) => c.start !== to.start
        || c.length !== to.length || c.offset !== to.offset);
      if (!changed.length) return;
      const many = changed.length > 1;
      const kind = !many && changed[0][0] instanceof CameraShot ? 'Shot' : 'Clip';
      const labels = {
        move: many ? 'Move Clips' : `Move ${kind}`, resize: `Resize ${kind}`, trim: `Trim ${kind}`,
      };
      History.step(labels[drag.mode], () => {
        changed.forEach(([c, to]) => this.timeline.setClip(c, to));
      });
      this.afterEdit();
    },
    /**
     * An empty part of a lane pressed: clears the selection (Ctrl or Shift keep it), then a drag
     * draws a box selecting the clips it touches
     *
     * @public
     * @param {MouseEvent} e
     * @param {Function} tickAt the timeline's pointer position in ticks
     */
    pressLane(e, tickAt) {
      if (e.button !== 0) return;
      this.$el.focus({ preventScroll: true });
      const rows = e.currentTarget.parentElement;
      const keep = e.ctrlKey || e.metaKey || e.shiftKey;
      const base = keep ? [...this.$view.clipIds] : [];
      if (!keep) this.selectClips([]);
      const { clientX: x0, clientY: y0 } = e;
      const t0 = tickAt(x0);
      const top0 = y0 - rows.getBoundingClientRect().top;
      let picked = base.join();
      this.session = pointerSession((ev) => {
        const travel = Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0);
        if (!this.marquee && travel < BOX_THRESHOLD) return;
        const t1 = tickAt(ev.clientX);
        const top1 = ev.clientY - rows.getBoundingClientRect().top;
        const box = {
          t0: Math.min(t0, t1),
          t1: Math.max(t0, t1),
          y0: Math.min(top0, top1),
          y1: Math.max(top0, top1),
        };
        this.marquee = box;
        const ids = new Set(base);
        let y = this.cameraHeight + this.musicHeight;
        this.lanes.forEach((lane) => {
          if (y + lane.height > box.y0 && y < box.y1) {
            lane.clips.forEach((c) => {
              const start = c.start * PER_BAR;
              if (start + c.length * PER_BAR > box.t0 && start < box.t1) ids.add(c.id);
            });
          }
          y += lane.height;
        });
        const list = [...ids];
        if (list.join() !== picked) {
          picked = list.join();
          this.selectClips(list);
        }
      }, () => {
        this.session = null;
        this.marquee = null;
      });
    },
    /**
     * The box's place over the lanes
     *
     * @public
     * @param {Number} cell pixels per tick
     * @returns {Object} css
     */
    marqueeStyle(cell) {
      const box = this.marquee;
      return {
        left: `${box.t0 * cell}px`,
        width: `${(box.t1 - box.t0) * cell}px`,
        top: `${box.y0}px`,
        height: `${box.y1 - box.y0}px`,
      };
    },
    /**
     * Places a lane's chase, one pass long up to the next clip (one undo step)
     *
     * @public
     * @param {Object} lane
     * @param {Number} index the chase's index in its group
     * @param {Number} start where, in bars
     */
    placeChase(lane, index, start) {
      const item = lane.chases[index];
      if (!item) return;
      const clip = History.step('Add Clip', () => this.timeline.place(lane.group, item.chase, start));
      if (clip) this.selectClips([clip.id]);
      this.afterEdit();
    },
    /**
     * Deletes a clip (a right-click; one undo step)
     *
     * @public
     * @param {Object} clip
     */
    deleteClip(clip) {
      History.step('Delete Clip', () => this.timeline.deleteClip(clip));
      this.afterEdit();
    },
    /**
     * Duplicates the selected clips, each right after itself (one undo step)
     *
     * @public
     */
    duplicateSelected() {
      const clips = this.selected;
      const audio = this.selectedAudio;
      const shots = this.selectedShots;
      const count = clips.length + audio.length + shots.length;
      if (!count) return;
      const label = count > 1 ? 'Duplicate Clips' : `Duplicate ${shots.length ? 'Shot' : 'Clip'}`;
      const copies = History.step(label, () => [
        ...clips.map((c) => this.timeline.duplicate(c)),
        ...audio.map((c) => this.timeline.duplicateAudio(c)),
        ...shots.map((c) => this.timeline.duplicateShot(c)),
      ]).filter(Boolean);
      this.selectClips(copies.map((c) => c.id));
      this.afterEdit();
    },
    /**
     * Deletes the selected clips (one undo step)
     *
     * @public
     */
    deleteSelected() {
      const clips = this.selected;
      const audio = this.selectedAudio;
      const shots = this.selectedShots;
      const count = clips.length + audio.length + shots.length;
      if (!count) return;
      const label = count > 1 ? 'Delete Clips' : `Delete ${shots.length ? 'Shot' : 'Clip'}`;
      History.step(label, () => {
        clips.forEach((c) => this.timeline.deleteClip(c));
        audio.forEach((c) => this.timeline.deleteAudio(c));
        shots.forEach((c) => this.timeline.deleteShot(c));
      });
      this.selectClips([]);
      this.afterEdit();
    },
    /**
     * After an edit: the playing timeline places its lanes again (the unsaved marker is the
     * toolbar's, once the gesture settles: comparing the show here would serialise it twice)
     *
     * @public
     */
    afterEdit() {
      if (this.timeline.playing) this.timeline.seek(this.timeline.position);
      this.$liveTicker.bump();
    },
    /**
     * Keys while the arrangement has the focus: Ctrl+A selects every clip (audio clips and shots
     * too); with clips selected, Delete deletes them, Ctrl+D duplicates them, Left and Right nudge
     * them a beat (with Shift a bar), Escape clears the selection
     *
     * @public
     * @param {KeyboardEvent} e
     * @returns {Boolean} whether it handled the key
     */
    handleKeys(e) {
      if (this.tempoSelected !== null) {
        const point = this.timeline.tempos.find((t) => t.id === this.tempoSelected);
        if (point && (e.key === 'Delete' || e.key === 'Backspace')) {
          History.step('Delete Tempo Point', () => this.timeline.deleteTempo(point));
          this.tempoSelected = null;
          this.afterEdit();
          return true;
        }
        if (e.key === 'Escape') {
          this.tempoSelected = null;
          return true;
        }
      }
      if (matchShortcut(e, 'Ctrl+A')) {
        this.selectClips([
          ...this.timeline.clips, ...this.timeline.audioClips, ...this.timeline.shots,
        ].map((c) => c.id));
        return true;
      }
      if (!this.selected.length && !this.selectedAudio.length
        && !this.selectedShots.length) {
        return false;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        this.deleteSelected();
        return true;
      }
      if (matchShortcut(e, 'Ctrl+D')) {
        this.duplicateSelected();
        return true;
      }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.ctrlKey && !e.metaKey) {
        const d = (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : SNAP);
        const clips = [...this.selected, ...this.selectedShots];
        const audio = this.selectedAudio;
        if (this.fits(clips, d) && this.audioFits(audio, d)) {
          const many = clips.length + audio.length > 1;
          const one = this.selectedShots.length ? 'Nudge Shot' : 'Nudge Clip';
          this.moveClips(clips, d, many ? 'Nudge Clips' : one, audio);
        }
        return true;
      }
      if (e.key === 'Escape') {
        this.selectClips([]);
        return true;
      }
      return false;
    },
  },
};
</script>

<style scoped src="./timeline.clip.css"></style>
<style scoped>
/* The console's place (Timeline mode), beside the visualizer */
.arrangement {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background: var(--primary-light);
  border-right: var(--border-width) solid var(--primary-dark);
  outline: none;
}
.arrangement_header {
  display: flex;
  align-items: center;
  gap: var(--space-6);
  flex: none;
  height: var(--header-height);
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.arrangement_grid {
  flex: 1;
  min-height: 0;
}
/* A lane's head: its group's colour along its left edge, as a Sequence lane's family; its name
   and add button on top, its clip count below */
.arrangement_head {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  flex: none;
  padding: var(--space-3) var(--space-3) 0 var(--space-5);
  box-sizing: border-box;
  overflow: hidden;
  border-bottom: 1px solid var(--primary-dark); /* part of the lane's pitch */
  background: var(--primary-light);
  box-shadow: inset 3px 0 0 var(--group);
}
/* A music lane's head: a neutral edge (audio has no group colour) */
.arrangement_head.music {
  --group: var(--secondary-light);
}
.arrangement_head_rename {
  flex: 1;
  min-width: 0;
}
/* Files dragged over a music lane */
.arrangement_lane.music.dropping {
  box-shadow: inset 0 0 0 1px var(--secondary-lighter);
}
.arrangement_files {
  display: none;
}
/* The camera lane's head: neutral too, its shots each have a colour */
.arrangement_head.camera {
  --group: var(--secondary-light);
}
/* The tempo lane's head: the BPM pulse's colour */
.arrangement_tempo_head {
  display: flex;
  flex-direction: column;
  flex: 1;
}
.arrangement_head.tempo {
  border-bottom: 0;
  box-shadow: inset 3px 0 0 var(--accent-sea-green);
}
/* The lane of the clip open below */
.arrangement_head.active {
  background:
    linear-gradient(var(--secondary-darker), var(--secondary-darker)),
    var(--primary-light);
}
.arrangement_head_top {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.arrangement_head_name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: roboto-medium;
}
/* As a cue pool row's value line */
.arrangement_head_more {
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
  white-space: nowrap;
}
.arrangement_add {
  flex: none;
}
.arrangement_lane {
  flex: none;
}
.arrangement_clip_body {
  position: relative;
  flex: 1;
  min-height: 0;
  pointer-events: none;
}
.arrangement_clip_svg {
  position: absolute;
  top: var(--space-1); /* part of CLIP_CHROME */
  left: 0;
  width: 100%;
  height: calc(100% - var(--space-2));
}
.arrangement_clip_item {
  fill: color-mix(in srgb, var(--clip) 45%, var(--secondary-lighter));
}
/* Where the chase starts again (a clip longer than it loops it): a line down the body, a notch
   cut in the header */
.arrangement_clip_mark {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: color-mix(in srgb, var(--clip) 25%, var(--primary-light));
}
.arrangement_clip_notch {
  position: absolute;
  bottom: 0;
  width: 0;
  height: 0;
  margin-left: -4px; /* centred on the loop */
  border: 4px solid transparent;
  border-bottom-color: color-mix(in srgb, var(--clip) 10%, var(--primary-light));
  pointer-events: none;
}
/* The box selection, as the visualizer's */
.arrangement_marquee {
  position: absolute;
  z-index: 6;
  box-sizing: border-box;
  border: 1px solid var(--accent-blue);
  background: color-mix(in srgb, var(--accent-blue) 12%, transparent);
  pointer-events: none;
}
</style>
