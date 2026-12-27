import * as THREE from 'three';
import { lowPolyMat, createContactShadow } from '../core/scene.js';
import { placeModel } from '../core/models.js';

/**
 * Walkable sunlit/moonlit Backyard behind Elmwood House (X[-3.4..12.2], Z[8.8..17.8]),
 * reached straight through the open Kitchen patio doorway (X[6.1..7.6], Z=8.8)!
 * Features wooden patio deck, draped string lights, interactive crackling firepit,
 * stone path, flower beds, garden bench, trees, birdhouse, birdbath & perimeter fence.
 */
export function buildBackyard(scene, colliders, lighting) {
  const group = new THREE.Group();
  group.name = 'backyard';
  scene.add(group);

  const interactables = [];

  // Lush backyard lawn
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(17.5, 11.0),
    lowPolyMat(0x5e8f57, { roughness: 0.96 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(4.4, -0.02, 13.8);
  lawn.receiveShadow = true;
  group.add(lawn);

  // Wooden Back Patio Deck outside the Kitchen South Door (X: 5.0..9.2, Z: 8.8..12.0)
  const deckWood = lowPolyMat(0x9a6d48, { roughness: 0.84 });
  const darkWood = lowPolyMat(0x5c4230, { roughness: 0.88 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 3.2), deckWood);
  deck.position.set(7.1, 0.02, 10.4);
  deck.receiveShadow = true;
  group.add(deck);

  // Patio deck corner posts & glowing string fairy lights!
  const posts = [
    [5.1, 11.9],
    [9.1, 11.9],
    [5.1, 8.95],
    [9.1, 8.95]
  ];
  posts.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 0.12), darkWood);
    post.position.set(px, 1.28, pz);
    post.castShadow = true;
    group.add(post);
  });

  const patioBulbs = [];
  const addStringLine = (a, b, count = 8) => {
    const pts = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = THREE.MathUtils.lerp(a[0], b[0], t);
      const z = THREE.MathUtils.lerp(a[1], b[1], t);
      const y = 2.48 - Math.sin(t * Math.PI) * 0.22;
      pts.push(new THREE.Vector3(x, y, z));
      if (i > 0 && i < count - 1) {
        const bm = new THREE.MeshStandardMaterial({
          color: 0xfff0c8,
          emissive: 0xffb85c,
          emissiveIntensity: 1.5,
          roughness: 0.2
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), bm);
        bulb.position.set(x, y - 0.04, z);
        group.add(bulb);
        patioBulbs.push(bulb);
      }
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3b2d23 })));
  };
  addStringLine([5.1, 8.95], [5.1, 11.9], 7);
  addStringLine([9.1, 8.95], [9.1, 11.9], 7);
  addStringLine([5.1, 11.9], [9.1, 11.9], 9);
  addStringLine([5.1, 8.95], [9.1, 11.9], 9);

  // Stone Stepping Path leading from patio deck to the Firepit clearing
  const stoneMat = lowPolyMat(0x9a948a, { roughness: 0.94 });
  [[6.4, 12.6], [5.6, 13.3], [4.6, 13.9], [3.5, 14.3]].forEach(([sx, sz], i) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 6), stoneMat);
    st.position.set(sx, 0.0, sz);
    st.rotation.y = i * 0.7;
    st.receiveShadow = true;
    group.add(st);
  });

  // --- Interactive Stone Firepit (light/extinguish crackling warm campfire!) ---
  const fireGroup = new THREE.Group();
  fireGroup.position.set(2.4, 0, 14.4);
  fireGroup.userData = { interactType: 'firepit', label: 'Light Backyard Firepit' };
  const fHit = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 10), new THREE.MeshBasicMaterial({ visible: false }));
  fHit.position.y = 0.35;
  fireGroup.add(fHit);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), lowPolyMat(i % 2 ? 0x7c766d : 0x69645c));
    rock.position.set(Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62);
    rock.scale.y = 0.7;
    rock.castShadow = true;
    fireGroup.add(rock);
  }
  const ashBed = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.06, 10), lowPolyMat(0x2c2826));
  ashBed.position.y = 0.03;
  fireGroup.add(ashBed);
  [0.4, -0.5, 1.3].forEach((rot) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.62, 7), lowPolyMat(0x4f3524));
    log.rotation.z = Math.PI / 2 - 0.18;
    log.rotation.y = rot;
    log.position.y = 0.14;
    fireGroup.add(log);
  });

  const flameGroup = new THREE.Group();
  const flames = [];
  [[0, 0, 0.22, 0.44, 0xff8c2b], [-0.12, 0.08, 0.14, 0.3, 0xffbe3b], [0.11, -0.06, 0.15, 0.34, 0xf25c29]].forEach(([fx, fz, r, h, col]) => {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 6),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
    );
    f.position.set(fx, h / 2 + 0.12, fz);
    flameGroup.add(f);
    flames.push(f);
  });
  const fireLight = new THREE.PointLight(0xff9b42, 0, 9.0, 1.6);
  fireLight.position.set(0, 0.85, 0);
  flameGroup.add(fireLight);
  flameGroup.visible = false;
  fireGroup.add(flameGroup);

  // Rising campfire sparks
  const sparks = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    s.visible = false;
    fireGroup.add(s);
    sparks.push({ mesh: s, phase: i / 8 });
  }

  let fireLit = true; // Start cozy and crackling!
  flameGroup.visible = true;
  fireGroup.userData.label = 'Extinguish Backyard Firepit';
  group.add(fireGroup);
  interactables.push(fireGroup);
  colliders.push({ minX: 1.72, maxX: 3.08, minZ: 13.72, maxZ: 15.08, label: 'firepit' });

  // Cozy Garden Bench overlooking the firepit
  const bench = new THREE.Group();
  bench.position.set(0.35, 0, 14.4);
  bench.rotation.y = Math.PI / 2;
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.44), deckWood);
  bSeat.position.y = 0.46; bSeat.castShadow = true;
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.06), deckWood);
  bBack.position.set(0, 0.72, -0.19); bBack.rotation.x = -0.12;
  [-0.6, 0.6].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.38), darkWood);
    leg.position.set(bx, 0.23, 0);
    bench.add(leg);
  });
  bench.add(bSeat, bBack);
  group.add(bench);
  const benchAo = createContactShadow(1.6, 0.7, 0.3);
  benchAo.position.set(0.35, 0.008, 14.4); benchAo.rotation.z = Math.PI / 2;
  group.add(benchAo);
  colliders.push({ minX: 0.05, maxX: 0.65, minZ: 13.65, maxZ: 15.15, label: 'bench' });

  // Raised Wildflower Garden Beds along West yard edge
  const addFlowerBed = (x, z, w, d) => {
    const bed = new THREE.Group();
    bed.position.set(x, 0, z);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), darkWood);
    frame.position.y = 0.14;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.06, d - 0.16), lowPolyMat(0x4a3525));
    soil.position.y = 0.27;
    bed.add(frame, soil);
    const flowerColors = [0xf29cb8, 0xffe066, 0xf4ece1, 0x9bb8e8, 0xe88b6b];
    for (let i = 0; i < 9; i++) {
      const fx = (Math.random() - 0.5) * (w - 0.4);
      const fz = (Math.random() - 0.5) * (d - 0.4);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), lowPolyMat(0x52824f));
      bush.position.set(fx, 0.36, fz);
      const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), lowPolyMat(flowerColors[i % flowerColors.length]));
      bloom.position.set(fx, 0.47, fz);
      bed.add(bush, bloom);
    }
    group.add(bed);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, label: 'flowerbed' });
  };
  addFlowerBed(-1.85, 11.4, 2.2, 1.15);
  addFlowerBed(10.5, 13.8, 2.0, 2.8);

  // Polyfork Birdbath & Birdhouse in the Backyard too!
  placeModel(group, 'birdhouse-post-66d6c1', { x: 8.85, y: 0, z: 16.0, rotY: -0.6, colliders, colliderPad: -0.1 });
  placeModel(group, 'garden-birdbath-9671de', { x: -1.45, y: 0, z: 15.8, rotY: 0.4, colliders, colliderPad: -0.1 });

  // Perimeter Cedar Fence enclosing X[-3.4..12.2], Z[8.8..17.8]
  const fenceMat = lowPolyMat(0x7c5c43, { roughness: 0.9 });
  const addFenceRun = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const count = Math.max(2, Math.floor(len / 0.85));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 0.11), fenceMat);
      post.position.set(THREE.MathUtils.lerp(x1, x2, t), 0.72, THREE.MathUtils.lerp(z1, z2, t));
      post.castShadow = true;
      group.add(post);
    }
    [0.52, 1.12].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, len), fenceMat);
      rail.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2);
      rail.rotation.y = ang;
      group.add(rail);
    });
  };
  addFenceRun(-3.4, 8.8, -3.4, 17.8);
  addFenceRun(-3.4, 17.8, 12.2, 17.8);
  addFenceRun(12.2, 17.8, 12.2, 8.8);
  addFenceRun(9.1, 8.8, 12.2, 8.8);

  // Backyard Trees framing the view
  const byTrees = [];
  const addYardTree = (x, z, scale = 1) => {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 3.2 * scale, 7), darkWood);
    tr.position.y = 1.6 * scale; tr.castShadow = true; t.add(tr);
    const can = new THREE.Group();
    [[0, 3.4, 0, 1.25], [-0.7, 2.9, 0.3, 0.9], [0.7, 3.0, -0.3, 0.85]].forEach(([cx, cy, cz, r]) => {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), lowPolyMat(0x52804d));
      c.position.set(cx * scale, cy * scale, cz * scale); c.castShadow = true; can.add(c);
    });
    t.add(can);
    group.add(t);
    byTrees.push(can);
  };
  addYardTree(-2.6, 16.9, 1.05);
  addYardTree(11.1, 16.8, 1.15);
  addYardTree(4.6, 18.8, 1.35);

  // Glowing patio dusk/night mood tint
  return {
    group,
    interactables,
    toggleFire() {
      fireLit = !fireLit;
      flameGroup.visible = fireLit;
      sparks.forEach((s) => (s.mesh.visible = fireLit));
      fireGroup.userData.label = fireLit ? 'Extinguish Backyard Firepit' : 'Light Backyard Firepit';
      return fireLit;
    },
    update(dt, elapsed) {
      const nightBoost = lighting.targetMood === 'rainy' ? 2.1 : lighting.targetMood === 'golden' ? 1.6 : 0.4;
      patioBulbs.forEach((b, i) => {
        b.material.emissiveIntensity = nightBoost * (0.9 + 0.1 * Math.sin(elapsed * 2.5 + i));
      });
      byTrees.forEach((c, i) => {
        c.rotation.z = Math.sin(elapsed * 0.8 + i * 1.4) * 0.02;
      });
      if (fireLit) {
        flames.forEach((f, i) => {
          f.scale.y = 0.85 + Math.sin(elapsed * 11 + i * 2.1) * 0.24;
          f.rotation.y = elapsed * 2.0 + i;
        });
        fireLight.intensity = (lighting.targetMood === 'rainy' ? 2.6 : 1.7) * (0.9 + 0.1 * Math.sin(elapsed * 9.5));
        sparks.forEach((s, i) => {
          const cyc = (s.phase + elapsed * 0.55) % 1;
          s.mesh.visible = true;
          s.mesh.position.set(
            Math.sin(elapsed * 2.5 + i * 1.7) * 0.26,
            0.35 + cyc * 1.55,
            Math.cos(elapsed * 2.2 + i * 1.3) * 0.26
          );
          s.mesh.scale.setScalar(1 - cyc * 0.8);
        });
      } else {
        fireLight.intensity = 0;
        sparks.forEach((s) => (s.mesh.visible = false));
      }
    }
  };
}
