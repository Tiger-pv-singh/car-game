import * as THREE from 'three';
import { createCanvasTexture, lowPolyMat } from '../core/scene.js';
import { placeModel, loadAnimatedModel } from '../core/models.js';

const CATEGORY_META = {
  trash: { binName: 'Trash Bin', color: 0x6fcf97 },
  clothes: { binName: 'Laundry Basket', color: 0xf2c94c },
  dishes: { binName: 'Dish Tray', color: 0x63b3ed }
};

/**
 * Bedroom props using real Polyfork GLB models (`open-plan-b2ebd3`, `cat-tree`,
 * and fully rigged/animated `cat-option-b-base` playing real Walk/Idle clips!).
 * Also features realistic hinged lid opening + parabolic toss-in animations for
 * the Trash Bin and Laundry Basket so items NEVER clip through closed lids.
 */
export function buildProps(scene, lighting, colliders = []) {
  const group = new THREE.Group();
  group.name = 'props';
  scene.add(group);

  const interactables = [];
  const items = [];
  const receptacles = {};
  const activeTosses = []; // { item, start, mid, end, t, duration, category, hideOnEnd }

  // --- Polyfork Bedroom Furniture (exact flush grounding) ---
  placeModel(group, 'bed-6e10e8', { x: -1.86, z: 0.92, rotY: Math.PI / 2, colliders, colliderPad: -0.04 });
  const bedNapHit = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 1.48), new THREE.MeshBasicMaterial({ visible: false }));
  bedNapHit.position.set(-1.86, 0.41, 0.92);
  bedNapHit.userData = { interactType: 'bed', label: 'Take a Cozy Nap (Advance Time)' };
  group.add(bedNapHit);
  interactables.push(bedNapHit);
  placeModel(group, 'bedside-table-740c6b', { x: -2.66, z: -0.25, rotY: Math.PI / 2, colliders });
  placeModel(group, 'office-desk-021eb3', { x: 2.48, z: -0.32, rotY: -Math.PI / 2, colliders });
  placeModel(group, 'office-chair-7c9874', { x: 1.62, z: -0.32, rotY: Math.PI / 2 });
  placeModel(group, 'chest-of-drawers-cbe3e7', { x: -0.78, z: 2.12, rotY: Math.PI, colliders });
  placeModel(group, 'wool-rug-ab2bd1', { x: -0.10, y: 0.0, z: 0.12, rotY: 0, scale: 0.85, castShadow: false });
  placeModel(group, 'cat-tree-3278e2', { x: 2.46, z: -1.96, rotY: -0.6, colliders, colliderPad: -0.08 });
  placeModel(group, 'cat-food-bowl-584f56', { x: 1.98, z: -1.96, rotY: 0.2 });

  // --- Interactive Openable Wardrobe / Closet (Polyfork wardrobe-f3b2f2) ---
  const wardrobe = new THREE.Group();
  wardrobe.position.set(-2.25, 0, -2.14);
  wardrobe.userData = { interactType: 'closet', label: 'Open Closet (Customize Look & Room)' };
  const wHit = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.1, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
  wHit.position.y = 1.05;
  wardrobe.add(wHit);
  let wDoorL = null;
  let wDoorR = null;
  let wDoorLBase = 0;
  let wDoorRBase = 0;
  let closetOpen = false;
  placeModel(wardrobe, 'wardrobe-f3b2f2', { x: 0, y: 0, z: 0, rotY: 0, colliders }).then((obj) => {
    wDoorL = obj.getObjectByName('door-l');
    wDoorR = obj.getObjectByName('door-r');
    if (wDoorL) wDoorLBase = wDoorL.rotation.y;
    if (wDoorR) wDoorRBase = wDoorR.rotation.y;
  });
  group.add(wardrobe);
  interactables.push(wardrobe);
  const wardrobeCtrl = {
    setOpen(open) { closetOpen = !!open; }
  };

  // --- Subtle drifting sunlit dust motes with SOFT circular bokeh sprite (no square pixels!) ---
  const moteTex = createCanvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 245, 220, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 238, 198, 0.45)');
    g.addColorStop(1, 'rgba(255, 238, 198, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const moteCount = 42;
  const motePos = new Float32Array(moteCount * 3);
  const moteBase = [];
  for (let i = 0; i < moteCount; i++) {
    const bx = -1.6 + Math.random() * 3.2;
    const by = 0.7 + Math.random() * 1.9;
    const bz = -2.2 + Math.random() * 2.8;
    motePos[i * 3] = bx; motePos[i * 3 + 1] = by; motePos[i * 3 + 2] = bz;
    moteBase.push({ x: bx, y: by, z: bz, p: Math.random() * Math.PI * 2 });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: 0xfff3d4,
    size: 0.065,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  // --- Desk Lamp (Polyfork GLB + warm toggleable light bulb hidden until GLB loads!) ---
  const lamp = new THREE.Group();
  lamp.position.set(2.58, 0.75, -0.84);
  lamp.userData = { interactType: 'lamp', label: 'Toggle Desk Lamp' };
  const lHit = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.48, 8), new THREE.MeshBasicMaterial({ visible: false }));
  lHit.position.y = 0.24;
  const lBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffc668, emissiveIntensity: 1.8, roughness: 0.2 })
  );
  lBulb.position.set(0, 0.30, 0);
  lBulb.visible = false;
  lamp.add(lHit, lBulb);
  placeModel(lamp, 'table-lamp-e25998', { x: 0, y: 0, z: 0, rotY: 0 }).then(() => {
    lBulb.visible = true;
  });
  group.add(lamp);
  interactables.push(lamp);
  lighting.attachLampBulb(lBulb);

  // --- Laptop on Desk (screen mounted directly on REAL hinged `lid` node!) ---
  const laptop = new THREE.Group();
  const LAPTOP_BASE_POS = new THREE.Vector3(2.44, 0.75, -0.32);
  laptop.position.copy(LAPTOP_BASE_POS);
  laptop.rotation.y = -Math.PI / 2;
  laptop.userData = { interactType: 'laptop', label: 'Open Laptop (ChillOS)' };
  const lpHit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.36), new THREE.MeshBasicMaterial({ visible: false }));
  lpHit.position.y = 0.16;
  laptop.add(lpHit);

  const makeScreenTex = (top, mid, bot) =>
    createCanvasTexture(256, 160, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(34, 24, 118, 84);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(164, 38, 64, 70);
      ctx.fillStyle = 'rgba(18, 22, 34, 0.72)'; ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = '#ffe1a8'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('ChillOS', 8, h - 6);
    });
  const screenMats = {
    morning: makeScreenTex('#89ccf0', '#e9dec7', '#f7c59d'),
    golden: makeScreenTex('#574b83', '#cb7169', '#f6ba7c'),
    rainy: makeScreenTex('#121e38', '#223859', '#405375')
  };
  const lpScreenMat = new THREE.MeshBasicMaterial({ map: screenMats.golden, side: THREE.FrontSide });
  // Mesh sits flush on the inner side of the lid node (mesh 1: x[-0.156..0.156], y[-0.004..0.004], z[0..0.208])
  const lpScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.286, 0.182), lpScreenMat);
  lpScreen.position.set(0, -0.006, 0.104);
  lpScreen.rotation.x = Math.PI / 2;

  let laptopLid = null;
  let laptopLidBaseX = 0;
  let laptopLidOpenTarget = 0; // 0 = closed/resting, 1 = fully opened up for use!
  let laptopLiftTarget = 0;
  let laptopCurrentOpen = 0;
  let laptopCurrentLift = 0;

  placeModel(laptop, 'laptop-e775ba', { x: 0, y: 0, z: 0, rotY: 0, scale: 1.28 }).then((obj) => {
    laptopLid = obj.getObjectByName('lid');
    if (laptopLid) {
      // Exact matrix angle from GLB is ~ -1.8675 rad (-107° open).
      // Start closed flat over the keyboard (0.0 rad) until the player presses [E] to open it!
      laptopLidBaseX = laptopLid.rotation.x;
      laptopLid.add(lpScreen);
      laptopLid.rotation.x = 0.0;
    }
  });

  const updateLaptopMood = (moodId) => {
    if (screenMats[moodId]) {
      lpScreenMat.map = screenMats[moodId];
      lpScreenMat.needsUpdate = true;
    }
  };
  const setLaptopOpen = (open) => {
    laptopLidOpenTarget = open ? 1 : 0;
    laptopLiftTarget = open ? 1 : 0;
  };
  group.add(laptop);
  interactables.push(laptop);

  // --- Retro Wooden Radio (on Bedside Table, top y = 0.55) ---
  const radio = new THREE.Group();
  radio.position.set(-2.64, 0.55, -0.25);
  radio.rotation.y = Math.PI / 2;
  radio.userData = { interactType: 'radio', label: 'Toggle Lo-Fi Radio' };
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.13), lowPolyMat(0x7c5033));
  rBody.position.y = 0.075; rBody.castShadow = true;
  const rGrille = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.015), lowPolyMat(0xeadbc4));
  rGrille.position.set(-0.05, 0.075, 0.068);
  const rDialMat = new THREE.MeshStandardMaterial({ color: 0xffd584, emissive: 0xffad42, emissiveIntensity: 1.1, roughness: 0.35 });
  const rDial = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.016), rDialMat);
  rDial.position.set(0.08, 0.095, 0.068);
  const rKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), lowPolyMat(0xd5aa58, { metalness: 0.7 }));
  rKnob.rotation.x = Math.PI / 2; rKnob.position.set(0.08, 0.042, 0.072);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 5), lowPolyMat(0xbec2cc, { metalness: 0.8 }));
  antenna.position.set(-0.08, 0.23, -0.02); antenna.rotation.z = 0.22;
  radio.add(rBody, rGrille, rDial, rKnob, antenna);
  group.add(radio);
  interactables.push(radio);
  const setRadioVisual = (isOn) => { rDialMat.emissiveIntensity = isOn ? 1.25 : 0.05; };

  // --- Receptacles with REAL hinged lids & clean placement ---
  const createGuideRing = (radius, color) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 0.055, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
    );
    ring.rotation.x = -Math.PI / 2;
    return ring;
  };

  // 1. Trash Bin (Polyfork kitchen-bin-ac6752 with REAL animated lid!)
  const trashBin = new THREE.Group();
  trashBin.position.set(2.50, 0, 0.78);
  trashBin.userData = { interactType: 'receptacle', category: 'trash', label: 'Trash Bin' };
  const binHit = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.62, 10), new THREE.MeshBasicMaterial({ visible: false }));
  binHit.position.y = 0.31;
  const binRing = createGuideRing(0.28, CATEGORY_META.trash.color);
  binRing.position.y = 0.02;
  trashBin.add(binHit, binRing);
  let binLid = null;
  let binLidBaseRotX = 0;
  let binLidOpenTimer = 0;
  placeModel(trashBin, 'kitchen-bin-ac6752', { x: 0, y: 0, z: 0, rotY: -Math.PI / 2 }).then((obj) => {
    binLid = obj.getObjectByName('lid');
    if (binLid) binLidBaseRotX = binLid.rotation.x;
  });
  group.add(trashBin);
  interactables.push(trashBin);
  receptacles.trash = { mesh: trashBin, ring: binRing, dropPos: new THREE.Vector3(2.50, 0.44, 0.78), placedCount: 0 };

  // 2. Laundry Basket (Polyfork laundry-basket-16ed8e with REAL animated lid!)
  const hamper = new THREE.Group();
  hamper.position.set(-2.36, 0, 1.98);
  hamper.userData = { interactType: 'receptacle', category: 'clothes', label: 'Laundry Basket' };
  const hHit = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.56, 10), new THREE.MeshBasicMaterial({ visible: false }));
  hHit.position.y = 0.28;
  const hRing = createGuideRing(0.32, CATEGORY_META.clothes.color);
  hRing.position.y = 0.02;
  hamper.add(hHit, hRing);
  let basketLid = null;
  let basketLidBaseY = 0;
  let basketLidBaseRotX = 0;
  let basketLidOpenTimer = 0;
  placeModel(hamper, 'laundry-basket-16ed8e', { x: 0, y: 0, z: 0, rotY: 0.4, scale: 1.15 }).then((obj) => {
    basketLid = obj.getObjectByName('lid') || obj.getObjectByName('basket-lid');
    if (basketLid) {
      basketLidBaseY = basketLid.position.y;
      basketLidBaseRotX = basketLid.rotation.x;
    }
  });
  group.add(hamper);
  interactables.push(hamper);
  receptacles.clothes = { mesh: hamper, ring: hRing, dropPos: new THREE.Vector3(-2.36, 0.40, 1.98), placedCount: 0 };

  // 3. Dish Tray on Desk (flush at y = 0.75)
  const dishTray = new THREE.Group();
  dishTray.position.set(2.46, 0.75, 0.20);
  dishTray.userData = { interactType: 'receptacle', category: 'dishes', label: 'Desk Dish Tray' };
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.42), lowPolyMat(0x8c6240));
  tBase.position.y = 0.011; tBase.receiveShadow = true;
  [[-0.20, 0, 0.024, 0.42], [0.20, 0, 0.024, 0.42], [0, -0.20, 0.42, 0.024], [0, 0.20, 0.42, 0.024]].forEach(([rx, rz, rw, rd]) => {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.044, rd), lowPolyMat(0xe8dfd1));
    rim.position.set(rx, 0.022, rz);
    dishTray.add(rim);
  });
  const tRing = createGuideRing(0.28, CATEGORY_META.dishes.color);
  tRing.position.y = 0.026;
  dishTray.add(tBase, tRing);
  group.add(dishTray);
  interactables.push(dishTray);
  receptacles.dishes = { mesh: dishTray, ring: tRing, dropPos: new THREE.Vector3(2.46, 0.773, 0.20), placedCount: 0 };

  // --- Cleanable Items (10 items total) ---
  const createItemMesh = (kind) => {
    const g = new THREE.Group();
    switch (kind) {
      case 'paper': {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), lowPolyMat(0xf4efe4));
        m.position.y = 0.07; m.scale.set(1.1, 0.85, 1.0); m.castShadow = true; g.add(m); break;
      }
      case 'can': {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.14, 10), lowPolyMat(0xd95f5f, { metalness: 0.35, roughness: 0.4 }));
        c.rotation.z = Math.PI / 2 - 0.1; c.position.y = 0.045; c.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), lowPolyMat(0xf3ece4));
        stripe.rotation.z = Math.PI / 2 - 0.1; stripe.position.y = 0.045;
        g.add(c, stripe); break;
      }
      case 'wrapper': {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.19), lowPolyMat(0xe8aa4a));
        bag.position.y = 0.03; bag.castShadow = true;
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.025, 0.08), lowPolyMat(0xc95f3c));
        accent.position.y = 0.032; g.add(bag, accent); break;
      }
      case 'cup': {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.14, 10), lowPolyMat(0xefe6d7));
        body.position.y = 0.07; body.castShadow = true;
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.047, 0.055, 10), lowPolyMat(0x9b6b45));
        sleeve.position.y = 0.07;
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 10), lowPolyMat(0x4d433b));
        lid.position.y = 0.145; g.add(body, sleeve, lid); break;
      }
      case 'hoodie': {
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.28), lowPolyMat(0x5c7c9a));
        torso.position.y = 0.045; torso.castShadow = true;
        const sleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.12), lowPolyMat(0x4f6d8a));
        sleeveL.position.set(-0.18, 0.035, 0.06); sleeveL.rotation.y = 0.4;
        const hood = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), lowPolyMat(0x6c8dab));
        hood.position.set(0, 0.075, -0.11); g.add(torso, sleeveL, hood); break;
      }
      case 'tshirt': {
        const fold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.24), lowPolyMat(0xd98772));
        fold.position.y = 0.028; fold.castShadow = true;
        const puff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.18), lowPolyMat(0xe59985));
        puff.position.set(0.03, 0.052, 0.02); puff.rotation.y = 0.35; g.add(fold, puff); break;
      }
      case 'socks': {
        [-0.05, 0.05].forEach((ox, i) => {
          const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.19), lowPolyMat(0xf4ead8));
          s.position.set(ox, 0.024, i * 0.03); s.rotation.y = i === 0 ? -0.3 : 0.45; s.castShadow = true;
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.047, 0.055), lowPolyMat(0x88a890));
          tip.position.set(0, 0, 0.07); s.add(tip); g.add(s);
        });
        break;
      }
      case 'mug': {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.046, 0.10, 12), lowPolyMat(0x7ca296, { roughness: 0.35, flatShading: false }));
        body.position.y = 0.05; body.castShadow = true;
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0085, 6, 10, Math.PI), lowPolyMat(0x7ca296));
        handle.rotation.z = -Math.PI / 2; handle.position.set(0.048, 0.052, 0);
        const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.01, 10), lowPolyMat(0x4d3424));
        coffee.position.y = 0.092; g.add(body, handle, coffee); break;
      }
      case 'plate': {
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.088, 0.024, 14), lowPolyMat(0xf6f0e4, { roughness: 0.3, flatShading: false }));
        pl.position.y = 0.012; pl.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.010, 6, 16), lowPolyMat(0xd6a580));
        rim.rotation.x = Math.PI / 2; rim.position.y = 0.019; g.add(pl, rim); break;
      }
      case 'bowl': {
        const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.056, 0.076, 12), lowPolyMat(0x9ab0c4, { roughness: 0.32, flatShading: false }));
        bl.position.y = 0.038; bl.castShadow = true;
        const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.010, 0.14), lowPolyMat(0xd4d8e0, { metalness: 0.78, roughness: 0.25 }));
        spoon.position.set(0.02, 0.078, 0.02); spoon.rotation.x = -0.35; spoon.rotation.y = 0.5;
        g.add(bl, spoon); break;
      }
    }
    return g;
  };

  const ITEM_DEFS = [
    { id: 'paper-1', kind: 'paper', name: 'Crumpled Paper', category: 'trash', pos: [1.18, 0.0, 0.65], rotY: 0.5 },
    { id: 'can-1', kind: 'can', name: 'Soda Can', category: 'trash', pos: [-1.45, 0.0, -0.52], rotY: 1.1 },
    { id: 'wrapper-1', kind: 'wrapper', name: 'Snack Wrapper', category: 'trash', pos: [0.35, 0.0, 1.38], rotY: -0.6 },
    { id: 'cup-1', kind: 'cup', name: 'Takeout Cup', category: 'trash', pos: [0.95, 0.0, -1.62], rotY: 0.2 },
    { id: 'hoodie-1', kind: 'hoodie', name: 'Blue Hoodie', category: 'clothes', pos: [-1.42, 0.60, 0.85], rotY: 0.35 },
    { id: 'tshirt-1', kind: 'tshirt', name: 'Peach T-Shirt', category: 'clothes', pos: [-0.92, 0.0, 1.48], rotY: 0.9 },
    { id: 'socks-1', kind: 'socks', name: 'Pair of Socks', category: 'clothes', pos: [-0.55, 0.0, -0.62], rotY: -0.4 },
    { id: 'mug-1', kind: 'mug', name: 'Coffee Mug', category: 'dishes', pos: [0.76, 0.88, -2.40], rotY: 0.4 },
    { id: 'plate-1', kind: 'plate', name: 'Breakfast Plate', category: 'dishes', pos: [-1.62, 0.0, -1.12], rotY: 0.0 },
    { id: 'bowl-1', kind: 'bowl', name: 'Cereal Bowl', category: 'dishes', pos: [-0.78, 0.85, 2.08], rotY: -0.7 }
  ];

  ITEM_DEFS.forEach((def) => {
    const mesh = createItemMesh(def.kind);
    mesh.position.set(...def.pos); mesh.rotation.y = def.rotY;
    mesh.userData = { interactType: 'item', itemId: def.id, category: def.category, label: `Pick up ${def.name}` };
    group.add(mesh); interactables.push(mesh);
    items.push({ ...def, mesh, homePos: new THREE.Vector3(...def.pos), homeRotY: def.rotY, state: 'loose' });
  });

  // --- Wandering Cat ("Miso") with REAL Skeletal Walk / Idle Animations! ---
  const cat = new THREE.Group();
  cat.userData = { interactType: 'cat', label: 'Pet Miso the Cat' };
  const catHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.56), new THREE.MeshBasicMaterial({ visible: false }));
  catHit.position.y = 0.22;
  cat.add(catHit);

  let catMixer = null;
  let catActions = {};
  let catActiveClip = null;
  let catModel = null;
  let currentBreed = null;
  let catScale = 1.32;

  const playCatClip = (name) => {
    if (!catActions[name] || catActiveClip === name) return;
    const prev = catActiveClip ? catActions[catActiveClip] : null;
    const next = catActions[name];
    if (prev) prev.fadeOut(0.24);
    next.reset().setEffectiveWeight(1).fadeIn(0.24).play();
    catActiveClip = name;
  };

  // Cute customizable collar band + tiny bell for cat
  const catCollarMat = lowPolyMat(0xe07a5f, { roughness: 0.45 });
  const catCollar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 6, 14), catCollarMat);
  catCollar.rotation.x = Math.PI / 2 - 0.35;
  catCollar.position.set(0, 0.27, 0.15);
  const catBellMat = lowPolyMat(0xf4c95d, { metalness: 0.85, roughness: 0.25 });
  const catBell = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), catBellMat);
  catBell.position.set(0, 0.21, 0.185);
  cat.add(catCollar, catBell);

  const setCatCollarColor = (hex) => { catCollarMat.color.set(hex); };
  let catLoadSeq = 0;

  const applyCatConfig = (cfg) => {
    if (!cfg) return;
    cat.userData.label = `Pet ${cfg.name || 'Miso'}`;
    if (cfg.collar) catCollarMat.color.set(cfg.collar);
    if (cfg.bell === 'none') {
      catBell.visible = false;
    } else if (cfg.bell) {
      catBell.visible = true;
      catBellMat.color.set(cfg.bell);
    }
    const szMap = { tiny: 1.06, normal: 1.32, chonky: 1.56 };
    const nextScale = szMap[cfg.size] || 1.32;
    catScale = nextScale;
    const sRatio = nextScale / 1.32;
    catCollar.scale.setScalar(sRatio);
    catCollar.position.set(0, 0.27 * sRatio, 0.15 * sRatio);
    catBell.position.set(0, 0.21 * sRatio, 0.185 * sRatio);
    if (catModel) catModel.scale.setScalar(nextScale);

    const breedId = cfg.breed || 'cat-option-b-base';
    if (breedId === currentBreed) return;
    currentBreed = breedId;
    const mySeq = ++catLoadSeq;
    loadAnimatedModel(breedId).then(({ scene: obj, mixer, actions }) => {
      if (mySeq !== catLoadSeq) return;
      if (catModel) cat.remove(catModel);
      obj.scale.setScalar(catScale);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      obj.position.y -= box.min.y;
      cat.add(obj);
      catModel = obj;
      catMixer = mixer;
      catActions = actions;
      catActiveClip = null;
      playCatClip('Idle');
    }).catch(() => {});
  };

  applyCatConfig({ name: 'Miso', breed: 'cat-option-b-base', collar: '#e07a5f', bell: '#f4c95d', size: 'normal' });

  const catWaypoints = [
    new THREE.Vector3(0.08, 0.018, 0.18),   // bedroom rug
    new THREE.Vector3(-0.25, 0.018, -1.10), // bedroom window sunbeam
    new THREE.Vector3(1.10, 0.018, 1.55),   // bedroom doorway
    new THREE.Vector3(1.10, 0.018, 3.55),   // hallway
    new THREE.Vector3(4.95, 0.018, 3.55),   // hallway east
    new THREE.Vector3(4.95, 0.018, 0.90),   // living room open lane
    new THREE.Vector3(4.95, 0.018, 3.55),   // back to hallway
    new THREE.Vector3(1.10, 0.018, 3.55),   // back to bedroom
    new THREE.Vector3(1.10, 0.018, 1.55)
  ];
  cat.position.copy(catWaypoints[0]);
  group.add(cat);
  interactables.push(cat);

  const catAI = {
    wpIndex: 0,
    target: catWaypoints[1].clone(),
    pauseTimer: 1.6,
    happyTimer: 0,
    update(dt, elapsed) {
      if (catMixer) catMixer.update(dt);

      if (this.happyTimer > 0) {
        this.happyTimer = Math.max(0, this.happyTimer - dt);
        playCatClip('Idle');
        if (catModel) {
          catModel.rotation.z = Math.sin(elapsed * 12) * 0.09;
          catModel.position.y = Math.abs(Math.sin(elapsed * 8)) * 0.025;
        }
        return;
      }
      if (catModel) {
        catModel.rotation.z = THREE.MathUtils.lerp(catModel.rotation.z, 0, dt * 6);
        catModel.position.y = THREE.MathUtils.lerp(catModel.position.y, 0, dt * 6);
      }

      if (this.pauseTimer > 0) {
        this.pauseTimer -= dt;
        playCatClip('Idle');
        return;
      }

      const to = this.target.clone().sub(cat.position);
      to.y = 0;
      const dist = to.length();
      if (dist < 0.12) {
        this.wpIndex = (this.wpIndex + 1) % catWaypoints.length;
        this.target.copy(catWaypoints[this.wpIndex]);
        this.pauseTimer = 2.4 + Math.random() * 2.8;
        playCatClip('Idle');
        return;
      }

      playCatClip('Walk');
      const speed = 0.62;
      to.normalize();
      cat.position.addScaledVector(to, Math.min(speed * dt, dist));
      const targetYaw = Math.atan2(to.x, to.z);
      let diff = targetYaw - cat.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cat.rotation.y += diff * Math.min(dt * 4.8, 1);
    },
    pet() { this.happyTimer = 2.1; },
    reset() {
      cat.position.copy(catWaypoints[0]);
      this.wpIndex = 0;
      this.target.copy(catWaypoints[1]);
      this.pauseTimer = 1.6;
      this.happyTimer = 0;
      playCatClip('Idle');
    }
  };

  function updateLidsAndTosses(dt, elapsed) {
    // Animate floating sunlit dust motes
    const arr = moteGeo.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      const m = moteBase[i];
      arr[i * 3 + 0] = m.x + Math.sin(elapsed * 0.4 + m.p) * 0.18;
      arr[i * 3 + 1] = m.y + Math.sin(elapsed * 0.28 + m.p * 1.4) * 0.12;
      arr[i * 3 + 2] = m.z + Math.cos(elapsed * 0.35 + m.p) * 0.14;
    }
    moteGeo.attributes.position.needsUpdate = true;

    // Smoothly open/close Trash Bin lid
    if (binLid) {
      if (binLidOpenTimer > 0) binLidOpenTimer = Math.max(0, binLidOpenTimer - dt);
      const targetRotX = binLidOpenTimer > 0 ? binLidBaseRotX - 1.15 : binLidBaseRotX;
      binLid.rotation.x = THREE.MathUtils.lerp(binLid.rotation.x, targetRotX, Math.min(dt * 9, 1));
    }

    // Smoothly lift/close Laundry Basket lid
    if (basketLid) {
      if (basketLidOpenTimer > 0) basketLidOpenTimer = Math.max(0, basketLidOpenTimer - dt);
      const targetY = basketLidOpenTimer > 0 ? basketLidBaseY + 0.22 : basketLidBaseY;
      const targetRot = basketLidOpenTimer > 0 ? basketLidBaseRotX - 0.65 : basketLidBaseRotX;
      basketLid.position.y = THREE.MathUtils.lerp(basketLid.position.y, targetY, Math.min(dt * 9, 1));
      basketLid.rotation.x = THREE.MathUtils.lerp(basketLid.rotation.x, targetRot, Math.min(dt * 9, 1));
    }

    // Smoothly swing Laptop hinged lid from flat closed (0.0) -> full open (-1.87 rad) & rise slightly!
    laptopCurrentOpen = THREE.MathUtils.lerp(laptopCurrentOpen, laptopLidOpenTarget, Math.min(dt * 4.5, 1));
    laptopCurrentLift = THREE.MathUtils.lerp(laptopCurrentLift, laptopLiftTarget, Math.min(dt * 4.0, 1));
    if (laptopLid) {
      laptopLid.rotation.x = THREE.MathUtils.lerp(0.0, laptopLidBaseX, laptopCurrentOpen);
    }
    laptop.position.y = LAPTOP_BASE_POS.y + laptopCurrentLift * 0.14;
    laptop.position.x = LAPTOP_BASE_POS.x - laptopCurrentLift * 0.12;

    // Smoothly swing Wardrobe / Closet doors wide open!
    if (wDoorL) {
      wDoorL.rotation.y = THREE.MathUtils.lerp(wDoorL.rotation.y, closetOpen ? wDoorLBase - 1.75 : wDoorLBase, Math.min(dt * 5.2, 1));
    }
    if (wDoorR) {
      wDoorR.rotation.y = THREE.MathUtils.lerp(wDoorR.rotation.y, closetOpen ? wDoorRBase + 1.75 : wDoorRBase, Math.min(dt * 5.2, 1));
    }

    // Parabolic toss arcs right into open bins/tray!
    for (let i = activeTosses.length - 1; i >= 0; i--) {
      const tr = activeTosses[i];
      tr.t += dt;
      const u = Math.min(tr.t / tr.duration, 1);
      const inv = 1 - u;
      tr.item.mesh.position.set(
        inv * inv * tr.start.x + 2 * inv * u * tr.mid.x + u * u * tr.end.x,
        inv * inv * tr.start.y + 2 * inv * u * tr.mid.y + u * u * tr.end.y,
        inv * inv * tr.start.z + 2 * inv * u * tr.mid.z + u * u * tr.end.z
      );
      if (tr.hideOnEnd) {
        tr.item.mesh.rotation.x += dt * 4.5;
        tr.item.mesh.scale.setScalar(Math.max(0.15, 1 - Math.max(0, u - 0.5) * 1.6));
      } else {
        tr.item.mesh.rotation.set(0, tr.endRotY * u, 0);
      }
      if (u >= 1) {
        if (tr.hideOnEnd) {
          tr.item.mesh.visible = false;
          tr.item.mesh.scale.setScalar(1);
        } else {
          tr.item.mesh.position.copy(tr.end);
          tr.item.mesh.rotation.set(0, tr.endRotY, 0);
        }
        activeTosses.splice(i, 1);
      }
    }
  }

  function resetItems() {
    activeTosses.length = 0;
    binLidOpenTimer = 0;
    basketLidOpenTimer = 0;
    Object.values(receptacles).forEach((r) => {
      r.placedCount = 0;
      r.ring.material.opacity = 0;
    });
    for (const item of items) {
      item.state = 'loose';
      item.mesh.visible = true;
      item.mesh.scale.setScalar(1);
      item.mesh.position.copy(item.homePos);
      item.mesh.rotation.set(0, item.homeRotY, 0);
      item.mesh.userData.enabled = true;
      if (item.mesh.parent !== group) group.add(item.mesh);
    }
    catAI.reset();
  }

  function highlightReceptacle(category, elapsed) {
    Object.entries(receptacles).forEach(([key, r]) => {
      if (category && key === category) {
        r.ring.material.opacity = 0.55 + Math.sin(elapsed * 6) * 0.25;
        const s = 1 + Math.sin(elapsed * 5) * 0.08;
        r.ring.scale.set(s, s, 1);
      } else {
        r.ring.material.opacity = 0;
        r.ring.scale.set(1, 1, 1);
      }
    });
  }

  function placeItemInReceptacle(item, category) {
    const rec = receptacles[category];
    if (!rec) return;
    item.state = 'placed';
    item.mesh.userData.enabled = false;
    if (item.mesh.parent !== group) group.add(item.mesh);
    const idx = rec.placedCount++;
    const start = item.mesh.position.clone();

    if (category === 'dishes') {
      // Neatly arrange dishes flush onto the wooden Desk Dish Tray (zero clipping!)
      const offsets = [
        [-0.085, 0.0, -0.075], // plate/mug corner
        [0.095, 0.0, 0.08],    // bowl/mug opposite corner
        [0.02, 0.0, -0.01]     // center cleanly
      ];
      const o = offsets[idx % offsets.length];
      const end = new THREE.Vector3(rec.dropPos.x + o[0], rec.dropPos.y + o[1], rec.dropPos.z + o[2]);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(start.y, end.y) + 0.24;
      activeTosses.push({ item, start, mid, end, t: 0, duration: 0.36, category, hideOnEnd: false, endRotY: idx * 0.7 });
    } else if (category === 'trash') {
      // Open real Trash Bin lid, toss straight INSIDE, hide cleanly inside, close lid!
      binLidOpenTimer = 0.95;
      const end = new THREE.Vector3(rec.dropPos.x, rec.dropPos.y - 0.14, rec.dropPos.z);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(start.y, rec.dropPos.y + 0.38);
      activeTosses.push({ item, start, mid, end, t: 0, duration: 0.44, category, hideOnEnd: true, endRotY: 0 });
    } else {
      // Lift real Laundry Basket lid, drop clothes cleanly INSIDE, close lid!
      basketLidOpenTimer = 0.95;
      const end = new THREE.Vector3(rec.dropPos.x, rec.dropPos.y - 0.12, rec.dropPos.z);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(start.y, rec.dropPos.y + 0.36);
      activeTosses.push({ item, start, mid, end, t: 0, duration: 0.44, category, hideOnEnd: true, endRotY: 0 });
    }
  }

  function getCleanStats() {
    const total = items.length;
    const cleaned = items.filter((i) => i.state === 'placed').length;
    return { cleaned, total, percent: total === 0 ? 100 : Math.round((cleaned / total) * 100) };
  }

  return {
    group,
    interactables,
    items,
    receptacles,
    cat,
    catAI,
    laptop,
    wardrobeCtrl,
    setLaptopOpen,
    setCatCollarColor,
    applyCatConfig,
    updateLaptopMood,
    setRadioVisual,
    highlightReceptacle,
    placeItemInReceptacle,
    getCleanStats,
    resetItems,
    updateEffects: updateLidsAndTosses
  };
}
