import * as THREE from 'three';
import { SELECTED_HEX, HOVERED_COLOR } from './outline';

/**
 * Label text colours: name, address line (the 3D view is dark whatever the app's theme)
 *
 * @constant {String} NAME_COLOR
 * @constant {String} ADDRESS_COLOR
 */
const NAME_COLOR = 'rgba(255, 255, 255, 0.85)';
const ADDRESS_COLOR = 'rgba(255, 255, 255, 0.6)';

/**
 * Dark halo around the text, for contrast on lit floors and beams
 *
 * @constant {String} HALO_COLOR
 */
const HALO_COLOR = 'rgba(0, 0, 0, 0.85)';

/**
 * Opacity of a label another one covers
 *
 * @constant {Number} FADED_ALPHA
 */
export const FADED_ALPHA = 0.25;

/**
 * Gap between the fixture's point on screen and its label, and around labels when testing
 * overlaps, in CSS pixels
 *
 * @constant {Number} OFFSET
 * @constant {Number} PADDING
 */
const OFFSET = 10;
const PADDING = 2;

/**
 * Line height, relative to the font size
 *
 * @constant {Number} LINE
 */
const LINE = 1.25;

/**
 * Priority bands when ordering labels: selected, hovered, others (then by distance)
 *
 * @constant {Number} BAND
 */
const BAND = 1e9;

/**
 * Which fixtures get a label (see LABEL_MODES in quality.js)
 *
 * @constant {Object} LABELS
 */
export const LABELS = { OFF: 'off', SELECTED: 'selected', ALL: 'all' };

/**
 * What a label says (see LABEL_TEXTS in quality.js)
 *
 * @constant {Object} LABEL_TEXT
 */
export const LABEL_TEXT = { NAME: 'name', ADDRESS: 'address', BOTH: 'both' };

/**
 * @class
 * @classdesc Fixture labels: a 2D canvas over the 3D view, worked out on each frame the view draws
 * and drawn again when one of them moved or changed.
 * Each label sits under its fixture, keeps its size on screen, and is faded where it would cover
 * a label of higher priority (selected, hovered, then nearer). Nothing is allocated per frame.
 */
