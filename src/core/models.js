import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();

/**
 * Loads a local GLB asset (`./models/<id>.glb` — Polyfork or Sculta-exported).
 * Preserves full skeletal rigs and embedded animations using SkeletonUtils.clone.
 */
async function loadGltf(id) {
  let promise = cache.get(id);
  if (!promise) {
    promise = loader.loadAsync(`./models/${id}.glb`).then((gltf) => {
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material && obj.material.isMeshStandardMaterial) {
            obj.material.needsUpdate = true;
          }
        }
      });
      return gltf;
    });
    cache.set(id, promise);
  }
  return promise;
}

/**
 * Loads a static or rigged GLB clone.
 */
export async function loadModel(id) {
  const gltf = await loadGltf(id);
  const hasSkin = gltf.animations && gltf.animations.length > 0;
  return hasSkin ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
}

/**
 * Loads a rigged/animated GLB along with a ready THREE.AnimationMixer and clip actions map.
 */
export async function loadAnimatedModel(id) {
  const gltf = await loadGltf(id);
  const scene = SkeletonUtils.clone(gltf.scene);
  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const mixer = new THREE.AnimationMixer(scene);
  const actions = {};
  for (const clip of gltf.animations || []) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  return { scene, mixer, actions, animations: gltf.animations || [] };
}

/**
 * Places a loaded GLB into a parent group with exact placement, optional grounding,
 * and optional collider registration.
 */
export async function placeModel(parent, id, {
  x = 0,
  y = 0,
  z = 0,
  rotY = 0,
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  ground = true,
  interact = null,
  colliders = null,
  colliderPad = 0.0
} = {}) {
  const obj = await loadModel(id);
  obj.name = id;
  obj.scale.setScalar(scale);
  obj.rotation.y = rotY;
  obj.position.set(x, y, z);

  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = castShadow;
      child.receiveShadow = receiveShadow;
    }
  });

  if (ground) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (isFinite(box.min.y)) {
      obj.position.y += y - box.min.y;
    }
  }

  if (interact) {
    obj.userData = { ...obj.userData, ...interact };
  }

  parent.add(obj);

  if (colliders) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (isFinite(box.min.x)) {
      colliders.push({
        minX: box.min.x - colliderPad,
        maxX: box.max.x + colliderPad,
        minZ: box.min.z - colliderPad,
        maxZ: box.max.z + colliderPad,
        label: id
      });
    }
  }

  return obj;
}
