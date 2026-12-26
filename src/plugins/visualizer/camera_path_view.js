import * as THREE from 'three';
import { CameraPoser } from './camera_path';

/** Points along a move, and along a drift */
const MOVE_POINTS = 48;
const DRIFT_POINTS = 16;
/** A shot's small camera: how deep its cone is (m), and the picture's shape it draws */
const MARK_DEPTH = 1.2;
const MARK_ASPECT = 16 / 9;
/** The selected shots' cameras */
const SELECTED = new THREE.Color('#FFFFFF');
/** How much shows of what isn't the selected shots' own, or a move into or out of them */
const DIM = 0.25;
/** A shot's number: its badge on screen (CSS px), its picture (px), its text, how high it floats
 * over its camera (m) and how near it still shows (m) */
const BADGE = 20;
const BADGE_PICTURE = 64;
const BADGE_TEXT = '#FFFFFF';
const BADGE_ABOVE = 1;
const BADGE_NEAR = 3;
/** GL lines are 1px: drawn again a pixel aside, each way, they show at a distance */
const ASIDE = [[0, 0], [1, 0], [0, 1]];

/** Shots closer than this touch (bars): a cut, no line */
const TOUCH = 1e-6;

/**
 * @class CameraPathView
 * @classdesc The camera lane drawn in the 3D view while its shots are edited: a line along the
 * moves and drifts, a small camera and a number at each shot, each in its shot's colour and a move
 * going from one colour to the next; what the selected shots don't touch is dimmed. In a scene of
 * its own, over the rig: beams, outlines and picking never meet it. It fades out close to the
 * viewer, who may stand on it
 */
