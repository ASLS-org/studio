<template>
  <div
    class="console_widget"
    :class="{
      lit,
      waiting,
      covered,
      fading: fade !== null,
      rising: fade !== null && lit,
      falling: fade !== null && !lit,
      unbound: !target,
      selected,
      locked,
      pressed,
      [widget.kind]: true,
    }"
    :style="{ '--widget-color': color }"
    :title="title"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @wheel="wheel"
    @dblclick="reset"
    @contextmenu="open"
  >
    <!-- Its face: a button's hole, else the tile itself -->
    <div class="console_widget_face">
      <!-- What it holds: a button's keycap (skirt, top surface, and everything on it, dropping
           into the hole together when pushed) -->
      <div class="console_widget_cap">
        <!-- Its text, one line each (cut text scrolls on hover): where its target is, then its
             name -->
        <div class="console_widget_text">
          <div
            v-if="context"
            class="console_widget_context_row"
          >
            <p class="console_widget_context">
              {{ context }}
            </p>
            <span
              v-if="widget.kind !== 'button' && preview.icon"
              class="console_widget_icon"
              :class="maskClass(preview.icon)"
            />
          </div>
          <div class="console_widget_label_row">
            <!-- A button's tiny preview of what it drives: a cue's picture, a chase's colour,
                 else an icon (nothing when none fits) -->
            <template v-if="widget.kind === 'button' && hasPreview">
              <uk-cue-picture
                v-if="preview.picture"
                class="console_widget_picture"
                :picture="preview.picture"
                small
              />
              <span
                v-else-if="preview.swatch"
                class="console_widget_swatch"
                :style="{ background: preview.swatch }"
              />
              <span
                v-else
                class="console_widget_icon"
                :class="maskClass(preview.icon)"
              />
            </template>
            <h4 class="console_widget_label">
              {{ label }}
            </h4>
          </div>
        </div>
        <uk-fader
          v-if="widget.kind === 'fader' && target"
          class="console_widget_fader"
          :model-value="level"
          :min="target.min"
          :max="target.max"
          :color="color"
        />
        <uk-knob
          v-if="widget.kind === 'knob' && target"
          class="console_widget_knob"
          label=""
          :disabled="false"
          :model-value="level"
          :min="target.min"
          :max="target.max"
          :color="color"
        />
        <!-- A button's LED, as a keyboard's Caps Lock: green while its target is live, blinking
             while it waits to start (a chase's Quantize); amber rising while its cue fades in,
             red dimming while it fades out -->
        <span
          v-if="widget.kind === 'button'"
          class="console_widget_led"
          :style="fade !== null ? { '--led-level': `${ledLevel}%` } : null"
        />
        <!-- A level's value; on a button, what it plays (SCENE, EFFECT, CHASE, ROW) and HOLD
             when it acts while held, as a keycap's legend -->
        <p
          v-if="legend"
          class="console_widget_line"
        >
          <span
            v-if="legend.type"
            :class="{ console_widget_legend_type: legend.hold }"
          >{{ legend.type }}</span>
          <span
            v-if="legend.type && legend.hold"
            class="console_widget_legend_type"
          > · </span>
          <span v-if="legend.hold">Hold</span>
        </p>
        <p
          v-else-if="line"
          class="console_widget_line"
        >
          {{ line }}
        </p>
      </div>
    </div>
    <!-- Unlocked, under the pointer: a bar along its top edge moves it (a click opens its
         settings), its delete icon deletes it (Undo brings it back); the corner resizes it -->
    <template v-if="!locked">
      <div
        class="console_widget_bar"
        title="Drag to move, click for its settings"
        @pointerdown="handle"
      >
        <span
          class="console_widget_grip"
          :class="maskClass('drag')"
        />
        <span
          class="console_widget_delete"
          :class="maskClass('trash')"
          title="Delete this widget"
          @pointerdown.stop
          @click.stop="$emit('delete')"
        />
      </div>
      <div
        class="console_widget_corner"
        @pointerdown.stop="$emit('resize', $event)"
      />
    </template>
  </div>
</template>

<script>
import live from '@/views/mixins/live.mixin';
import Targets from '@/models/DMX/targets';
import { WIDGET_KINDS, BUTTON_MODES } from '@/models/DMX/console.model';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import { contextOf, coverText, typeOf } from '@/views/utils/target.tree';
import { itemOf, previewOf } from '@/views/utils/target.preview';

/** A widget's colour when its target has none (Master rows, the masters, the clock) */
const NEUTRAL = 'var(--secondary-lighter)';

/** Pointer travel (px) that sweeps a knob's whole range; a fader's is its own height */
const KNOB_SWEEP = 160;
/**
 * A fading LED's least share of its colour, in percent: visibly on from the press to the fade's
 * end
 *
 * @constant {Number} LED_FLOOR
 */
const LED_FLOOR = 20;

/**
 * @component A console widget: a button, fader or knob bound to a control target. A button is a
 * cap like a knob's face: its rim lights in the widget's colour (its face tinted) while the target
 * is live, and it darkens while held. A fader or a knob is set by
 * dragging anywhere on it, up and down, or with the wheel. Unlocked, its grip moves it (a click on
 * the grip or a right click opens its settings), its corner resizes it and its delete icon
 * deletes it; it still plays.
 */
export default {
  name: 'ConsoleWidget',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [live],
  props: {
    /**
     * The widget (models/DMX/console.model.js)
     */
    widget: {
      type: Object,
      required: true,
    },
    /**
     * Whether the console is locked: no grip, corner or delete, no settings
     */
    locked: Boolean,
    /**
     * Whether its settings are open
     */
    selected: Boolean,
  },
  emits: ['grab', 'resize', 'open', 'delete'],
  data() {
    return {
      /**
       * A button held down, or a level being dragged
       */
      pressed: false,
    };
  },
  computed: {
    /**
     * The bound target, or null when it doesn't resolve (deleted)
     *
     * @type {?Object}
     */
    target() {
      return Targets.resolve(this.$show, this.widget.target);
    },
    /**
     * The target's live state, refreshed with the live ticker
     *
     * @type {?{active: Boolean, value: ?Number}}
     */
    state() {
      return this.live(Targets.read(this.$show, this.widget.target));
    },
    /**
     * Whether a button shows its target live (playing, on)
     *
     * @type {Boolean}
     */
    lit() {
      return this.widget.kind === WIDGET_KINDS.BUTTON && !!this.state?.active;
    },
    /**
     * How far a button's cue has faded in (0 to 1, in time; counting down while it fades out),
     * else null
     *
     * @type {?Number}
     */
    fade() {
      if (this.widget.kind !== WIDGET_KINDS.BUTTON) return null;
      return this.state?.fade ?? null;
    },
    /**
     * The LED's share of its colour while fading, in percent: never quite dark until it stops
     *
     * @type {Number}
     */
    ledLevel() {
      return Math.round(LED_FLOOR + (100 - LED_FLOOR) * this.fade);
    },
    /**
     * Whether a button acts while held: Hold, or As the cue on a Temporary cue
     *
     * @type {Boolean}
     */
    holds() {
      if (this.widget.mode === BUTTON_MODES.HOLD) return true;
      return this.widget.mode === BUTTON_MODES.CUE && !!this.target?.temporary;
    },
    /**
     * Whether a button's target is started but waits to begin (a chase's Quantize, the transport)
     *
     * @type {Boolean}
     */
    waiting() {
      return this.lit && !!this.state?.waiting;
    },
    /**
     * Whether a button's target plays but shows nothing: what was pressed after it holds all it
     * plays
     *
     * @type {Boolean}
     */
    covered() {
      return this.lit && !!this.state?.covered;
    },
    /**
     * A fader's or knob's value
     *
     * @type {Number}
     */
    level() {
      return this.state?.value ?? 0;
    },
    /**
     * A fader's or knob's colour: its own, else its target's group's, else neutral (a button's
     * LED takes its state's colour instead)
     *
     * @type {String}
     */
    color() {
      return this.widget.color || this.target?.color || NEUTRAL;
    },
    /**
     * Its name: its own label, else its target's name
     *
     * @type {String}
     */
    label() {
      if (!this.target) return 'Unbound';
      return this.widget.label || this.target.label;
    },
    /**
     * Where its target is, above its name ("Live › Colour", "Show › Clock")
     *
     * @type {String}
     */
    context() {
      return this.target ? contextOf(this.target) : '';
    },
    /**
     * What shows its target at a glance (views/utils/target.preview.js)
     *
     * @type {{picture?: Object, swatch?: String, icon?: String}}
     */
    preview() {
      if (!this.target) return {};
      return previewOf(this.target, itemOf(this.$show, this.widget.target), this.$show);
    },
    /**
     * Whether it has a preview to show
     *
     * @type {Boolean}
     */
    hasPreview() {
      const { picture, swatch, icon } = this.preview;
      return !!(picture || swatch || icon);
    },
    /**
     * The line at the bottom of a fader or knob: its value (an unbound widget: its label)
     *
     * @type {String}
     */
    line() {
      if (!this.target) return this.widget.label || '';
      if (this.widget.kind !== WIDGET_KINDS.BUTTON) {
        // A level in steps (the Fade master) shows its step's name
        return this.state?.text ?? String(Math.round(this.level));
      }
      return '';
    },
    /**
     * A bound button's legend, at its bottom: what its target plays (Scene, Effect, Chase, Row)
     * and whether it acts while held; null when it has neither
     *
     * @type {?{type: String, hold: Boolean}}
     */
    legend() {
      if (!this.target || this.widget.kind !== WIDGET_KINDS.BUTTON) return null;
      const legend = {
        type: typeOf(this.target),
        hold: this.holds,
      };
      return legend.type || legend.hold ? legend : null;
    },
    /**
     * What it does, on hover
     *
     * @type {?String}
     */
    title() {
      if (!this.target) return null;
      if (this.widget.kind !== WIDGET_KINDS.BUTTON) return `${this.target.name}: drag up or down, or scroll`;
      const hold = this.holds ? ' while held' : '';
      const waits = this.waiting ? ' (waiting to start)' : '';
      const covers = this.covered ? `\n${coverText(this.state.coveredBy)}` : '';
      return `${this.target.name}${hold}${waits}${covers}`;
    },
  },
  beforeUnmount() {
    if (this.frame) cancelAnimationFrame(this.frame);
  },
  methods: {
    maskClass,
    /**
     * Unlocked: a press on the top bar moves the widget (the console follows the pointer); the bar
     * doesn't play
     *
     * @public
     * @param {PointerEvent} e
     */
    handle(e) {
      if (this.locked || e.button !== 0) return;
      e.stopPropagation();
      this.$emit('grab', e);
    },
    /**
     * A right click opens its settings (unlocked)
     *
     * @public
     * @param {MouseEvent} e
     */
    open(e) {
      if (this.locked) return;
      e.preventDefault();
      this.$emit('open');
    },
    /**
     * A press: a button presses its target, a fader or knob starts following the pointer
     *
     * @public
     * @param {PointerEvent} e
     */
    down(e) {
      if (e.button !== 0 || !this.target) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      this.pressed = true;
      if (this.widget.kind === WIDGET_KINDS.BUTTON) {
        // Toggled, a Temporary cue playing is let go: holding it again would keep it on
        if (!this.holds && this.target.temporary && this.state?.active) {
          Targets.release(this.$show, this.widget.target);
        } else {
          Targets.press(this.$show, this.widget.target, {
            held: this.holds, timed: this.widget.followFade,
          });
        }
        return;
      }
      const track = this.$el.querySelector('.console_widget_fader');
      this.dragFrom = {
        y: e.clientY,
        value: this.level,
        sweep: this.widget.kind === WIDGET_KINDS.FADER && track ? track.clientHeight : KNOB_SWEEP,
      };
    },
    /**
     * A fader or knob dragged: up raises, down lowers
     *
     * @public
     * @param {PointerEvent} e
     */
    move(e) {
      if (!this.pressed || !this.dragFrom) return;
      const { y, value, sweep } = this.dragFrom;
      const range = this.target.max - this.target.min;
      this.setLevel(value + ((y - e.clientY) / sweep) * range);
    },
    /**
     * A release: a Hold button acts back (a cue lets go of what its press started, anything else
     * is pressed again)
     *
     * @public
     */
    up() {
      if (!this.pressed) return;
      this.pressed = false;
      this.dragFrom = null;
      if (this.widget.kind !== WIDGET_KINDS.BUTTON) return;
      if (!this.holds || !this.target) return;
      // A cue (or Snap) lets go of what the press started; anything else is pressed again
      if (!Targets.release(this.$show, this.widget.target, { timed: this.widget.followFade })) {
        Targets.press(this.$show, this.widget.target);
      }
    },
    /**
     * A double-click on a fader or knob puts a target that has one back at its reset value (the
     * Fade master at Cue)
     *
     * @public
     */
    reset() {
      if (!this.target || this.widget.kind === WIDGET_KINDS.BUTTON) return;
      if (this.target.reset == null) return;
      Targets.set(this.$show, this.widget.target, this.target.reset);
    },
    /**
     * The wheel over a fader or knob: a step per notch (1/50 of its range). A level in steps (the
     * Fade master) ignores it, so scrolling the page never moves it
     *
     * @public
     * @param {WheelEvent} e
     */
    wheel(e) {
      if (!this.target || this.widget.kind === WIDGET_KINDS.BUTTON || this.target.steps) return;
      e.preventDefault();
      this.setLevel(this.level - Math.sign(e.deltaY) * ((this.target.max - this.target.min) / 50));
    },
    /**
     * Sets the target once per frame
     *
     * @public
     * @param {Number} value
     */
    setLevel(value) {
      this.pending = value;
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        Targets.set(this.$show, this.widget.target, this.pending);
      });
    },
  },
};
</script>

