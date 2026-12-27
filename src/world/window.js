import * as THREE from 'three';
import { lowPolyMat } from '../core/scene.js';
import { placeModel, loadAnimatedModel } from '../core/models.js';

export const BIRD_SPECIES = {
  sparrow: { id: 'sparrow', commonName: 'House Sparrow', body: 0x8f6b4e, belly: 0xe6d8c3, wing: 0x6b4b34, beak: 0xd9a15b, scale: 0.95, glb: 'songbird-base' },
  kingfisher: { id: 'kingfisher', commonName: 'Kingfisher', body: 0x1b9aaa, belly: 0xef8354, wing: 0x14778c, beak: 0x2b303a, scale: 1.0, owl: false },
  robin: { id: 'robin', commonName: 'Garden Robin', body: 0x6d6a58, belly: 0xe2673d, wing: 0x524f42, beak: 0x3a322c, scale: 0.95, owl: false },
  bluejay: { id: 'bluejay', commonName: 'Blue Jay', body: 0x3474c4, belly: 0xf2f4f8, wing: 0x255394, beak: 0x262930, scale: 1.08, crest: true, owl: false },
  owl: { id: 'owl', commonName: 'Night Owl', body: 0x7b6352, belly: 0xd9c7b2, wing: 0x5d483a, beak: 0xd49a4c, scale: 1.38, owl: true, glb: 'owl-base' }
};

function createBirdMesh(spec) {
  const root = new THREE.Group();
  const s = spec.scale;
  const wingL = new THREE.Group();
  const wingR = new THREE.Group();
  const head = new THREE.Group();
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 0.14), lowPolyMat(spec.wing));
  tail.position.set(0, 0.065, -0.13);
  tail.rotation.x = -0.25;

  const birdObj = { root, head, wingL, wingR, tail, isGlb: !!spec.glb, mixer: null, actions: {}, activeClip: null };
  birdObj.playClip = (name) => {
    const action = birdObj.actions[name];
    if (!action || birdObj.activeClip === name) return;
    if (birdObj.activeClip && birdObj.actions[birdObj.activeClip]) {
      birdObj.actions[birdObj.activeClip].fadeOut(0.2);
    }
    action.reset().setEffectiveWeight(1).fadeIn(0.2).play();
    birdObj.activeClip = name;
  };

  if (spec.glb) {
    loadAnimatedModel(spec.glb).then(({ scene: obj, mixer, actions }) => {
      const targetScale = spec.owl ? 1.15 : 1.95;
      obj.scale.setScalar(targetScale);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      obj.position.y -= box.min.y;
      root.add(obj);
      birdObj.mixer = mixer;
      birdObj.actions = actions;
      birdObj.playClip(birdObj.initialState === 'perched' ? 'Idle' : 'Fly');
    }).catch(() => {});
    root.add(head, wingL, wingR, tail);
    tail.visible = false;
    return birdObj;
  }

  // Crafted colorful low-poly bird
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.088, 0), lowPolyMat(spec.body));
  body.scale.set(0.88, 0.92, 1.32); body.position.y = 0.09; root.add(body);
  const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), lowPolyMat(spec.belly));
  belly.scale.set(0.85, 0.96, 0.9); belly.position.set(0, 0.08, 0.025); root.add(belly);

  head.position.set(0, 0.165, 0.085);
  head.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), lowPolyMat(spec.body)));
  if (spec.crest) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 4), lowPolyMat(spec.wing));
    crest.position.set(0, 0.065, -0.02); crest.rotation.x = -0.55; head.add(crest);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.016, spec.id === 'kingfisher' ? 0.095 : 0.052, 4), lowPolyMat(spec.beak));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.005, 0.065); head.add(beak);
  const eyeGeo = new THREE.SphereGeometry(0.011, 7, 7);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.2 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.034, 0.014, 0.036);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.034;
  head.add(eyeL, eyeR); root.add(head);

  const wingGeo = new THREE.BoxGeometry(0.14, 0.024, 0.095);
  wingL.position.set(-0.075, 0.11, -0.01);
  const wlMesh = new THREE.Mesh(wingGeo, lowPolyMat(spec.wing)); wlMesh.position.x = -0.062; wingL.add(wlMesh);
  wingR.position.set(0.075, 0.11, -0.01);
  const wrMesh = new THREE.Mesh(wingGeo, lowPolyMat(spec.wing)); wrMesh.position.x = 0.062; wingR.add(wrMesh);
  root.add(wingL, wingR, tail);

  [-0.028, 0.028].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 5), lowPolyMat(0x523b2c));
    leg.position.set(lx, 0.018, 0.01); root.add(leg);
  });

  root.scale.setScalar(s);
  return birdObj;
}

/**
 * Exterior garden visible from BOTH Bedroom & Living Room north windows,
 * featuring real animated Polyfork Owl & Songbird rigs (`Fly` / `Idle` clips!).
 */
