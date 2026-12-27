import * as THREE from 'three';
import { createCanvasTexture, lowPolyMat } from '../core/scene.js';

/**
 * Builds the full connected low-poly house shell ("Cedar Lane"):
 * - Bedroom:          X[-3.0, +3.0], Z[-2.5, +2.5]  (north window, door south to hallway)
 * - Living Room:      X[+3.0, +9.0], Z[-2.5, +2.5]  (big north garden window, archway south)
 * - Hallway & Entry:  X[-3.0, +9.0], Z[+2.5, +4.7]  (front door on west wall)
 * - Bathroom:         X[-3.0, +1.2], Z[+4.7, +8.8]  (ceramic tile floor, door north)
 * - Kitchen & Dining: X[+1.2, +9.0], Z[+4.7, +8.8]  (open archway north, east window)
 *
 * All wall segments register exact AABBs so doorways remain wide & unobstructed.
 */
export function buildRoom(scene) {
  const group = new THREE.Group();
  group.name = 'house-shell';
  scene.add(group);

  const colliders = [];
  const addCollider = (minX, maxX, minZ, maxZ, label = '') => {
    colliders.push({ minX, maxX, minZ, maxZ, label });
  };

  // --- Procedural textures ---
  const woodFloorTex = createCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#cda377';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rowH = h / rows;
    const tones = ['#d2aa7f', '#c79b6f', '#d7b288', '#c09366', '#cca276'];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 128;
      for (let c = -1; c < 3; c++) {
        const px = c * 256 + offset;
        ctx.fillStyle = tones[(r * 3 + c + 5) % tones.length];
        ctx.fillRect(px + 2, r * rowH + 2, 252, rowH - 4);
        ctx.fillStyle = 'rgba(72, 44, 20, 0.06)';
        for (let g = 0; g < 3; g++) {
          ctx.fillRect(px + 6, r * rowH + 12 + g * 16, 244, 2);
        }
      }
      ctx.fillStyle = 'rgba(70, 42, 18, 0.22)';
      ctx.fillRect(0, r * rowH, w, 2);
    }
  }, { repeatX: 6, repeatY: 6 });

  const tileFloorTex = createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d8d5cc';
    ctx.fillRect(0, 0, w, h);
    const cells = 4;
    const cs = w / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#e8e4db' : '#dcd7cc';
        ctx.fillRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4);
      }
    }
  }, { repeatX: 3, repeatY: 3 });

  const bathTileTex = createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ccd7da';
    ctx.fillRect(0, 0, w, h);
    const cells = 4;
    const cs = w / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#e4ecee' : '#d2dfe2';
        ctx.fillRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4);
      }
    }
  }, { repeatX: 2.5, repeatY: 2.5 });

  const plasterTex = createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f3ebdf';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 450; i++) {
      const a = 0.015 + Math.random() * 0.025;
      ctx.fillStyle = i % 2 === 0 ? `rgba(175,148,120,${a})` : `rgba(255,252,245,${a})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
  }, { repeatX: 2, repeatY: 1 });

  const H = 3.0;
  const WT = 0.16;
  const wallMat = lowPolyMat(0xf4ecdf, { map: plasterTex, roughness: 0.94, flatShading: false });
  const accentWallMat = lowPolyMat(0xe8dfd0, { map: plasterTex, roughness: 0.94, flatShading: false });
  const bathWallMat = lowPolyMat(0xdfeaec, { roughness: 0.9, flatShading: false });
  const ceilingMat = lowPolyMat(0xfaf5ec, { roughness: 0.96, flatShading: false });
  const trimMat = lowPolyMat(0xeae0cf, { roughness: 0.8 });
  const darkWoodMat = lowPolyMat(0x6b4b34, { roughness: 0.78 });
  const lightWoodMat = lowPolyMat(0xc39467, { roughness: 0.82 });
  const fabricCreamMat = lowPolyMat(0xf2e7d5, { roughness: 0.96 });
  const brassMat = lowPolyMat(0xd5aa58, { roughness: 0.35, metalness: 0.72 });

  const addWall = (x1, x2, z1, z2, y1 = 0, y2 = H, mat = wallMat, collide = true) => {
    const sx = Math.abs(x2 - x1);
    const sz = Math.abs(z2 - z1);
    const sy = y2 - y1;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collide && y1 < 1.5) {
      addCollider(Math.min(x1, x2), Math.max(x1, x2), Math.min(z1, z2), Math.max(z1, z2), 'wall');
    }
    return mesh;
  };

  // --- Floors & Ceiling ---
  const mainFloor = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.12, 11.5),
    new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.82, metalness: 0.02 })
  );
  mainFloor.position.set(3.0, -0.06, 3.15);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  const bathFloor = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.016, 4.1),
    new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.55 })
  );
  bathFloor.position.set(-0.9, 0.004, 6.75);
  bathFloor.receiveShadow = true;
  group.add(bathFloor);

  const kitchenFloor = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.016, 4.1),
    new THREE.MeshStandardMaterial({ map: tileFloorTex, roughness: 0.65 })
  );
  kitchenFloor.position.set(3.3, 0.004, 6.75);
  kitchenFloor.receiveShadow = true;
  group.add(kitchenFloor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.14, 11.7), ceilingMat);
  ceiling.position.set(3.0, H + 0.07, 3.15);
  ceiling.receiveShadow = true;
  group.add(ceiling);

  // --- Outer Perimeter Walls ---
  addWall(-3.0 - WT, -3.0, -2.5, 8.8);
  addWall(9.0, 9.0 + WT, -2.5, 5.8);
  addWall(9.0, 9.0 + WT, 7.8, 8.8);
  addWall(9.0, 9.0 + WT, 5.8, 7.8, 0, 1.0);
  addWall(9.0, 9.0 + WT, 5.8, 7.8, 2.35, H, wallMat, false);
  addWall(-3.0, 9.0, 8.8, 8.8 + WT);

  // North wall (Z = -2.5) with TWO real windows: Bedroom & Living Room
  addWall(-3.16, -1.4, -2.5 - WT, -2.5, 0, H, accentWallMat);
  addWall(-1.4, 1.4, -2.5 - WT, -2.5, 0, 0.85, accentWallMat);
  addWall(-1.4, 1.4, -2.5 - WT, -2.5, 2.40, H, accentWallMat, false);
  addWall(1.4, 4.5, -2.5 - WT, -2.5, 0, H, accentWallMat);
  addWall(4.5, 7.5, -2.5 - WT, -2.5, 0, 0.75, accentWallMat);
  addWall(4.5, 7.5, -2.5 - WT, -2.5, 2.45, H, accentWallMat, false);
  addWall(7.5, 9.16, -2.5 - WT, -2.5, 0, H, accentWallMat);

  // --- Interior Partition Walls (wide open doorways) ---
  addWall(2.92, 3.08, -2.5, 2.5, 0, H, accentWallMat);

  // Z = 2.5 (Bedroom door X[0.45, 1.75], Living archway X[4.15, 5.85])
  addWall(-3.0, 0.45, 2.42, 2.58, 0, H, wallMat);
  addWall(0.45, 1.75, 2.42, 2.58, 2.25, H, wallMat, false);
  addWall(1.75, 4.15, 2.42, 2.58, 0, H, wallMat);
  addWall(4.15, 5.85, 2.42, 2.58, 2.40, H, wallMat, false);
  addWall(5.85, 9.0, 2.42, 2.58, 0, H, wallMat);

  // Z = 4.7 (Bathroom door X[-1.35, -0.05], Kitchen archway X[3.15, 5.55])
  addWall(-3.0, -1.35, 4.62, 4.78, 0, H, wallMat);
  addWall(-1.35, -0.05, 4.62, 4.78, 2.22, H, wallMat, false);
  addWall(-0.05, 3.15, 4.62, 4.78, 0, H, wallMat);
  addWall(3.15, 5.55, 4.62, 4.78, 2.42, H, wallMat, false);
  addWall(5.55, 9.0, 4.62, 4.78, 0, H, wallMat);

  // Bathroom / Kitchen divider
  addWall(1.12, 1.28, 4.7, 8.8, 0, H, bathWallMat);

  const addDoorTrim = (cx, cz, width, height = 2.25) => {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.20), darkWoodMat);
    postL.position.set(cx - width / 2, height / 2, cz);
    const postR = postL.clone();
    postR.position.x = cx + width / 2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.09, 0.22), darkWoodMat);
    top.position.set(cx, height + 0.02, cz);
    group.add(postL, postR, top);
  };
  addDoorTrim(1.10, 2.50, 1.30, 2.25);
  addDoorTrim(5.00, 2.50, 1.70, 2.40);
  addDoorTrim(-0.70, 4.70, 1.30, 2.22);
  addDoorTrim(4.35, 4.70, 2.40, 2.42);

  // Front Door in Hallway (West wall X = -3.0, Z = 3.6)
  const frontFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.28, 1.18), darkWoodMat);
  frontFrame.position.set(-2.96, 1.14, 3.60);
  const frontLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.16, 1.02), lowPolyMat(0x556f63));
  frontLeaf.position.set(-2.94, 1.08, 3.60);
  const frontHandle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), brassMat);
  frontHandle.position.set(-2.88, 1.04, 3.96);
  const doormat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.96), lowPolyMat(0xb68a62));
  doormat.position.set(-2.62, 0.01, 3.60);
  doormat.receiveShadow = true;
  group.add(frontFrame, frontLeaf, frontHandle, doormat);

  // --- Window Frames, Sills & Curtains ---
  const buildWindowTrim = (cx, width, yBot, yTop, includeCurtains = true, includeFairy = false) => {
    const h = yTop - yBot;
    const cy = (yBot + yTop) / 2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.09, 0.28), darkWoodMat);
    top.position.set(cx, yTop, -2.56);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.26, 0.06, 0.42), lightWoodMat);
    sill.position.set(cx, yBot, -2.54);
    sill.receiveShadow = true;
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.26), darkWoodMat);
    left.position.set(cx - width / 2, cy, -2.56);
    const right = left.clone();
    right.position.x = cx + width / 2;
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.035, h, 0.04), darkWoodMat);
    mullV.position.set(cx, cy, -2.58);
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(width, 0.03, 0.04), darkWoodMat);
    mullH.position.set(cx, yBot + h * 0.62, -2.58);
    group.add(top, sill, left, right, mullV, mullH);

    if (includeCurtains) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, width + 0.75, 8), darkWoodMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(cx, yTop + 0.14, -2.38);
      group.add(rod);
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 3; i++) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, h + 0.42, 0.08 + (i % 2) * 0.03), fabricCreamMat);
          p.position.set(cx + side * (width / 2 - 0.02 + i * 0.10), cy - 0.1, -2.38 + (i % 2) * 0.02);
          p.castShadow = true;
          group.add(p);
        }
      });
    }

    if (includeFairy) {
      const fairyBulbs = [];
      const wirePoints = [];
      for (let i = 0; i < 11; i++) {
        const t = i / 10;
        const x = THREE.MathUtils.lerp(cx - width / 2 - 0.15, cx + width / 2 + 0.15, t);
        const y = yTop + 0.08 - Math.sin(t * Math.PI) * 0.16;
        const z = -2.34;
        wirePoints.push(new THREE.Vector3(x, y, z));
        const bMat = new THREE.MeshStandardMaterial({
          color: 0xfff0c8,
          emissive: 0xffc163,
          emissiveIntensity: 0.9,
          roughness: 0.25
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), bMat);
        bulb.position.set(x, y - 0.025, z);
        group.add(bulb);
        fairyBulbs.push(bulb);
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePoints), new THREE.LineBasicMaterial({ color: 0x4c3a2c })));
      return fairyBulbs;
    }
    return [];
  };

  const fairyBulbs = buildWindowTrim(0.0, 2.8, 0.85, 2.40, true, true);
  buildWindowTrim(6.0, 3.0, 0.75, 2.45, true, false);

  // Kitchen East Window trim
  const kSill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 2.15), lightWoodMat);
  kSill.position.set(8.98, 1.0, 6.8);
  const kTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 2.1), darkWoodMat);
  kTop.position.set(9.0, 2.35, 6.8);
  group.add(kSill, kTop);

  // Subtle sunlit garden backing outside kitchen east window
  const eastSky = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 5),
    new THREE.MeshBasicMaterial({ color: 0xd3e8df, side: THREE.DoubleSide })
  );
  eastSky.rotation.y = -Math.PI / 2;
  eastSky.position.set(9.8, 1.8, 6.8);
  group.add(eastSky);

  const windowHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.65, 1.50, 0.18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  windowHitMesh.position.set(0, 1.62, -2.50);
  windowHitMesh.userData = { interactType: 'window', label: 'Look through Window (Photo Mode)' };
  group.add(windowHitMesh);

  // Ceiling pendant in Bedroom + warm room lights across house
  const pendantBulb = addPendant(group, 0.0, 2.52, 0.0, trimMat, darkWoodMat);
  const roomLights = [];
  const addRoomLight = (x, y, z, color, intensity, dist) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.4);
    l.position.set(x, y, z);
    group.add(l);
    roomLights.push(l);
  };
  addRoomLight(6.0, 2.55, 0.2, 0xffdfb0, 1.25, 10.5);
  addRoomLight(2.4, 2.55, 3.6, 0xffe4be, 0.95, 9.0);
  addRoomLight(-0.9, 2.55, 6.7, 0xeef6fa, 1.15, 8.0);
  addRoomLight(5.2, 2.55, 6.6, 0xffe8c4, 1.35, 10.5);

  // Framed procedural posters
  addPoster(group, -2.92, 1.78, 0.92, Math.PI / 2, 0.72, 0.90, darkWoodMat, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#44507a');
    grad.addColorStop(0.55, '#e89b72');
    grad.addColorStop(1, '#f7d694');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#60526c';
    ctx.beginPath();
    ctx.moveTo(0, h); ctx.lineTo(0, h * 0.7); ctx.lineTo(w * 0.38, h * 0.54);
    ctx.lineTo(w * 0.7, h * 0.68); ctx.lineTo(w, h * 0.56); ctx.lineTo(w, h);
    ctx.closePath(); ctx.fill();
  });

  addPoster(group, 2.95, 1.68, 2.60, 0, 0.62, 0.78, darkWoodMat, (ctx, w, h) => {
    ctx.fillStyle = '#f4ecdf';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6b856b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.88);
    ctx.quadraticCurveTo(w * 0.48, h * 0.45, w * 0.52, h * 0.16);
    ctx.stroke();
    ctx.fillStyle = '#759676';
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + side * 34, h * 0.25 + i * 32, 28, 12, side * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return {
    group,
    colliders,
    fairyBulbs,
    pendantBulb,
    roomLights,
    wallMat,
    accentWallMat,
    windowHitMesh,
    windowPhotoAnchor: new THREE.Vector3(0.0, 1.56, -1.78),
    laptopSeatPos: new THREE.Vector3(1.80, 1.24, -0.32),
    laptopLookAt: new THREE.Vector3(2.44, 0.93, -0.32)
  };
}

function addPendant(parent, x, y, z, shadeMat, cordMat) {
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.44, 6), cordMat);
  cord.position.set(x, y + 0.26, z);
  parent.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.19, 12, 1, true), shadeMat);
  shade.position.set(x, y, z);
  parent.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: 0xffd088,
      emissiveIntensity: 0.9,
      roughness: 0.2
    })
  );
  bulb.position.set(x, y - 0.05, z);
  parent.add(bulb);
  return bulb;
}

function addPoster(parent, x, y, z, rotY, w, h, frameMat, drawFn) {
  const tex = createCanvasTexture(256, 320, drawFn);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.035), frameMat);
  frame.position.set(x, y, z);
  frame.rotation.y = rotY;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 })
  );
  art.position.z = 0.02;
  frame.add(art);
  parent.add(frame);
}