<style scoped>
.console_widget {
  /* The unlocked widget's top strip, for its bar */
  --console-bar-height: calc(var(--icon-sm) + 2 * var(--space-2));
  /* The room above its text: the face's padding (a button adds its frame and its cap's rim) */
  --console-text-top: var(--space-4);
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 0;
  background: var(--primary-light);
  overflow: hidden;
  user-select: none;
  touch-action: none;
}
.console_widget_face {
  position: relative;
  flex: 1;
  display: flex;
  min-width: 0;
  min-height: 0;
  padding: var(--space-4);
  overflow: hidden;
}
.console_widget_cap {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  min-height: 0;
}

/* Text: one line each, cut with an ellipsis (it scrolls into view on hover, app-wide) */
.console_widget_text {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}
.console_widget_label_row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}
.console_widget_label_row .console_widget_label {
  flex: 1;
}
.console_widget_picture,
.console_widget_swatch {
  flex-shrink: 0;
}
.console_widget_swatch {
  width: var(--icon-xs);
  height: var(--icon-xs);
}
.console_widget_context_row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}
.console_widget_context,
.console_widget_label,
.console_widget_line {
  /* Blocks: the app's paragraphs are flex rows, which can't end in an ellipsis */
  display: block;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.console_widget_context {
  flex: 1;
  font-size: var(--font-xs);
  color: var(--secondary-light);
}
.console_widget_line {
  position: relative;
  z-index: 1;
  margin-top: auto;
  font-size: var(--font-xs);
  color: var(--secondary-light);
}
.console_widget_icon {
  flex-shrink: 0;
  width: var(--icon-sm);
  height: var(--icon-sm);
  background-color: var(--secondary-light);
}

/* Unlocked, under the pointer: the bar along the top edge (its grip and its delete icon), the
   text and preview sliding down under it so they aren't covered; nothing else moves */
.console_widget_bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: var(--console-bar-height);
  padding: 0 var(--space-2);
  background: linear-gradient(var(--secondary-dark), var(--secondary-dark)), var(--primary-light);
  cursor: move;
  opacity: 0;
}
.console_widget:hover .console_widget_bar,
.console_widget.selected .console_widget_bar {
  opacity: 1;
}
.console_widget_text {
  transform: translateY(var(--console-hover-shift, 0px));
  transition: transform 0.12s ease;
}
.console_widget:not(.locked):hover,
.console_widget.selected {
  /* Only by what the bar would cover: the bar's height less the room already above the text */
  --console-hover-shift: max(0px, calc(var(--console-bar-height) - var(--console-text-top)));
}
.console_widget_grip,
.console_widget_delete {
  width: var(--icon-sm);
  height: var(--icon-sm);
  background-color: var(--secondary-lighter);
}
.console_widget_grip {
  pointer-events: none;
}
.console_widget_delete {
  cursor: pointer;
}
.console_widget_delete:hover {
  background-color: var(--accent-red);
}

