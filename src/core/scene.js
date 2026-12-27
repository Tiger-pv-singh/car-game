import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Subtle studio color grade, gentle soft vignette & organic film grain pass.
 * Unifies Polyfork GLBs and custom meshes into one cohesive cinematic look.
 */
const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.018 },
    uWarmth: { value: 0.032 },
    uContrast: { value: 1.05 },
    uSaturation: { value: 1.06 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uWarmth;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle warm highlights / slightly lifted contrast
      col = (col - 0.5) * uContrast + 0.5;
      col.r += uWarmth * smoothstep(0.15, 0.9, col.r);
      col.b -= uWarmth * 0.45 * smoothstep(0.25, 0.95, col.r);

      // Gentle saturation boost for sunlit indie palette
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Soft cinema vignette
      vec2 uv = vUv - 0.5;
      float vig = 1.0 - dot(uv, uv) * uVignette * 2.1;
      col *= clamp(vig, 0.72, 1.0);

      // Subtle organic 35mm grain
      float n = (hash(vUv * 512.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
      col += n;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `
};

/**
 * Initializes the Three.js renderer, PMREM studio reflections, EffectComposer
 * (subtle Bloom + Cinema Grade + Grain + Vignette), and graceful fallback.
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
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f2233);
  scene.fog = new THREE.FogExp2(0x1f2233, 0.015);

  // Real environment reflections for copper kettle, brass knobs, ceramic tiles, glass & laptop!
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();
  } catch {
    // Graceful skip if environment generation fails
  }

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.06,
    120
  );
  camera.rotation.order = 'YXZ';
  camera.position.set(0.0, 1.56, 1.55);

  // Post-processing pipeline (Bloom + Cinema Grade + Vignette + Film Grain)
  let composer = null;
  let gradePass = null;
  let bloomPass = null;
  try {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))), 0.19, 0.42, 0.94);
    composer.addPass(bloomPass);

    gradePass = new ShaderPass(CinemaGradeShader);
    composer.addPass(gradePass);

    composer.addPass(new OutputPass());
  } catch {
    composer = null;
  }

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  };
  window.addEventListener('resize', onResize);

  let clockTime = 0;
  return {
    renderer,
    scene,
    camera,
    setGradeForMood(moodId) {
      if (!gradePass || !bloomPass) return;
      if (moodId === 'morning') {
        gradePass.uniforms.uWarmth.value = 0.018;
        gradePass.uniforms.uVignette.value = 0.20;
        bloomPass.strength = 0.15;
      } else if (moodId === 'golden') {
        gradePass.uniforms.uWarmth.value = 0.044;
        gradePass.uniforms.uVignette.value = 0.24;
        bloomPass.strength = 0.22;
      } else {
        gradePass.uniforms.uWarmth.value = -0.012;
        gradePass.uniforms.uVignette.value = 0.30;
        bloomPass.strength = 0.26;
      }
    },
    render(dt = 0.016) {
      clockTime += dt;
      if (gradePass) gradePass.uniforms.uTime.value = clockTime;
      if (composer) {
        try {
          composer.render();
          return;
        } catch {
          composer = null;
        }
      }
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', onResize);
      if (composer) composer.dispose();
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

/**
 * Creates a soft elliptical ground contact-AO shadow decal texture (reused across furniture).
 */
let _aoTex = null;
export function createContactShadow(width, depth, opacity = 0.34) {
  if (!_aoTex) {
    _aoTex = createCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(18, 14, 10, 0.85)');
      g.addColorStop(0.55, 'rgba(18, 14, 10, 0.36)');
      g.addColorStop(1, 'rgba(18, 14, 10, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, { srgb: false });
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: _aoTex,
      transparent: true,
      opacity,
      depthWrite: false
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  return mesh;
}
