import * as THREE from 'three';
import {
  BEAM_GLSL, ROLLOFF_GLSL, ACCUM, sceneOf,
} from './beam_shading';

const GLOW_LENS = 2.5; // lens glow radius at full intensity, in lens radii
const GLOW_MIN = 0.01; // lens glow radius limits, in meters
const GLOW_MAX = 0.35;
const GLOW_ONLY = 0.9; // size of the glow of cells that only glow (pixels, panels)
// Their strength: small, intense emitters look as bright as a lens on camera, whatever their
// (small) light output, which only sets how much they light around them (spill)
const GLOW_CELL = 1.2;
// A glowing cell's halo sits in front of its face (diffuse emitter), a lens's inside the lens
const GLOW_CELL_OFFSET = 0.04; // meters
const GLOW_STRENGTH = [0.6, 1.6]; // glow strength limits over the light output
// Glare: a lens seen from inside its own beam. Full within the field angle, fading over GLARE_FADE
// degrees past it to the side glow; it grows with the light output (log2 of 1 + output), so a wide
// beam glares from anywhere in its cone and a narrow one only near its axis
const GLARE_FADE = 8; // degrees
const GLARE_SIZE = 0.6; // extra size per doubling of light output
const GLARE_STRENGTH = 0.5; // extra strength per doubling of light output
const GLARE_MAX = 1.0; // glare radius limit, meters
const SIDE_GLOW = [0.15, 0.45]; // a lens seen from outside its beam: base, plus by facing³
const GLOW_BLOOM = 0.5; // share of the lens glows in the bloom
const GLOW_OFFSET = -0.01; // glow centre behind the lens, in meters, so it sits in the lens
// Depth pulled toward the camera, plus the glow's own size: the whole glow stays in front of the
// surface around its lens (flush pixels on a bar's face), while fixtures in front still hide it
const GLOW_LIFT = 0.03;
const BLOOM_LEVELS = 4;
const BLOOM_THRESHOLD = 1.2; // light below this doesn't bloom (only beam cores and lenses)
const BLOOM_STRENGTH = 0.25;

// One camera-facing quad per beam at its lens: sized from the lens, scaled by the light output
// within limits, so faint cells still show; seen from inside the beam it glares (GLARE_*)
const GLOW_VERTEX = /* glsl */`
${BEAM_GLSL}
uniform float uOffset;
uniform float uExposure;
out vec2 vDisk;
out vec3 vColor;
void main() {
  vec4 o = beamTexel(gl_InstanceID, 11);
  vec3 axis = normalize(beamTexel(gl_InstanceID, 2).xyz);
  vec4 c = beamTexel(gl_InstanceID, 8);
  // Glowing cells emit over a wide angle: they fade much less than a lens when seen from aside
  bool cell = o.w < 0.01;
  vec3 centre = o.xyz + axis * (cell ? ${GLOW_CELL_OFFSET.toFixed(3)} : uOffset);
  float cosOff = dot(axis, normalize(cameraPosition - centre));
  float facing = max(cosOff, 0.0);
  float facing3 = facing * facing * facing;
  vec4 lens = beamTexel(gl_InstanceID, 12);
  float only = cell ? ${GLOW_ONLY.toFixed(2)} : 1.0;
  // Inside the beam's field (1), fading to the side glow (0) past its edge
  float fieldHalf = atan(max(beamTexel(gl_InstanceID, 9).w, 1e-3));
  float off = acos(clamp(cosOff, -1.0, 1.0));
  float inBeam = cell ? 0.0
    : 1.0 - smoothstep(fieldHalf, fieldHalf + radians(${GLARE_FADE.toFixed(1)}), off);
  float side = ${SIDE_GLOW[0].toFixed(2)} + ${SIDE_GLOW[1].toFixed(2)} * facing3;
  float aside = cell ? 0.4 + 0.6 * facing : mix(side, 1.0, inBeam);
  float grow = cell ? 0.8 + 0.4 * facing : mix(0.6 + 0.6 * facing3, 2.0, inBeam);
  float doublings = log2(1.0 + max(lens.y, 0.0));
  float radius = clamp(lens.x * ${GLOW_LENS.toFixed(2)}, ${GLOW_MIN.toFixed(3)}, ${GLOW_MAX.toFixed(3)});
  float size = radius * only * (0.5 + 0.5 * c.a) * grow
    * (1.0 + ${GLARE_SIZE.toFixed(2)} * inBeam * doublings);
  size = min(size, ${GLARE_MAX.toFixed(2)});
  vec4 view = viewMatrix * vec4(centre, 1.0);
  view.xy += position.xy * size;
  // Depth only is pulled toward the camera: the glow stays on the lens on screen, in front of the
  // lens disc and the face around it
  float lift = ${GLOW_LIFT.toFixed(3)} + size;
  vec4 lifted = projectionMatrix * vec4(view.xy, min(view.z + lift, -1e-3), 1.0);
  vDisk = position.xy;
  float strength = cell ? ${GLOW_CELL.toFixed(2)}
    : clamp(lens.y, ${GLOW_STRENGTH[0].toFixed(2)}, ${GLOW_STRENGTH[1].toFixed(2)})
      + ${GLARE_STRENGTH.toFixed(2)} * inBeam * doublings;
  vColor = c.rgb * c.a * strength * aside * uExposure;
  gl_Position = projectionMatrix * view;
  gl_Position.z = lifted.z / lifted.w * gl_Position.w;
  if (c.a <= 0.0 || lens.z > 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}
`;