/* A button: a keycap in its hole, seen from straight above, shaded as the knobs and faders'
   caps are. The face is the hole (dark, its edge fixed); the keycap fills it: a skirt of even
   width (lit at the top, darker down the sides, darkest at its foot) around a top surface
   (faintly shaded from its top edge, a highlight along it), and everything on it. Sizes are fixed,
   never a share of the button, so a stretched button looks like a small one. Pressed or live, the
   keycap drops into the hole: an even gap shows around it, what it holds moves with it, its top a
   little shaded; the LED lights in its colour while live or held */
.console_widget.button {
  --console-text-top: calc(2 * var(--space-3) + var(--border-width));
  --console-cap-top: linear-gradient(
    180deg,
    color-mix(in srgb, var(--primary-lighter) 50%, var(--primary-light)),
    var(--primary-light) calc(4 * var(--console-unit))
  );
  padding: var(--space-3);
  cursor: pointer;
}
.console_widget.button .console_widget_face {
  padding: 0;
  background: var(--primary-dark);
  border: var(--border-width) solid var(--primary-dark);
}
/* The skirt: 3px, the keycap's own bevel (the text keeps its place: padding less the skirt) */
.console_widget.button .console_widget_cap {
  padding: calc(var(--space-3) - 3px) calc(var(--space-4) - 3px);
  border: 3px solid;
  border-color:
    var(--primary-light)
    color-mix(in srgb, var(--primary-light) 50%, var(--primary-dark))
    var(--primary-dark);
  transition: margin 0.06s ease;
}
/* Its top surface, under the text, preview and LED */
.console_widget.button .console_widget_cap::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background: var(--console-cap-top);
  box-shadow: inset 0 1px 0 var(--secondary-darker);
}
.console_widget.button:hover .console_widget_cap::before {
  background:
    linear-gradient(var(--secondary-darker), var(--secondary-darker)), var(--console-cap-top);
}
/* Dropped: 2px of hole on every side, whatever the button's size */
.console_widget.button.pressed .console_widget_cap,
.console_widget.button.lit .console_widget_cap {
  margin: 2px;
}
.console_widget.button.pressed .console_widget_cap::before,
.console_widget.button.lit .console_widget_cap::before {
  background:
    linear-gradient(
      color-mix(in srgb, var(--primary-dark) 12%, transparent),
      color-mix(in srgb, var(--primary-dark) 12%, transparent)
    ),
    var(--console-cap-top);
  box-shadow: none;
}
/* Its LED, at the top right of the top surface (level with the context line, which leaves it
   room): dark at rest; green while live or held, amber while its cue fades in, red while it fades
   out (the same on every key: a key's colour is its state's) */
