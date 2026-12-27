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
  [[-10, -2.5, -18, 12, 5.5, 6], [6, -2.2, -16, 13, 4.8, 6], [19, -2.6, -20, 13, 6.2, 6]].forEach(([x, y, z, sx, sy, sz]) => {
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
