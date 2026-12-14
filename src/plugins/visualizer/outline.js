import * as THREE from 'three';
import { LIGHT_LAYERS } from './stage_lighting';

/**
 * Outline of selected bodies (Blender-like orange; `--accent-selection` in tokens.css is the
 * same colour)
 *
 * @constant {THREE.Color} SELECTED_COLOR
 */
export const SELECTED_HEX = '#F08A24';
const SELECTED_COLOR = new THREE.Color(SELECTED_HEX);

/**
 * Outline of bodies under a hovered row when the row gives no colour (its group's or universe's)
 *
 * @constant {String} HOVERED_COLOR
 */
export const HOVERED_COLOR = '#E6E6E6';

/**
 * Outline widths, in drawing-buffer pixels
 *
 * @constant {Number} SELECTED_WIDTH
 * @constant {Number} HOVERED_WIDTH
 */
const SELECTED_WIDTH = 2;
const HOVERED_WIDTH = 1.5;

/**
 * Opacity of the hover outline
 *
 * @constant {Number} HOVERED_ALPHA
 */
const HOVERED_ALPHA = 0.95;

/**
 * Opacity of an outline where another body hides it
 *
 * @constant {Number} HIDDEN_ALPHA
 */
const HIDDEN_ALPHA = 0.35;

/**
 * Highlight states of an instance: `selected + 2 × hovered`
 *
 * @constant {Object} HIGHLIGHT
 */
export const HIGHLIGHT = {
  NONE: 0,
  SELECTED: 1,
  HOVERED: 2,
};

const MASK_VERTEX = /* glsl */`
  attribute float highlight;
  varying vec2 vState;
  void main() {
    if (highlight < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vState = vec2(mod(highlight, 2.0) > 0.5 ? 1.0 : 0.0, highlight > 1.5 ? 1.0 : 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

// Silhouettes go to R (selected) and G (hovered); their visible parts to B and A
const MASK_FRAGMENT = /* glsl */`
  uniform float uVisible;
  varying vec2 vState;
  void main() {
    gl_FragColor = uVisible > 0.5 ? vec4(0.0, 0.0, vState) : vec4(vState, 0.0, 0.0);
  }