.console_widget.button {
  --led-color: var(--accent-green);
}
.console_widget.button.rising {
  --led-color: var(--accent-amber);
}
.console_widget.button.falling {
  --led-color: var(--accent-red);
}
.console_widget_led {
  position: absolute;
  right: var(--space-3);
  top: calc(2px + var(--space-3));
  z-index: 1;
  width: var(--space-6);
  height: var(--space-2);
  background: var(--primary-dark);
  box-shadow: inset 0 0 0 var(--border-width) var(--secondary-darker);
}
.console_widget.button.lit .console_widget_led,
.console_widget.button.pressed .console_widget_led {
  background: var(--led-color);
  box-shadow: none;
}
/* Fading in or out: the LED by how far the fade has run (up while fading out: still on stage) */
.console_widget.button.fading .console_widget_led {
  background: color-mix(in srgb, var(--led-color) var(--led-level), var(--primary-dark));
  box-shadow: none;
}
/* Covered (it plays, what was pressed after it shows instead): a sleeping key, still down, its
   top, text and picture dimmed, its LED at a quarter of its colour */
.console_widget.button.covered .console_widget_cap::before {
  background:
    linear-gradient(
      color-mix(in srgb, var(--primary-dark) 45%, transparent),
      color-mix(in srgb, var(--primary-dark) 45%, transparent)
    ),
    var(--console-cap-top);
}
.console_widget.button.covered .console_widget_text,
.console_widget.button.covered .console_widget_line {
  opacity: 0.45;
}
.console_widget.button.covered .console_widget_led {
  background: color-mix(in srgb, var(--led-color) 35%, var(--primary-dark));
}
/* Started but waiting to begin: the LED breathes between dim and lit until it begins */
.console_widget.button.waiting .console_widget_led {
  animation: console_led_blink 0.6s ease-in-out infinite alternate;
}
@keyframes console_led_blink {
  from {
    background: color-mix(in srgb, var(--led-color) 25%, var(--primary-dark));
  }
  to {
    background: var(--led-color);
  }
}