export function buildWindowExterior(scene, lighting) {
  const group = new THREE.Group();
  group.name = 'exterior';
  scene.add(group);

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(62, 24, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: lighting.state.skyTop.clone() },
      bottomColor: { value: lighting.state.skyBottom.clone() }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = smoothstep(-0.08, 0.55, h);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  const celestial = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 14, 14),
    new THREE.MeshBasicMaterial({ color: lighting.state.celestialColor.clone() })
  );
  celestial.position.copy(lighting.state.celestialPos);
  group.add(celestial);

  // Stars
  const starCount = 180;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 52;
    starPos[i * 3 + 1] = 2.0 + Math.random() * 18;
    starPos[i * 3 + 2] = -14 - Math.random() * 26;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xf4f8ff, size: 0.16, transparent: true, opacity: 0.0 });
  group.add(new THREE.Points(starGeo, starMat));

  // Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfaf6f0, roughness: 1.0, transparent: true, opacity: 0.85, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 + (p % 2) * 0.35, 0), cloudMat);
      m.position.set(p * 0.9 - 0.9, (p % 2) * 0.25, 0); m.scale.y = 0.6; cg.add(m);
    }
    cg.position.set(-14 + i * 6.5, 5.2 + (i % 3) * 1.4, -18 - (i % 2) * 5);
    cg.userData.speed = 0.26 + (i % 3) * 0.12;
    group.add(cg); clouds.push(cg);
  }

  // Lawn & Rolling Hills
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), lowPolyMat(0x5f8f5b));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(3.0, -1.2, -24); group.add(lawn);
  const hillNearMat = lowPolyMat(0x586949);
  const hillFarMat = lowPolyMat(0x866d6e);
  const leafMat = lowPolyMat(0x6d7d44);
  [[-10, -2.5, -18, 12, 5.5, 6], [6, -1.9, -22.5, 13, 5.0, 5.5], [19, -2.6, -20, 13, 6.2, 6]].forEach(([x, y, z, sx, sy, sz]) => {
    const h = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), hillNearMat);
    h.position.set(x, y, z); h.scale.set(sx, sy, sz); group.add(h);
  });
  [[-14, -2.0, -28, 16, 8.2, 8], [4, -2.4, -30, 18, 9.0, 8], [22, -2.0, -27, 15, 7.6, 7]].forEach(([x, y, z, sx, sy, sz]) => {
    const h = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), hillFarMat);
    h.position.set(x, y, z); h.scale.set(sx, sy, sz); group.add(h);
  });

  // Fence
  const fenceMat = lowPolyMat(0x7c6047);
  for (let fx = -7.5; fx <= 13.5; fx += 0.9) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.11), fenceMat);
    post.position.set(fx, -0.52, -9.2); group.add(post);
  }
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(22, 0.1, 0.08), fenceMat);
  rail1.position.set(3.0, -0.18, -9.18);
  const rail2 = rail1.clone(); rail2.position.y = -0.68;
  group.add(rail1, rail2);

  // Polyfork Birdhouse & Birdbath
  placeModel(group, 'birdhouse-post-66d6c1', { x: -0.95, y: -1.2, z: -6.2, rotY: 0.4, ground: false });
  placeModel(group, 'garden-birdbath-9671de', { x: 5.95, y: -1.2, z: -5.6, rotY: 0.2, ground: false });

  // Distant Neighboring Cottage beyond the garden fence
  const cottageGroup = new THREE.Group();
  cottageGroup.name = 'distant-cottage';
  cottageGroup.position.set(4.5, -1.2, -15.5);
  cottageGroup.rotation.y = -0.22;
  group.add(cottageGroup);

  const cottageWallMat = lowPolyMat(0xe6dccb, { roughness: 0.94 });
  const cottageStoneMat = lowPolyMat(0x7c766d, { roughness: 0.95 });
  const cottageRoofMat = lowPolyMat(0x8c4e3e, { roughness: 0.88 });
  const cottageTrimMat = lowPolyMat(0x523b2c, { roughness: 0.86 });
  const cottageWinMat = new THREE.MeshStandardMaterial({
    color: 0xffcf78,
    emissive: 0xffa43b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.05,
    fog: false
  });
  const cottageGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffb357,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // Stone foundation & plastered body
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 3.65), cottageStoneMat);
  cBase.position.y = 0.275;
  cottageGroup.add(cBase);

  const cBody = new THREE.Mesh(new THREE.BoxGeometry(4.55, 2.3, 3.4), cottageWallMat);
  cBody.position.y = 1.65;
  cottageGroup.add(cBody);

  // Corner timber posts & horizontal fascia band
  [[-2.27, -1.7], [2.27, -1.7], [-2.27, 1.7], [2.27, 1.7]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.36, 0.16), cottageTrimMat);
    post.position.set(px, 1.65, pz);
    cottageGroup.add(post);
  });

  // Low-poly pitched gable roof with overhanging eaves & gable end walls
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.7, 0);
  gableShape.lineTo(1.7, 0);
  gableShape.lineTo(0, 1.65);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.55, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-2.275, 2.8, 0);
  cottageGroup.add(new THREE.Mesh(gableGeo, cottageWallMat));

  const roofSlopeGeo = new THREE.BoxGeometry(5.15, 0.16, 2.68);
  const roofFront = new THREE.Mesh(roofSlopeGeo, cottageRoofMat);
  roofFront.position.set(0, 3.56, 0.94);
  roofFront.rotation.x = 0.77;
  const roofBack = new THREE.Mesh(roofSlopeGeo, cottageRoofMat);
  roofBack.position.set(0, 3.56, -0.94);
  roofBack.rotation.x = -0.77;
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 0.24), cottageTrimMat);
  ridgeCap.position.set(0, 4.46, 0);
  cottageGroup.add(roofFront, roofBack, ridgeCap);

  // Cozy front door & small porch stoop + overhang
  const cDoor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.48, 0.1), lowPolyMat(0x5d4332));
  cDoor.position.set(0, 1.24, 1.71);
  const cPorchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 0.65), cottageRoofMat);
  cPorchRoof.position.set(0, 2.1, 1.98);
  cPorchRoof.rotation.x = 0.25;
  cottageGroup.add(cDoor, cPorchRoof);

  // Warm glowing amber window panes (with cross mullions & soft halo)
  const addCottageWindow = (wx, wy, wz, ww, wh, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.12, wh + 0.12, 0.08), cottageTrimMat);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), cottageWinMat);
    pane.position.z = 0.046;
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.045, wh + 0.02, 0.06), cottageTrimMat);
    mullV.position.z = 0.05;
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.02, 0.045, 0.06), cottageTrimMat);
    mullH.position.z = 0.05;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(ww * 2.15, wh * 2.05), cottageGlowMat);
    halo.position.z = 0.09;
    wg.add(frame, pane, mullV, mullH, halo);
    cottageGroup.add(wg);
  };
  addCottageWindow(-1.25, 1.78, 1.71, 0.72, 0.78, 0);
  addCottageWindow(1.25, 1.78, 1.71, 0.72, 0.78, 0);
  addCottageWindow(-2.29, 3.42, 0.0, 0.56, 0.54, -Math.PI / 2); // Cozy upper gable attic window
  addCottageWindow(-2.29, 1.82, 0.0, 0.62, 0.72, -Math.PI / 2); // West side window facing bedroom

  // Stone chimney & gentle drifting smoke puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.9, 0.62), cottageStoneMat);
  chimney.position.set(1.55, 4.15, -0.55);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.76), cottageTrimMat);
  chimneyCap.position.set(1.55, 5.14, -0.55);
  cottageGroup.add(chimney, chimneyCap);

  const smokePuffs = [];
  for (let i = 0; i < 8; i++) {
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xe6e8ee,
      roughness: 1.0,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      flatShading: true
    });
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), pMat);
    const phase = i / 8;
    puff.position.set(1.55, 5.3 + phase * 3.0, -0.55);
    cottageGroup.add(puff);
    smokePuffs.push({ mesh: puff, mat: pMat, phase, driftSeed: Math.random() * Math.PI * 2 });
  }

  // Stone stepping path & 3 glowing warm garden stake lanterns
  const stoneMatA = lowPolyMat(0x8e8980, { roughness: 0.94 });
  const stoneMatB = lowPolyMat(0x7c7870, { roughness: 0.96 });
  const steppingPath = [
    [1.65, -3.75, 0.38, 0.28, 0.18],
    [2.05, -4.35, 0.42, 0.31, -0.32],
    [2.65, -4.95, 0.36, 0.29, 0.45],
    [3.22, -5.62, 0.44, 0.32, -0.2],
    [3.72, -6.28, 0.38, 0.30, 0.28],
    [4.12, -6.96, 0.42, 0.31, -0.4],
    [4.42, -7.68, 0.39, 0.28, 0.14],
    [4.56, -8.42, 0.44, 0.32, -0.18]
  ];
  steppingPath.forEach(([sx, sz, rx, rz, yaw], idx) => {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1.08, 0.055, 6),
      idx % 2 === 0 ? stoneMatA : stoneMatB
    );
    stone.scale.set(rx, 1, rz);
    stone.position.set(sx, -1.18, sz);
    stone.rotation.y = yaw;
    stone.receiveShadow = true;
    group.add(stone);
  });

  const lanternMetalMat = lowPolyMat(0x3a3632, { roughness: 0.65, metalness: 0.45 });
  const gardenLanterns = [];
  const lanternCoords = [
    [1.42, -4.55],
    [3.88, -6.05],
    [4.96, -7.85]
  ];
  lanternCoords.forEach(([lx, lz], idx) => {
    const lg = new THREE.Group();
    lg.position.set(lx, -1.2, lz);

    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.62, 6), lanternMetalMat);
    stake.position.y = 0.31;
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.05, 6), lanternMetalMat);
    basePlate.position.y = 0.62;
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffe2a3,
      emissive: 0xffa842,
      emissiveIntensity: 0.6,
      roughness: 0.22,
      metalness: 0.0
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.16, 6), glassMat);
    core.position.y = 0.72;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.095, 4), lanternMetalMat);
    cap.position.y = 0.845;
    cap.rotation.y = Math.PI / 4;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), lanternMetalMat);
    finial.position.y = 0.90;

    // Tiny corner cage bars
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, 0.012), lanternMetalMat);
      bar.position.set(Math.cos(ang) * 0.068, 0.72, Math.sin(ang) * 0.068);
      lg.add(bar);
    }

    const pLight = new THREE.PointLight(0xffb454, 0.4, 3.8, 2.0);
    pLight.position.set(0, 0.74, 0);

    lg.add(stake, basePlate, core, cap, finial, pLight);
    group.add(lg);
    gardenLanterns.push({ glassMat, light: pLight, phase: idx * 2.17 });
  });

  // Swaying Meadow Grass Blades (InstancedMesh, ~380 tapered blades)
  const grassBladeCount = 380;
  const grassGeo = new THREE.BufferGeometry();
  const bladeVerts = new Float32Array([
    -0.032, 0.00, 0.00,
     0.032, 0.00, 0.00,
    -0.021, 0.22, 0.018,
     0.021, 0.22, 0.018,
     0.000, 0.44, 0.068
  ]);
  const bladeIndices = [0, 1, 2, 1, 3, 2, 2, 3, 4];
  grassGeo.setAttribute('position', new THREE.BufferAttribute(bladeVerts, 3));
  grassGeo.setIndex(bladeIndices);
  grassGeo.computeVertexNormals();

  const grassUniforms = {
    uTime: { value: 0 },
    uWind: { value: 1.0 }
  };
  const grassMat = new THREE.MeshStandardMaterial({
    color: lighting.state.hillNear.clone(),
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
    flatShading: true
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uWind = grassUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float grassPhase = instanceMatrix[3].x * 0.72 + instanceMatrix[3].z * 0.54;
        #else
          float grassPhase = 0.0;
        #endif
        float grassH = clamp(transformed.y / 0.44, 0.0, 1.0);
        float grassBend = grassH * grassH;
        float grassGust = sin(uTime * 1.65 + grassPhase) * 0.085
                        + sin(uTime * 3.1 + grassPhase * 1.7) * 0.026;
        transformed.x += grassGust * uWind * grassBend;
        transformed.z += sin(uTime * 1.25 + grassPhase * 0.9) * 0.048 * uWind * grassBend;`
      );
  };

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassBladeCount);
  grassMesh.receiveShadow = true;
  grassMesh.name = 'meadow-grass';

  // Deterministic PRNG for even, pleasing yard distribution
  let gSeed = 42197;
  const gRand = () => {
    gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
    return gSeed / 4294967296;
  };
  const obstacleZones = [
    [-0.95, -6.2, 0.55], // birdhouse
    [5.95, -5.6, 0.65],  // birdbath
    [-2.45, -4.85, 0.6], // tree 1
    [2.45, -5.25, 0.6],  // tree 2
    [9.2, -5.2, 0.65]    // tree 3
  ];
  const dummy = new THREE.Object3D();
  const bladeColor = new THREE.Color();
  const bladePalette = [0xffffff, 0xe4f0cf, 0xcadcb8, 0xf2edca, 0xd4e6be];
  let placed = 0;
  let attempts = 0;
  while (placed < grassBladeCount && attempts < 2000) {
    attempts++;
    const gx = -4.5 + gRand() * 16.0;
    const gz = -3.4 - gRand() * 5.6;
    if (obstacleZones.some(([ox, oz, r]) => (gx - ox) * (gx - ox) + (gz - oz) * (gz - oz) < r * r)) continue;
    if (steppingPath.some(([sx, sz, rx]) => (gx - sx) * (gx - sx) + (gz - sz) * (gz - sz) < (rx + 0.14) * (rx + 0.14))) continue;

    dummy.position.set(gx, -1.2, gz);
    dummy.rotation.set((gRand() - 0.5) * 0.14, gRand() * Math.PI * 2, (gRand() - 0.5) * 0.16);
    const hScale = 0.58 + gRand() * 0.88;
    const wScale = 0.82 + gRand() * 0.45;
    dummy.scale.set(wScale, hScale, wScale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    bladeColor.setHex(bladePalette[placed % bladePalette.length]);
    grassMesh.setColorAt(placed, bladeColor);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // Framing Trees (subtle wind sway!)
  const trunkMat = lowPolyMat(0x5c4230);
  const trees = [];
  const addTree = (x, z, scale = 1, branchDir = 0) => {
    const t = new THREE.Group();
    t.position.set(x, -1.2, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 3.6 * scale, 7), trunkMat);
    trunk.position.y = 1.8 * scale; t.add(trunk);
    const canopy = new THREE.Group();
    [[0, 3.7, 0, 1.28], [-0.75, 3.15, 0.35, 0.92], [0.72, 3.25, -0.25, 0.9], [0.1, 4.45, -0.2, 0.85]].forEach(([cx, cy, cz, r]) => {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), leafMat);
      c.position.set(cx * scale, cy * scale, cz * scale); canopy.add(c);
    });
    t.add(canopy);
    if (branchDir !== 0) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.075, 1.95, 6), trunkMat);
      br.rotation.z = branchDir > 0 ? -Math.PI / 2 + 0.12 : Math.PI / 2 - 0.12;
      br.position.set(branchDir * 0.95, 2.85, 0.2); t.add(br);
    }
    group.add(t);
    trees.push(canopy);
  };
  addTree(-2.45, -4.85, 1.0, 1);
  addTree(2.45, -5.25, 1.05, -1);
  addTree(9.2, -5.2, 1.12, -1);
  addTree(-5.2, -10.5, 1.45, 0);
  addTree(7.8, -11.5, 1.35, 0);

  const extSill = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.06, 0.24), trunkMat);
  extSill.position.set(0, 0.84, -2.80); group.add(extSill);

  // Rain streaks
  const rainCount = 300;
  const rainPos = new Float32Array(rainCount * 6);
  const rainMeta = [];
  for (let i = 0; i < rainCount; i++) {
    const x = -3.0 + Math.random() * 14.0;
    const y = -0.5 + Math.random() * 6.5;
    const z = -2.85 - Math.random() * 6.5;
    rainMeta.push({ x, y, z, len: 0.28 + Math.random() * 0.22, speed: 6.5 + Math.random() * 3.0 });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xc8e0ff, transparent: true, opacity: 0.0 });
  group.add(new THREE.LineSegments(rainGeo, rainMat));

  // Animated Raindrop Condensation Glass Shader (Bedroom & Living Room north windows)
  const makeGlassShaderMat = (width, height) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uRain: { value: lighting.state.rainOpacity },
      uAspect: { value: new THREE.Vector2(width / height, 1.0) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRain;
      uniform vec2 uAspect;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Continuous column-scroll raindrop layer (zero cell-wrap popping)
      vec3 rainLayer(vec2 uv, float t, float scaleX, float scaleY, float seed) {
        float colIdx = floor(uv.x * scaleX);
        float colRand = hash21(vec2(colIdx, seed));
        float speed = 0.24 + colRand * 0.22;

        vec2 st = vec2(uv.x * scaleX, uv.y * scaleY + t * speed + colRand * 13.7);
        vec2 id = floor(st);
        vec2 gv = fract(st) - 0.5;

        float n = hash21(id + seed * 1.3);
        float activeDrop = step(0.38, n);

        float meander = sin(uv.y * uAspect.y * 8.5 + colRand * 24.0) * 0.14;
        float dropX = (colRand - 0.5) * 0.36 + meander;
        float headY = -0.15;

        // Teardrop head
        vec2 d = vec2((gv.x - dropX) * 1.35, (gv.y - headY) * 2.25);
        float dist = length(d);
        float head = smoothstep(0.16, 0.04, dist) * activeDrop;
        float rim = smoothstep(0.15, 0.09, dist) * smoothstep(0.02, 0.12, -(gv.y - headY)) * activeDrop;

        // Soft vertical wet trail extending above the droplet
        float above = smoothstep(headY - 0.015, headY + 0.025, gv.y);
        float fadeUp = 1.0 - smoothstep(headY, headY + 0.62, gv.y);
        float trailWidth = smoothstep(0.06, 0.012, abs(gv.x - dropX));
        float trail = trailWidth * above * fadeUp * activeDrop;

        // Fine clinging beads along the wet track
        float beadY = fract((gv.y + id.y) * 5.0 + n * 3.1) - 0.5;
        float bead = smoothstep(0.065, 0.015, length(vec2((gv.x - dropX) * 1.6, beadY)))
                   * above * fadeUp * activeDrop * 0.65;

        return vec3(max(head, bead * 0.65), trail, rim);
      }

      void main() {
        float rainStrength = smoothstep(0.0, 0.07, uRain);
        if (rainStrength <= 0.001) discard;

        vec2 uv = vUv;
        vec2 pUv = uv * uAspect;

        vec3 l1 = rainLayer(uv, uTime * 1.05, 9.0, 2.0, 11.7);
        vec3 l2 = rainLayer(uv, uTime * 0.72, 16.0, 3.3, 37.3);
        vec3 l3 = rainLayer(uv, uTime * 0.45, 25.0, 5.2, 71.9);

        float drops = clamp(l1.x * 0.95 + l2.x * 0.62 + l3.x * 0.36, 0.0, 1.0);
        float trails = clamp(l1.y * 0.56 + l2.y * 0.36 + l3.y * 0.22, 0.0, 1.0);
        float rims = clamp(l1.z * 1.0 + l2.z * 0.68 + l3.z * 0.38, 0.0, 1.0);

        // Soft condensation mist clinging near edges & bottom sill
        vec2 edgeDist = min(uv, 1.0 - uv);
        float frameMist = smoothstep(0.19, 0.0, min(edgeDist.x * 1.15, edgeDist.y * 0.9));
        float sillMist = smoothstep(0.32, 0.0, uv.y) * 0.55;
        float mistNoise = 0.78 + 0.22 * sin(pUv.x * 18.0 + pUv.y * 9.0) * cos(pUv.x * 7.0 - pUv.y * 13.0);
        float condensation = clamp((frameMist * 0.62 + sillMist) * mistNoise, 0.0, 0.65);
        condensation *= (1.0 - clamp(trails * 0.75 + drops * 0.9, 0.0, 0.85));

        // Tiny static condensation beads around perimeter
        vec2 beadGrid = fract(uv * uAspect * 34.0) - 0.5;
        vec2 beadId = floor(uv * uAspect * 34.0);
        float bh = hash21(beadId + 5.2);
        float microBead = smoothstep(0.12, 0.02, length(beadGrid))
                        * step(0.84, bh)
                        * (0.45 + 0.55 * frameMist);

        vec3 mistCol = vec3(0.56, 0.68, 0.82);
        vec3 trailCol = vec3(0.74, 0.86, 1.0);
        vec3 dropCol = vec3(0.84, 0.92, 1.0);
        vec3 rimCol = vec3(1.0, 0.97, 0.90);

        vec3 col = mistCol;
        float alpha = condensation * 0.16;

        col = mix(col, trailCol, trails * 0.78);
        alpha = max(alpha, trails * 0.22);

        col = mix(col, dropCol, clamp(drops + microBead * 0.55, 0.0, 1.0));
        alpha = max(alpha, drops * 0.46 + microBead * 0.16);

        col += rimCol * rims * 0.52;
        alpha = clamp(alpha + rims * 0.22, 0.0, 0.62);

        float fade = clamp(rainStrength * (0.42 + 0.92 * uRain), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha * fade);
      }
    `
  });

  const rainGlassPanes = [
    { x: 0.0, y: 1.625, z: -2.56, w: 2.74, h: 1.52 },
    { x: 6.0, y: 1.60, z: -2.56, w: 2.94, h: 1.66 }
  ].map(({ x, y, z, w, h }) => {
    const mat = makeGlassShaderMat(w, h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 1;
    group.add(mesh);
    return { mesh, mat };
  });

  // Perches & Birds
  const perches = [
    { pos: new THREE.Vector3(-0.62, 0.89, -2.76), yaw: 0.35, occupied: null },
    { pos: new THREE.Vector3(0.48, 0.89, -2.76), yaw: -0.45, occupied: null },
    { pos: new THREE.Vector3(-1.18, 1.72, -4.65), yaw: 0.65, occupied: null },
    { pos: new THREE.Vector3(-0.78, 1.78, -4.65), yaw: 0.40, occupied: null },
    { pos: new THREE.Vector3(1.12, 1.71, -5.05), yaw: -0.58, occupied: null },
    { pos: new THREE.Vector3(0.68, 1.76, -5.05), yaw: -0.32, occupied: null }
  ];

  const activeBirds = [];
  const pickSpeciesForMood = (mood) => {
    if (mood === 'rainy') return Math.random() < 0.62 ? 'owl' : 'bluejay';
    if (mood === 'golden') return ['kingfisher', 'bluejay', 'robin', 'sparrow', 'owl'][Math.floor(Math.random() * 5)];
    return ['sparrow', 'robin', 'kingfisher', 'bluejay'][Math.floor(Math.random() * 4)];
  };

  const spawnBird = (forcedSpecies = null, startPerched = false) => {
    const freePerches = perches.filter((p) => !p.occupied);
    if (freePerches.length === 0) return;
    const perch = freePerches[Math.floor(Math.random() * freePerches.length)];
    const spec = BIRD_SPECIES[forcedSpecies || pickSpeciesForMood(lighting.targetMood)] || BIRD_SPECIES.sparrow;
    const built = createBirdMesh(spec);
    built.initialState = startPerched ? 'perched' : 'flyIn';
    const side = perch.pos.x < 0 ? -1 : 1;
    const bird = {
      speciesId: spec.id, commonName: spec.commonName, spec, ...built, perch,
      state: startPerched ? 'perched' : 'flyIn',
      stateTimer: startPerched ? 11 + Math.random() * 9 : 0,
      flightDuration: 2.8 + Math.random(),
      startPos: new THREE.Vector3(side * 8.5, 3.6 + Math.random() * 1.4, perch.pos.z - 2.6),
      exitPos: new THREE.Vector3(-side * 9.0, 4.2 + Math.random() * 1.6, perch.pos.z - 3.2),
      flapPhase: Math.random() * Math.PI * 2,
      headTimer: Math.random() * 2.0
    };
    perch.occupied = bird;
    if (startPerched) {
      bird.root.position.copy(perch.pos);
      bird.root.rotation.y = perch.yaw;
    } else {
      bird.root.position.copy(bird.startPos);
    }
    group.add(bird.root);
    activeBirds.push(bird);
  };

  spawnBird('bluejay', true);
  spawnBird('sparrow', true);
  let spawnCooldown = 3.5;

  lighting.onMoodChange((moodId) => {
    if (moodId === 'rainy' && !activeBirds.some((b) => b.speciesId === 'owl')) {
      spawnBird('owl', false);
    }
  });

  function update(dt, elapsed) {
    skyMat.uniforms.topColor.value.copy(lighting.state.skyTop);
    skyMat.uniforms.bottomColor.value.copy(lighting.state.skyBottom);
    celestial.position.copy(lighting.state.celestialPos);
    celestial.scale.setScalar(lighting.state.celestialSize);
    celestial.material.color.copy(lighting.state.celestialColor);
    hillNearMat.color.copy(lighting.state.hillNear);
    hillFarMat.color.copy(lighting.state.hillFar);
    lawn.material.color.copy(lighting.state.hillNear);
    leafMat.color.copy(lighting.state.leafTint);

    // Meadow grass breeze & natural lighting tint
    grassMat.color.copy(lighting.state.hillNear);
    grassUniforms.uTime.value = elapsed;
    grassUniforms.uWind.value = 1.0 + lighting.state.rainOpacity * 0.78;

    // Dusk/night warmth factor driving cottage hearth glow & garden lanterns
    const duskFactor = THREE.MathUtils.clamp(
      ((lighting.state.pendantEmissive - 0.35) / 0.75) * 0.62 + lighting.state.starOpacity * 0.45,
      0,
      1
    );

    // Distant cottage warm amber windows & gentle drifting chimney smoke
    const hearthFlicker = 0.94 + 0.06 * Math.sin(elapsed * 2.7) * Math.cos(elapsed * 1.4);
    cottageWinMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 2.25, duskFactor) * hearthFlicker;
    cottageGlowMat.opacity = THREE.MathUtils.lerp(0.0, 0.24, duskFactor) * hearthFlicker;
    const smokeBaseOpacity = THREE.MathUtils.lerp(0.24, 0.42, duskFactor);
    smokePuffs.forEach((p) => {
      const cycle = (p.phase + elapsed * 0.14) % 1;
      const swayX = Math.sin(elapsed * 0.75 + p.driftSeed) * 0.22 * cycle;
      const swayZ = Math.cos(elapsed * 0.55 + p.driftSeed) * 0.14 * cycle;
      p.mesh.position.set(1.55 - cycle * 1.15 + swayX, 5.25 + cycle * 3.1, -0.55 + swayZ);
      p.mesh.scale.setScalar(0.65 + cycle * 1.55);
      p.mesh.rotation.y = elapsed * 0.3 + p.driftSeed;
      p.mat.opacity = smokeBaseOpacity * Math.sin(cycle * Math.PI);
    });

    // Garden path stake lanterns warm dusk/night glow
    gardenLanterns.forEach((l) => {
      const shimmer = 0.93 + 0.07 * Math.sin(elapsed * 2.9 + l.phase);
      l.glassMat.emissiveIntensity = THREE.MathUtils.lerp(0.16, 2.35, duskFactor) * shimmer;
      l.light.intensity = THREE.MathUtils.lerp(0.0, 1.25, duskFactor) * shimmer;
    });

    // Animated raindrop condensation glass shader
    const rainOpacity = lighting.state.rainOpacity;
    rainGlassPanes.forEach(({ mesh, mat }) => {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uRain.value = rainOpacity;
      mesh.visible = rainOpacity > 0.004;
    });

    // Gentle tree breeze sway
    trees.forEach((c, i) => {
      c.rotation.z = Math.sin(elapsed * 0.75 + i * 1.3) * 0.018;
    });

    starMat.opacity = lighting.state.starOpacity * (0.85 + 0.15 * Math.sin(elapsed * 2.4));
    cloudMat.opacity = THREE.MathUtils.lerp(0.86, 0.25, lighting.state.starOpacity);
    clouds.forEach((c) => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 24) c.position.x = -16;
    });

    rainMat.opacity = lighting.state.rainOpacity;
    if (rainMat.opacity > 0.02) {
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        const m = rainMeta[i];
        m.y -= m.speed * dt; m.x -= 0.45 * dt;
        if (m.y < -0.6) { m.y = 5.4 + Math.random() * 1.8; m.x = -3.0 + Math.random() * 14.0; }
        arr[i * 6 + 0] = m.x; arr[i * 6 + 1] = m.y; arr[i * 6 + 2] = m.z;
        arr[i * 6 + 3] = m.x - 0.06; arr[i * 6 + 4] = m.y - m.len; arr[i * 6 + 5] = m.z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    spawnCooldown -= dt;
    if (spawnCooldown <= 0 && activeBirds.length < 3) {
      spawnBird(null, false);
      spawnCooldown = 3.2 + Math.random() * 3.8;
    }

    for (let i = activeBirds.length - 1; i >= 0; i--) {
      const b = activeBirds[i];
      if (b.mixer) b.mixer.update(dt);

      if (b.state === 'flyIn') {
        b.stateTimer += dt;
        const u = Math.min(b.stateTimer / b.flightDuration, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const prev = b.root.position.clone();
        b.root.position.lerpVectors(b.startPos, b.perch.pos, ease);
        b.root.position.y += Math.sin(u * Math.PI) * 0.9;
        const dir = b.root.position.clone().sub(prev);
        if (dir.lengthSq() > 0.00001) b.root.rotation.y = Math.atan2(dir.x, dir.z);
        if (!b.isGlb) {
          b.flapPhase += dt * 19;
          const flap = Math.sin(b.flapPhase) * 0.85;
          b.wingL.rotation.z = -flap; b.wingR.rotation.z = flap;
        } else {
          b.playClip('Fly');
        }
        if (u >= 1) {
          b.state = 'perched';
          b.stateTimer = 12 + Math.random() * 12;
          b.root.position.copy(b.perch.pos);
          b.root.rotation.set(0, b.perch.yaw, 0);
          if (b.isGlb) b.playClip('Idle');
        }
      } else if (b.state === 'perched') {
        b.stateTimer -= dt;
        if (!b.isGlb) {
          b.wingL.rotation.z = THREE.MathUtils.lerp(b.wingL.rotation.z, 0.35, dt * 8);
          b.wingR.rotation.z = THREE.MathUtils.lerp(b.wingR.rotation.z, -0.35, dt * 8);
          b.headTimer -= dt;
          if (b.headTimer <= 0) {
            b.head.rotation.y = (Math.random() - 0.5) * 0.95;
            b.head.rotation.x = (Math.random() - 0.5) * 0.25;
            b.headTimer = 1.4 + Math.random() * 2.1;
          }
          b.tail.rotation.x = -0.25 + Math.sin(elapsed * 3.1 + i) * 0.1;
        } else {
          b.playClip('Idle');
          b.headTimer -= dt;
          if (b.headTimer <= 0) {
            b.root.rotation.y = b.perch.yaw + (Math.random() - 0.5) * 0.7;
            b.headTimer = 2.0 + Math.random() * 2.5;
          }
        }
        b.root.position.y = b.perch.pos.y + Math.max(0, Math.sin(elapsed * 2.2 + i)) * 0.008;
        if (b.stateTimer <= 0) {
          b.state = 'flyOut'; b.stateTimer = 0;
          b.perch.occupied = null; b.perch = null;
          if (b.isGlb) b.playClip('Fly');
        }
      } else if (b.state === 'flyOut') {
        b.stateTimer += dt;
        const u = Math.min(b.stateTimer / 3.1, 1);
        const prev = b.root.position.clone();
        b.root.position.lerpVectors(prev, b.exitPos, dt * 1.4);
        b.root.position.y += dt * 0.85;
        const dir = b.root.position.clone().sub(prev);
        if (dir.lengthSq() > 0.00001) b.root.rotation.y = Math.atan2(dir.x, dir.z);
        if (!b.isGlb) {
          b.flapPhase += dt * 20;
          const flap = Math.sin(b.flapPhase) * 0.9;
          b.wingL.rotation.z = -flap; b.wingR.rotation.z = flap;
        } else {
          b.playClip('Fly');
        }
        if (u >= 1 || b.root.position.length() > 16) {
          group.remove(b.root);
          activeBirds.splice(i, 1);
        }
      }
    }
  }

  return { group, update, getActiveBirds: () => activeBirds };
}