const GLOW_FRAGMENT = /* glsl */`
${ROLLOFF_GLSL}
uniform float uScale;
in vec2 vDisk;
in vec3 vColor;
out highp vec4 outColor;
void main() {
  float r2 = dot(vDisk, vDisk);
  if (r2 > 1.0) discard;
  // Gaussian that reaches exactly 0 at the sprite's edge, so no ring shows
  float glow = max(exp(-r2 * 6.0) - exp(-6.0), 0.0) / (1.0 - exp(-6.0));
  // Roll off instead of clipping, so a glow seen up close stays soft
  vec3 light = rolloff(vColor * glow * 1.2);
#ifdef TO_SCREEN
  outColor = linearToOutputTexel(vec4(light, 1.0));
#else
  outColor = vec4(light * uScale, 1.0);
#endif
}
`;

const SCREEN_VERTEX = /* glsl */`
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Bright-pass of the air buffer into the first bloom level
const BRIGHT_FRAGMENT = /* glsl */`
uniform sampler2D uSource;
uniform float uThreshold;
in vec2 vUv;
out highp vec4 outColor;
void main() {
  // On the brightest channel, the colour scaled: a threshold per channel would keep only the
  // dominant one (a bright tungsten lens blooming orange-red)
  vec3 c = texture(uSource, vUv).rgb;
  float peak = max(max(c.r, c.g), c.b);
  outColor = vec4(peak > uThreshold ? c * ((peak - uThreshold) / peak) : vec3(0.0), 1.0);
}
`;

// Dual-filter blur: 5 taps going down, 8 taps going up
const DOWN_FRAGMENT = /* glsl */`
uniform sampler2D uSource;
uniform vec2 uTexel;
in vec2 vUv;
out highp vec4 outColor;
void main() {
  vec3 c = texture(uSource, vUv).rgb * 4.0;
  c += texture(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  outColor = vec4(c / 8.0, 1.0);
}
`;

const UP_FRAGMENT = /* glsl */`
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uStrength;
in vec2 vUv;
out highp vec4 outColor;
void main() {
  vec3 c = texture(uSource, vUv + uTexel * vec2(-2.0, 0.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(2.0, 0.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(0.0, -2.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(0.0, 2.0)).rgb;
  c += texture(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 2.0;
  c += texture(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb * 2.0;
  c += texture(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb * 2.0;
  c += texture(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb * 2.0;
  c = c / 12.0 * uStrength;
#ifdef TO_SCREEN
  outColor = linearToOutputTexel(vec4(c / ${ACCUM.toFixed(2)}, 1.0));
#else
  outColor = vec4(c, 1.0);
#endif
}
`;

/**
 * Quad from -1 to 1 for instanced sprites
 *
 * @returns {THREE.InstancedBufferGeometry} Sprite geometry
 */
function createSpriteGeometry() {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  geometry.instanceCount = 0;
  return geometry;
}

/**
 * @class Bloom
 * @classdesc Lens glow on every lit beam, and a soft bloom spread from the air beams and lens
 * glows: bright-pass, then a 4-level downsample and upsample blur added to the canvas.
 */
class Bloom {
  /**
   * @param {THREE.WebGLRenderer} renderer Renderer drawing to the canvas
   * @param {Object} shared Uniforms shared with the lighting passes (beam state)
   * @param {BeamState} beamState Per-beam state
   */
  constructor(renderer, shared, beamState) {
    this.renderer = renderer;
    this.exposure = { value: 1 };
    this._levels = [];
    this._size = new THREE.Vector2();
    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.spriteGeometry = createSpriteGeometry();
    beamState.onCountChange((count) => { this.spriteGeometry.instanceCount = count; });
    const glow = (toScreen) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthTest: toScreen,
      depthWrite: false,
      defines: toScreen ? { TO_SCREEN: 1 } : {},
      uniforms: {
        ...shared,
        uOffset: { value: GLOW_OFFSET },
        uScale: { value: ACCUM * GLOW_BLOOM },
        uExposure: this.exposure,
      },
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
    });
    this.glowScene = sceneOf(new THREE.Mesh(this.spriteGeometry, glow(true)));
    this.glowSourceScene = sceneOf(new THREE.Mesh(this.spriteGeometry, glow(false)));

    const pass = (fragmentShader, uniforms, defines = {}, additive = false) => sceneOf(
      new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        depthTest: false,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NoBlending,
        transparent: additive,
        defines,
        uniforms,
        vertexShader: SCREEN_VERTEX,
        fragmentShader,
      })),
    );
    this.brightUniforms = {
      uSource: { value: null },
      uThreshold: { value: BLOOM_THRESHOLD * ACCUM },
    };
    this.brightScene = pass(BRIGHT_FRAGMENT, this.brightUniforms);
    this.downUniforms = { uSource: { value: null }, uTexel: { value: new THREE.Vector2() } };
    this.downScene = pass(DOWN_FRAGMENT, this.downUniforms);
    this.upUniforms = {
      uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uStrength: { value: 1 },
    };
    this.upScene = pass(UP_FRAGMENT, this.upUniforms, {}, true);
    this.upScreenUniforms = {
      uSource: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uStrength: { value: BLOOM_STRENGTH },
    };
    this.upScreenScene = pass(UP_FRAGMENT, this.upScreenUniforms, { TO_SCREEN: 1 }, true);
  }

  /**
   * Draws the lens glows on the canvas (depth-tested against the scene)
   *
   * @public
   * @param {THREE.Camera} camera View camera
   */
  renderGlow(camera) {
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.glowScene, camera);
  }

  /**
   * Follows the canvas size: level 0 is half the canvas, each next level half the previous
   *
   * @public
   */
  resize() {
    this._levels.forEach((target) => target.dispose());
    this._levels = [];
    this.renderer.getDrawingBufferSize(this._size);
    let w = this._size.x;
    let h = this._size.y;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      this._levels.push(new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }));
    }
  }

  /**
   * Blooms the air beams and lens glows onto the canvas
   *
   * @public
   * @param {THREE.Camera} camera View camera
   * @param {?THREE.Texture} air Air beam buffer, or none
   */
  render(camera, air) {
    const { renderer } = this;
    if (!this._levels.length) this.resize();
    const levels = this._levels;
    renderer.setRenderTarget(levels[0]);
    renderer.clear();
    if (air) {
      this.brightUniforms.uSource.value = air;
      renderer.render(this.brightScene, this.screenCamera);
    }
    renderer.render(this.glowSourceScene, camera);
    for (let i = 1; i < levels.length; i++) {
      this.downUniforms.uSource.value = levels[i - 1].texture;
      this.downUniforms.uTexel.value.set(1 / levels[i - 1].width, 1 / levels[i - 1].height);
      renderer.setRenderTarget(levels[i]);
      renderer.render(this.downScene, this.screenCamera);
    }
    for (let i = levels.length - 1; i > 0; i--) {
      this.upUniforms.uSource.value = levels[i].texture;
      this.upUniforms.uTexel.value.set(1 / levels[i].width, 1 / levels[i].height);
      renderer.setRenderTarget(levels[i - 1]);
      renderer.render(this.upScene, this.screenCamera);
    }
    this.upScreenUniforms.uSource.value = levels[0].texture;
    this.upScreenUniforms.uTexel.value.set(1 / levels[0].width, 1 / levels[0].height);
    renderer.setRenderTarget(null);
    renderer.render(this.upScreenScene, this.screenCamera);
  }
}

export default Bloom;