export default class CameraPathView {
  constructor() {
    this.scene = new THREE.Scene();
    this.geometry = new THREE.BufferGeometry();
    this.visible = false;
    this.badges = [];
    this.poser = new CameraPoser();
    this.size = new THREE.Vector2();
    this.materials = ASIDE.map(([x, y]) => {
      const material = new THREE.ShaderMaterial({
        uniforms: { uAside: { value: new THREE.Vector2(x, y) }, uSize: { value: this.size } },
        vertexShader: `
          uniform vec2 uAside;
          uniform vec2 uSize;
          attribute vec4 tint;
          varying vec4 vTint;
          varying float vNear;
          void main() {
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            vTint = tint;
            vNear = smoothstep(1.0, 3.0, length(view.xyz));
            gl_Position = projectionMatrix * view;
            gl_Position.xy += uAside * 2.0 / uSize * gl_Position.w;
          }`,
        fragmentShader: `
          varying vec4 vTint;
          varying float vNear;
          void main() {
            gl_FragColor = vec4(vTint.rgb, vTint.a * vNear * 0.9);
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const lines = new THREE.LineSegments(this.geometry, material);
      lines.frustumCulled = false;
      this.scene.add(lines);
      return material;
    });
  }

  /**
   * Redraws the path (on an edit, never per frame)
   *
   * @public
   * @param {?Array<Object>} shots shots by start with their `number` and `color`, null to hide it
   * @param {Array<Number>} selected ids of the shots that stand out
   */
  set(shots, selected) {
    this.visible = !!shots && shots.length > 0;
    if (!this.visible) return;
    const points = [];
    const tints = [];
    let level = 1;
    const segment = (a, b, from, to = from) => {
      points.push(...a.toArray(), ...b.toArray());
      tints.push(...from.toArray(), level, ...to.toArray(), level);
    };
    const eye = (state) => {
      const pose = this.poser.place(state);
      return pose.target.clone().addScaledVector(pose.direction, pose.distance);
    };
    const along = (count, state, from, to) => {
      let last = eye(state(0));
      let tint = from;
      for (let i = 1; i <= count; i++) {
        const next = eye(state(i / count));
        const color = from.clone().lerp(to, i / count);
        segment(last, next, tint, color);
        last = next;
        tint = color;
      }
    };
    // Colours as they are on the lane: this shader has no output conversion
    const colors = shots.map((shot) => new THREE.Color(shot.color.trim()).convertLinearToSRGB());
    const isChosen = (shot) => selected.includes(shot.id);
    this.clearBadges();
    shots.forEach((shot, i) => {
      const color = colors[i];
      const chosen = isChosen(shot);
      const own = chosen ? 1 : DIM;
      level = own;
      if (shot.reach) {
        along(DRIFT_POINTS, (t) => ({ from: shot, to: null, fromDrift: t }), color, color);
      }
      const next = shots[i + 1];
      if (next && next.start - shot.end > TOUCH) {
        level = chosen || isChosen(next) ? 1 : DIM;
        along(MOVE_POINTS, (t) => ({
          from: shot, to: next, fromDrift: 1, t,
        }), color, colors[i + 1]);
      }
      const pose = this.poser.place({ from: shot, to: null, fromDrift: 0 });
      level = own;
      const place = this.mark(pose, chosen ? SELECTED : color, segment);
      this.addBadge(shot, place, chosen);
    });
    this.geometry.dispose();
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 4));
  }

  /**
   * A small camera: a cone from its eye to the picture it takes, a peak on top
   *
   * @private
   * @param {Object} pose
   * @param {THREE.Color} color
   * @param {Function} segment draws from a point to another
   * @returns {THREE.Vector3} where it is
   */
  // eslint-disable-next-line class-methods-use-this
  mark(pose, color, segment) {
    const eye = pose.target.clone().addScaledVector(pose.direction, pose.distance);
    const look = pose.direction.clone().negate();
    const right = new THREE.Vector3().crossVectors(look, new THREE.Vector3(0, 0, 1));
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, look);
    const h = Math.tan(THREE.MathUtils.degToRad(pose.fov) / 2) * MARK_DEPTH;
    const w = h * MARK_ASPECT;
    const at = (x, y) => eye.clone().addScaledVector(look, MARK_DEPTH)
      .addScaledVector(right, x).addScaledVector(up, y);
    const corners = [at(-w, -h), at(w, -h), at(w, h), at(-w, h)];
    corners.forEach((corner, i) => {
      segment(eye, corner, color);
      segment(corner, corners[(i + 1) % 4], color);
    });
    const peak = at(0, h * 1.6);
    segment(at(-w / 2, h * 1.1), peak, color);
    segment(peak, at(w / 2, h * 1.1), color);
    return eye;
  }

  /**
   * A shot's number over its camera, as big on screen from anywhere
   *
   * @private
   * @param {Object} shot
   * @param {THREE.Vector3} place its camera's
   * @param {Boolean} chosen whether it is selected (ringed)
   */
  addBadge(shot, place, chosen) {
    const canvas = document.createElement('canvas');
    canvas.width = BADGE_PICTURE;
    canvas.height = BADGE_PICTURE;
    const context = canvas.getContext('2d');
    const half = BADGE_PICTURE / 2;
    context.beginPath();
    context.arc(half, half, half - 4, 0, 2 * Math.PI);
    context.fillStyle = shot.color.trim();
    context.fill();
    if (chosen) {
      context.lineWidth = 6;
      context.strokeStyle = BADGE_TEXT;
      context.stroke();
    }
    context.fillStyle = BADGE_TEXT;
    context.font = `${half}px Roboto-Medium, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(shot.number), half, half + 3);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({
      map,
      opacity: chosen ? 1 : 2 * DIM,
      depthTest: false,
      depthWrite: false,
      sizeAttenuation: false,
      toneMapped: false,
    }));
    badge.position.copy(place);
    badge.position.z += BADGE_ABOVE;
    badge.renderOrder = 1;
    this.badges.push(badge);
    this.scene.add(badge);
  }

  /**
   * Takes the numbers away
   *
   * @private
   */
  clearBadges() {
    this.badges.forEach((badge) => {
      this.scene.remove(badge);
      badge.material.map.dispose();
      badge.material.dispose();
    });
    this.badges = [];
  }

  /**
   * Draws it over the frame just drawn (nothing when hidden)
   *
   * @public
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Camera} camera
   */
  render(renderer, camera) {
    if (!this.visible) return;
    // Numbers keep their size on screen; one the viewer stands on is hidden
    const height = renderer.getSize(this.size).y || 1;
    const scale = (2 * BADGE * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / height;
    for (let i = 0; i < this.badges.length; i++) {
      const badge = this.badges[i];
      badge.scale.set(scale, scale, 1);
      badge.visible = badge.position.distanceTo(camera.position) > BADGE_NEAR;
    }
    renderer.getDrawingBufferSize(this.size);
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(this.scene, camera);
    renderer.autoClear = autoClear;
  }
}
