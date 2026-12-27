import * as THREE from 'three';

export const INTERACT_REACH = 2.8;

/**
 * Raycasts from the center of the camera (NDC 0,0) up to 2.8m against registered interactables.
 */
export class InteractSystem {
  constructor(camera) {
    this.camera = camera;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = INTERACT_REACH;
    this.ndc = new THREE.Vector2(0, 0);
    this.targets = [];
    this.current = null;
  }

  setTargets(objects) {
    this.targets = objects;
  }

  update() {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.targets, true);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.distance > INTERACT_REACH) break;
      const owner = this._findOwner(h.object);
      if (owner && owner.userData.enabled !== false) {
        this.current = {
          object: owner,
          data: owner.userData,
          distance: h.distance,
          point: h.point
        };
        return this.current;
      }
    }
    this.current = null;
    return null;
  }

  _findOwner(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.interactType) {
        return cur;
      }
      cur = cur.parent;
    }
    return null;
  }
}