.console_widget.button .console_widget_context_row {
  padding-right: calc(var(--space-6) + var(--space-2));
}
/* The text and the line over the top surface */
.console_widget.button .console_widget_text,
.console_widget.button .console_widget_line {
  position: relative;
  z-index: 1;
}
.console_widget.button .console_widget_line {
  text-align: center;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
/* Its legend follows its keycap's width: "Scene · Hold" where both fit, else Hold alone (how
   it must be pressed) */
.console_widget.button .console_widget_cap {
  container-type: inline-size;
}
@container (max-width: 90px) {
  .console_widget_legend_type {
    display: none;
  }
}
.console_widget.button.lit .console_widget_context,
.console_widget.button.lit .console_widget_line {
  color: var(--secondary-lighter);
}

/* Faders and knobs: dragged up and down anywhere on them */
.console_widget.fader,
.console_widget.knob {
  cursor: ns-resize;
}
.console_widget.fader:hover,
.console_widget.knob:hover,
.console_widget.fader.pressed,
.console_widget.knob.pressed {
  background:
    linear-gradient(var(--secondary-darker), var(--secondary-darker)), var(--primary-light);
}
.console_widget_fader,
.console_widget_knob {
  pointer-events: none;
}
.console_widget_fader {
  flex: 1;
  min-height: 0;
}
.console_widget_knob {
  margin: auto;
  transform: scale(1.3);
}

.console_widget.unbound {
  outline: var(--border-width) dashed var(--secondary-light);
  outline-offset: -1px;
  cursor: default;
}
.console_widget.unbound .console_widget_label {
  color: var(--secondary-light);
}
.console_widget.selected {
  outline: 2px solid var(--accent-selection);
  outline-offset: 1px;
}
/* Unlocked: the corner shows under the pointer and while its settings are open */
.console_widget_corner {
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 2;
  width: var(--space-7);
  height: var(--space-7);
  cursor: nwse-resize;
  background: linear-gradient(135deg, transparent 50%, var(--secondary-light) 50%);
  opacity: 0;
}
.console_widget:hover .console_widget_corner,
.console_widget.selected .console_widget_corner {
  opacity: 1;
}
</style>
