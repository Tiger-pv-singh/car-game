import * as THREE from 'three';

/**
 * Initializes the Three.js renderer, scene, perspective camera, and resize handler.
 */
export function createSceneContext(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Polyfork Open Plan models are authored for no tone mapping (bright warm colors)
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f2233);
  scene.fog = new THREE.FogExp2(0x1f2233, 0.018);

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.06,
    120
  );
  camera.rotation.order = 'YXZ';
  camera.position.set(0.0, 1.56, 1.55);

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  };
  window.addEventListener('resize', onResize);

  return {
    renderer,
    scene,
    camera,
    render() {
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    }
  };
}

/**
 * Creates a procedural CanvasTexture with optional repeat.
 */
export function createCanvasTexture(width, height, drawFn, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a flat-shaded low-poly friendly MeshStandardMaterial.
 */
export function lowPolyMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.86,
    metalness: opts.metalness ?? 0.04,
    flatShading: opts.flatShading ?? true,
    ...opts
  });
}