`;

const COMPOSITE_VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// The mask is multisampled: edge pixels hold partial coverage. A pixel's outline is the silhouette
// nearest to it, weighted by distance (full within the width, fading over the next pixel), minus
// the silhouette's own coverage there: both edges are smooth. Full where the silhouette is seen,
// fainter where every part of it is hidden. Selection over hover: selected bodies stay orange
const COMPOSITE_FRAGMENT = /* glsl */`
  uniform sampler2D uMask;
  uniform vec2 uTexel;
  uniform vec3 uSelected;
  uniform vec3 uHovered;
  uniform float uSelectedWidth;
  uniform float uHoveredWidth;
  uniform float uHoveredAlpha;
  uniform float uHidden;
  varying vec2 vUv;
  void main() {
    vec4 here = texture2D(uMask, vUv);
    float selected = 0.0;
    float selectedSeen = 0.0;
    float hovered = 0.0;
    float hoveredSeen = 0.0;
    for (int x = -3; x <= 3; x++) {
      for (int y = -3; y <= 3; y++) {
        float d = length(vec2(x, y));
        float ws = clamp(uSelectedWidth + 0.5 - d, 0.0, 1.0);
        float wh = clamp(uHoveredWidth + 0.5 - d, 0.0, 1.0);
        if (ws + wh <= 0.0) continue;
        vec4 m = texture2D(uMask, vUv + vec2(float(x), float(y)) * uTexel);
        selected = max(selected, m.r * ws);
        selectedSeen = max(selectedSeen, m.b * ws);
        hovered = max(hovered, m.g * wh);
        hoveredSeen = max(hoveredSeen, m.a * wh);
      }
    }
    float selectedAlpha = selected * (1.0 - here.r) * mix(uHidden, 1.0, selectedSeen / max(selected, 1e-3));
    float hoveredAlpha = hovered * (1.0 - here.g) * uHoveredAlpha
      * mix(uHidden, 1.0, hoveredSeen / max(hovered, 1e-3));
    float alpha = selectedAlpha + hoveredAlpha * (1.0 - selectedAlpha);
    if (alpha < 0.004) discard;
    vec3 color = (uSelected * selectedAlpha + uHovered * hoveredAlpha * (1.0 - selectedAlpha)) / alpha;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Builds a mask material (additive: each pass writes its own channels)
 *
 * @param {Boolean} visible Whether it tests depth (the visible parts) or not (the silhouettes)
 * @returns {THREE.ShaderMaterial}
 */
function maskMaterial(visible) {
  return new THREE.ShaderMaterial({
    uniforms: { uVisible: { value: visible ? 1 : 0 } },
    vertexShader: MASK_VERTEX,
    fragmentShader: MASK_FRAGMENT,
    depthTest: visible,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    polygonOffset: visible,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * @class OutlineMask
 * @classdesc A body pool's highlight: one state per instance (`HIGHLIGHT`) and a companion mesh
 * drawing the highlighted instances into the outline's mask
 */
class OutlineMask {
  /**
   * @param {Outline} outline The outline pass
   * @param {THREE.InstancedMesh} mesh The pool's mesh
   * @param {Number} capacity Slots
   */
  constructor(outline, mesh, capacity) {
    this.outline = outline;
    this.attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.attribute.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('highlight', this.attribute);
    this.companion = new THREE.InstancedMesh(mesh.geometry, outline.silhouetteMaterial, capacity);
    this.companion.instanceMatrix = mesh.instanceMatrix;
    this.companion.frustumCulled = false;
    this.companion.count = mesh.count;
    outline.scene.add(this.companion);
  }

  /**
   * Sets an instance's state
   *
   * @public
   * @param {Number} index Slot
   * @param {Number} state `HIGHLIGHT` sum
   */
  set(index, state) {
    this.attribute.setX(index, state);
    this.attribute.needsUpdate = true;
  }

  /**
   * Follows the pool's count of used slots
   *
   * @public
   * @param {Number} count Used slots
   */
  setCount(count) {
    this.companion.count = count;
  }

  /**
   * Takes the companion out of the mask (the pool disposes the shared geometry)
   *
   * @public
   */
  dispose() {
    this.outline.scene.remove(this.companion);
    this.companion.dispose();
  }
}

/**
 * @class Outline
 * @classdesc Screen-space outlines of highlighted bodies, at a constant width: the bodies' depth,
 * then the highlighted ones' silhouettes and visible parts into a mask, then their edges over the
 * canvas. Run after the lighting, only while something is highlighted.
 */
class Outline {
  constructor() {
    this.scene = new THREE.Scene();
    this.silhouetteMaterial = maskMaterial(false);
    this.visibleMaterial = maskMaterial(true);
    this.depthMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.target = null;
    this.size = new THREE.Vector2();
    this.clearColor = new THREE.Color();
    this.uniforms = {
      uMask: { value: null },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uSelected: { value: SELECTED_COLOR },
      uHovered: { value: new THREE.Color(HOVERED_COLOR) },
      uSelectedWidth: { value: SELECTED_WIDTH },
      uHoveredWidth: { value: HOVERED_WIDTH },
      uHoveredAlpha: { value: HOVERED_ALPHA },
      uHidden: { value: HIDDEN_ALPHA },
    };
    this.compositeScene = new THREE.Scene();
    this.compositeScene.add(new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: COMPOSITE_VERTEX,
        fragmentShader: COMPOSITE_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    ));
    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.layers = new THREE.Layers();
    this.layers.set(LIGHT_LAYERS.OCCLUDER);
    this.layers.enable(LIGHT_LAYERS.RECEIVER);
  }

  /**
   * Gives a body pool its highlight
   *
   * @public
   * @param {THREE.InstancedMesh} mesh The pool's mesh
   * @param {Number} capacity Slots
   * @returns {OutlineMask}
   */
  attach(mesh, capacity) {
    return new OutlineMask(this, mesh, capacity);
  }

  /**
   * Sets the hover outline's colour: the hovered row's group or universe colour
   *
   * @public
   * @param {?String} color CSS hex colour, or null for the default
   */
  setHoverColor(color) {
    this.uniforms.uHovered.value.set((color || HOVERED_COLOR).slice(0, 7));
  }

  /**
   * Draws the outlines over the canvas
   *
   * @public
   * @param {THREE.WebGLRenderer} renderer Renderer
   * @param {THREE.Scene} scene The main scene (for the bodies' depth)
   * @param {THREE.Camera} camera The view's camera
   */
  render(renderer, scene, camera) {
    renderer.getDrawingBufferSize(this.size);
    if (!this.target || this.target.width !== this.size.x || this.target.height !== this.size.y) {
      if (this.target) this.target.dispose();
      // Multisampled: the mask's edges hold partial coverage, for smooth outlines
      this.target = new THREE.WebGLRenderTarget(this.size.x, this.size.y, {
        depthBuffer: true,
        samples: 4,
      });
      this.uniforms.uMask.value = this.target.texture;
      this.uniforms.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    }
    const { autoClear } = renderer;
    const { mask } = camera.layers;
    const { background } = scene;
    renderer.getClearColor(this.clearColor);
    const clearAlpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    // Bodies and receivers' depth only
    scene.background = null;
    scene.overrideMaterial = this.depthMaterial;
    camera.layers.mask = this.layers.mask;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = background;
    camera.layers.mask = mask;
    // Silhouettes, then their visible parts
    this.scene.overrideMaterial = null;
    renderer.render(this.scene, camera);
    this.scene.overrideMaterial = this.visibleMaterial;
    renderer.render(this.scene, camera);
    this.scene.overrideMaterial = null;
    // Edges over the canvas
    renderer.setRenderTarget(null);
    renderer.render(this.compositeScene, this.screenCamera);
    renderer.setClearColor(this.clearColor, clearAlpha);
    renderer.autoClear = autoClear;
  }

  /**
   * Frees the mask target
   *
   * @public
   */
  dispose() {
    if (this.target) this.target.dispose();
    this.target = null;
  }
}

export default new Outline();
