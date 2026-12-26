import * as THREE from 'three';

/**
 * @class
 * @classdesc Singleton extension of THREE.Scene class
 * @extends THREE.Scene
 */
class SceneManager extends THREE.Scene {
  constructor() {
    // eslint-disable-next-line no-use-before-define
    if (!instance) {
      super();
      this.background = new THREE.Color('#0C0D0A');
      // this.background.convertLinearToSRGB();
      // The visualizer updates the matrices once per drawn frame (below), not each of its passes
      this.matrixWorldAutoUpdate = false;
      // eslint-disable-next-line no-use-before-define
      instance = this;
    }
    // eslint-disable-next-line no-use-before-define
    return instance;
  }

  /**
   * World matrices of what is drawn. Hidden children are skipped (the gizmo, with nothing selected)
   *
   * @public
   * @param {Boolean} [force] Update every descendant
   */
  updateMatrixWorld(force) {
    for (let i = 0; i < this.children.length; i++) {
      if (this.children[i].visible) this.children[i].updateMatrixWorld(force);
    }
  }
}

// eslint-disable-next-line vars-on-top, no-var, import/no-mutable-exports
var instance = new SceneManager();
export default instance;