export default class FixtureLabels {
  /**
   * @param {HTMLElement} parent Element holding the 3D canvas (the labels are laid over it)
   */
  constructor(parent) {
    /**
     * The overlay canvas
     */
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fixture_labels';
    Object.assign(this.canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
    });
    parent.appendChild(this.canvas);
    this.context = this.canvas.getContext('2d');
    const size = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--font-sm'));
    /**
     * Font size in CSS pixels
     */
    this.fontSize = Number.isFinite(size) ? size : 12;
    this.font = `${this.fontSize}px Roboto-Medium, sans-serif`;
    /**
     * Which fixtures get a label (LABELS)
     */
    this.mode = LABELS.OFF;
    /**
     * What a label says (LABEL_TEXT)
     */
    this.text = LABEL_TEXT.NAME;
    /**
     * Hover colour (the hovered row's colour, as the outline's)
     */
    this.hoverColor = HOVERED_COLOR;
    /**
     * One record per fixture: texts, widths, and the last drawn frame's result
     */
    this.records = [];
    this.order = [];
    this.keys = [];
    this.placed = [];
    this.width = 0;
    this.height = 0;
    this.ratio = 1;
    this.point = new THREE.Vector3();
    this.drawn = false;
    /**
     * What the labels say when they were last drawn (LABEL_TEXT)
     */
    this.drawnText = null;
  }

  /**
   * Sets the labels' texts. Widths are measured here, not per frame
   *
   * @public
   * @param {Array<{id: Number, name: String, address: String}>} texts One entry per fixture
   */
  setTexts(texts) {
    this.context.font = this.font;
    this.records = texts.map(({ id, name, address }) => ({
      id,
      name,
      address,
      nameWidth: this.context.measureText(name).width,
      addressWidth: this.context.measureText(address).width,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      depth: 0,
      alpha: 0,
      color: NAME_COLOR,
      drawnX: 0,
      drawnY: 0,
      drawnAlpha: 0,
      drawnColor: NAME_COLOR,
    }));
    this.drawnText = null;
    this.order = this.records.map((record, i) => i);
    this.keys = this.records.map(() => 0);
    this.placed = this.records.map(() => 0);
  }

  /**
   * Matches the overlay to the view's size
   *
   * @public
   * @param {Number} width Width in CSS pixels
   * @param {Number} height Height in CSS pixels
   */
  resize(width, height) {
    this.ratio = window.devicePixelRatio || 1;
    this.width = width;
    this.height = height;
    this.canvas.width = Math.max(1, Math.round(width * this.ratio));
    this.canvas.height = Math.max(1, Math.round(height * this.ratio));
    this.drawnText = null;
  }

  /**
   * Shows or hides the overlay
   *
   * @public
   * @param {Boolean} visible Whether labels are on
   */
  setVisible(visible) {
    this.canvas.style.display = visible ? '' : 'none';
    if (!visible) this.clear();
  }

  /**
   * Erases every label
   *
   * @public
   */
  clear() {
    if (!this.drawn) return;
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.records.forEach((record) => { record.alpha = 0; });
    this.drawn = false;
    this.drawnText = null;
  }

  /**
   * Draws the labels for a frame of the view
   *
   * @public
   * @param {THREE.Camera} camera The view's camera
   * @param {Map<Number, Object>} instances Rendered fixtures by id (`model`: GeometryFixture)
   * @param {Boolean} highlighted Whether any fixture is selected or hovered
   */
  render(camera, instances, highlighted) {
    if (this.mode === LABELS.OFF) return;
    const onlyHighlighted = this.mode === LABELS.SELECTED;
    if (onlyHighlighted && !highlighted) {
      this.clear();
      return;
    }
    const {
      context, records, order, keys, placed, point,
    } = this;
    const showName = this.text !== LABEL_TEXT.ADDRESS;
    const showAddress = this.text !== LABEL_TEXT.NAME;
    const lineHeight = this.fontSize * LINE;
    const height = lineHeight * (showName && showAddress ? 2 : 1);
    // Where each label goes, and its priority
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      const instance = instances.get(record.id);
      record.alpha = 0;
      keys[i] = Infinity;
      const fixture = instance && instance.model;
      if (fixture && (!onlyHighlighted || fixture.highlighted || fixture.hovered)) {
        // World position: a selected fixture hangs under the gizmo's group
        fixture._dummy.getWorldPosition(point);
        const distance = point.distanceToSquared(camera.position);
        point.project(camera);
        if (point.z < 1 && point.z > -1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1) {
          record.x = ((point.x + 1) / 2) * this.width;
          record.y = ((1 - point.y) / 2) * this.height + OFFSET;
          record.w = Math.max(
            showName ? record.nameWidth : 0,
            showAddress ? record.addressWidth : 0,
          );
          record.h = height;
          record.depth = distance;
          let band = 2;
          if (fixture.highlighted) band = 0;
          else if (fixture.hovered) band = 1;
          keys[i] = band * BAND + distance;
          if (band === 0) record.color = SELECTED_HEX;
          else if (band === 1) record.color = this.hoverColor;
          else record.color = NAME_COLOR;
        }
      }
    }
    // Highest priority first: insertion sort (the order barely changes between frames)
    for (let i = 1; i < order.length; i += 1) {
      const index = order[i];
      const key = keys[index];
      let j = i - 1;
      while (j >= 0 && keys[order[j]] > key) {
        order[j + 1] = order[j];
        j -= 1;
      }
      order[j + 1] = index;
    }
    // A label covering one already placed is faded (and doesn't block the next ones)
    let count = 0;
    for (let i = 0; i < order.length; i += 1) {
      const record = records[order[i]];
      if (keys[order[i]] !== Infinity) {
        let free = true;
        for (let k = 0; k < count && free; k += 1) {
          const other = records[placed[k]];
          if (Math.abs(record.x - other.x) * 2 < record.w + other.w + PADDING * 2
            && Math.abs(record.y - other.y) * 2 < record.h + other.h + PADDING * 2) {
            free = false;
          }
        }
        record.alpha = free ? 1 : FADED_ALPHA;
        if (free) {
          placed[count] = order[i];
          count += 1;
        }
      }
    }
    // The beams move far more often than the labels: drawn again only when one of them changed
    if (!this.changed()) return;
    // Draw, faded ones first so full ones sit on top
    context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    context.clearRect(0, 0, this.width, this.height);
    context.font = this.font;
    context.textAlign = 'center';
    context.textBaseline = 'top';
    context.lineJoin = 'round';
    context.lineWidth = 3;
    context.strokeStyle = HALO_COLOR;
    for (let pass = 0; pass < 2; pass += 1) {
      const alpha = pass === 0 ? FADED_ALPHA : 1;
      for (let i = order.length - 1; i >= 0; i -= 1) {
        const record = records[order[i]];
        if (record.alpha === alpha) {
          context.globalAlpha = alpha;
          let { y } = record;
          if (showName) {
            context.fillStyle = record.color;
            context.strokeText(record.name, record.x, y);
            context.fillText(record.name, record.x, y);
            y += lineHeight;
          }
          if (showAddress) {
            const plain = showName && record.color === NAME_COLOR;
            context.fillStyle = plain ? ADDRESS_COLOR : record.color;
            context.strokeText(record.address, record.x, y);
            context.fillText(record.address, record.x, y);
          }
        }
      }
    }
    context.globalAlpha = 1;
    this.drawn = true;
  }

  /**
   * Whether the labels differ from the ones last drawn; keeps them as the new ones
   *
   * @private
   * @returns {Boolean}
   */
  changed() {
    let changed = this.drawnText !== this.text;
    this.drawnText = this.text;
    for (let i = 0; i < this.records.length; i += 1) {
      const record = this.records[i];
      if (record.alpha !== record.drawnAlpha || (record.alpha > 0 && (record.x !== record.drawnX
        || record.y !== record.drawnY || record.color !== record.drawnColor))) {
        changed = true;
        record.drawnX = record.x;
        record.drawnY = record.y;
        record.drawnAlpha = record.alpha;
        record.drawnColor = record.color;
      }
    }
    return changed;
  }

  /**
   * Removes the overlay
   *
   * @public
   */
  dispose() {
    this.canvas.remove();
  }
}
