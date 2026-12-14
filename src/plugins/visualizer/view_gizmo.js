import * as THREE from 'three';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Size of the gizmo on screen, in px
 *
 * @constant {Number} GIZMO_SIZE
 */
export const GIZMO_SIZE = 96;

/**
 * Distance from the gizmo's centre to an axis end, in px
 *
 * @constant {Number} AXIS_LENGTH
 */
const AXIS_LENGTH = 32;

/**
 * The six axis ends: their view, name on hover, colour (as in the Position Tool) and letter
 *
 * @constant {Array<Object>} ENDS
 */
const ENDS = [
  {
    axis: 'posX', name: 'Right', color: 'var(--accent-maroon)', letter: 'X',
  },
  {
    axis: 'posY', name: 'Back', color: 'var(--accent-teal)', letter: 'Y',
  },
  {
    axis: 'posZ', name: 'Top', color: 'var(--accent-blue)', letter: 'Z',
  },
  {
    axis: 'negX', name: 'Left', color: 'var(--accent-maroon)', letter: '',
  },
  {
    axis: 'negY', name: 'Front', color: 'var(--accent-teal)', letter: '',
  },
  {
    axis: 'negZ', name: 'Below', color: 'var(--accent-blue)', letter: '',
  },
];

/**
 * World directions of the ends (the true axes, not the views' pole-safe directions)
 *
 * @constant {Object<String, THREE.Vector3>} AXES
 */
const AXES = {
  posX: new THREE.Vector3(1, 0, 0),
  posY: new THREE.Vector3(0, 1, 0),
  posZ: new THREE.Vector3(0, 0, 1),
  negX: new THREE.Vector3(-1, 0, 0),
  negY: new THREE.Vector3(0, -1, 0),
  negZ: new THREE.Vector3(0, 0, -1),
};

/**
 * Creates an SVG element with attributes
 *
 * @param {String} tag Element name
 * @param {Object} attributes Attributes to set
 * @returns {SVGElement} The element
 */
function svg(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

/**
 * Sorts ends back to front
 *
 * @param {Object} a End
 * @param {Object} b End
 * @returns {Number} Order
 */
function byDepth(a, b) {
  return a.depth - b.depth;
}

/**
 * @class ViewGizmo
 * @classdesc The world axes in a corner of the 3D view, turning with the camera (an SVG over the
 * canvas, redrawn only when the camera turns). Clicking an axis end asks for that view; hovering
 * it names the view.
 */
export default class ViewGizmo {
  /**
   * @param {HTMLElement} container Positioned element holding the canvas
   * @param {Function} onPick Called with the axis key (`posX` … `negZ`) of a clicked end
   */
  constructor(container, onPick) {
    this.onPick = onPick;
    this.inverse = new THREE.Quaternion();
    this.point = new THREE.Vector3();
    this.lastQuaternion = new THREE.Quaternion(NaN, NaN, NaN, NaN);
    const half = GIZMO_SIZE / 2;
    this.element = svg('svg', {
      class: 'view_gizmo',
      width: GIZMO_SIZE,
      height: GIZMO_SIZE,
      viewBox: `${-half} ${-half} ${GIZMO_SIZE} ${GIZMO_SIZE}`,
    });
    Object.assign(this.element.style, {
      position: 'absolute',
      top: 'var(--space-4)',
      right: 'var(--space-4)',
      overflow: 'visible',
      userSelect: 'none',
    });
    this.backdrop = svg('circle', {
      r: half - 2, fill: 'var(--secondary-lighter)', 'fill-opacity': 0,
    });
    this.element.appendChild(this.backdrop);
    this.element.addEventListener('pointerenter', () => this.backdrop.setAttribute('fill-opacity', 0.08));
    this.element.addEventListener('pointerleave', () => this.backdrop.setAttribute('fill-opacity', 0));
    this.layer = svg('g');
    this.element.appendChild(this.layer);
    this.ends = ENDS.map((end) => this.buildEnd(end));
    this.label = svg('text', {
      'font-family': 'Roboto-Medium',
      'font-size': 12,
      fill: 'var(--secondary-lighter)',
      'pointer-events': 'none',
      'dominant-baseline': 'middle',
      visibility: 'hidden',
    });
    this.element.appendChild(this.label);
    container.appendChild(this.element);
  }

  /**
   * Builds one axis end: its line (positive ends) and its disc
   *
   * @private
   * @param {Object} end Entry of ENDS
   * @returns {Object} The end with its elements
   */
  buildEnd(end) {
    const positive = Boolean(end.letter);
    const group = svg('g', { style: 'cursor: pointer', 'data-axis': end.axis });
    const line = positive ? svg('line', {
      x1: 0, y1: 0, stroke: end.color, 'stroke-width': 2, 'stroke-linecap': 'round',
    }) : null;
    const disc = svg('circle', positive
      ? { r: 9, fill: end.color }
      : {
        r: 7, fill: end.color, 'fill-opacity': 0.3, stroke: end.color, 'stroke-width': 1.5,
      });
    const letter = svg('text', {
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-family': 'Roboto-Bold',
      'font-size': 11,
      fill: 'var(--primary-dark)',
      'pointer-events': 'none',
    });
    letter.textContent = end.letter;
    if (line) group.appendChild(line);
    group.appendChild(disc);
    group.appendChild(letter);
    const entry = {
      ...end, group, line, disc, letter, depth: 0, x: 0, y: 0,
    };
    group.addEventListener('pointerenter', () => this.showName(entry));
    group.addEventListener('pointerleave', () => this.hideName());
    group.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onPick(end.axis);
    });
    return entry;
  }

  /**
   * Turns the axes to the camera's orientation (only when it changed)
   *
   * @public
   * @param {THREE.Camera} camera The view's camera
   */
  update(camera) {
    if (this.lastQuaternion.equals(camera.quaternion)) return;
    this.lastQuaternion.copy(camera.quaternion);
    this.inverse.copy(camera.quaternion).invert();
    for (let i = 0; i < this.ends.length; i++) {
      const end = this.ends[i];
      this.point.copy(AXES[end.axis]).applyQuaternion(this.inverse);
      end.x = this.point.x * AXIS_LENGTH;
      end.y = -this.point.y * AXIS_LENGTH;
      end.depth = this.point.z;
      end.disc.setAttribute('cx', end.x);
      end.disc.setAttribute('cy', end.y);
      end.letter.setAttribute('x', end.x);
      end.letter.setAttribute('y', end.y);
      if (end.line) {
        end.line.setAttribute('x2', end.x);
        end.line.setAttribute('y2', end.y);
      }
    }
    // Back to front: an end facing away is drawn under the others
    const order = this.ends.slice().sort(byDepth);
    for (let i = 0; i < order.length; i++) this.layer.appendChild(order[i].group);
  }

  /**
   * Names an end's view beside it
   *
   * @private
   * @param {Object} end Hovered end
   */
  showName(end) {
    const right = end.x >= 0;
    this.label.textContent = end.name;
    this.label.setAttribute('x', end.x + (right ? 14 : -14));
    this.label.setAttribute('y', end.y);
    this.label.setAttribute('text-anchor', right ? 'start' : 'end');
    this.label.setAttribute('visibility', 'visible');
  }

  /**
   * Hides the view name
   *
   * @private
   */
  hideName() {
    this.label.setAttribute('visibility', 'hidden');
  }

  /**
   * Removes the gizmo from the page
   *
   * @public
   */
  dispose() {
    this.element.remove();
  }
}
