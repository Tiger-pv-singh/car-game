import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { placeModel } from '../core/models.js';
import { createCanvasTexture, createContactShadow, lowPolyMat } from '../core/scene.js';
import { drawTVChannel } from '../os/apps/tvGames.js';

/**
 * Furnishes the rest of Cedar Lane House using Polyfork Open Plan GLB models
 * at EXACT vertex-measured coordinates (no ceiling-clipped fixtures, no blocked doorways!).
 */
export function buildRestOfHouse(scene, colliders) {
  const group = new THREE.Group();
  group.name = 'house-furnishings';
  scene.add(group);

  const interactables = [];

  // Subtle realistic mirror sheen texture (cool glass reflection gradient)
  const mirrorTex = createCanvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#eef6f9');
    g.addColorStop(0.28, '#c6dbe2');
    g.addColorStop(0.5, '#e8f3f6');
    g.addColorStop(0.75, '#b6cdd6');
    g.addColorStop(1, '#dcebef');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Soft diagonal window glint
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, 0);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(0, h * 0.62);
    ctx.lineTo(0, h * 0.34);
    ctx.closePath();
    ctx.fill();
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    map: mirrorTex,
    metalness: 0.88,
    roughness: 0.08
  });

  // --- Interactive Story Clues (exact furniture surface heights!) ---
  // 1) Maya's Letter on Hallway Sideboard (sideboard top = y 0.85)
  const letterGroup = new THREE.Group();
  letterGroup.position.set(-1.35, 0.86, 2.86);
  letterGroup.rotation.y = 0.28;
  letterGroup.userData = { interactType: 'mayaLetter', label: "Read Maya's Letter" };
  const envelope = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.16), lowPolyMat(0xfff4e1));
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 10), lowPolyMat(0xd96f5f));
  seal.position.set(0, 0.01, 0.01);
  const letterGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.19, 20),
    new THREE.MeshBasicMaterial({ color: 0xffc88a, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  letterGlow.rotation.x = -Math.PI / 2;
  letterGlow.position.y = -0.005;
  letterGroup.add(envelope, seal, letterGlow);
  group.add(letterGroup);
  interactables.push(letterGroup);

  // 2) Clara's Bird Journal on Living Room Coffee Table (coffee table top = y 0.40)
  const journalGroup = new THREE.Group();
  journalGroup.position.set(6.75, 0.42, 0.22);
  journalGroup.rotation.y = -0.22;
  journalGroup.userData = { interactType: 'claraJournal', label: "Read Clara's Bird Journal" };
  const jCover = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.31), lowPolyMat(0x527a5d));
  const jPages = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.29), lowPolyMat(0xf5ebd8));
  jPages.position.x = 0.008;
  const jRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.04, 0.33), lowPolyMat(0xd97d5f));
  jRibbon.position.set(0.03, 0.002, 0);
  const jGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.23, 20),
    new THREE.MeshBasicMaterial({ color: 0x9be2b8, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
  );
  jGlow.rotation.x = -Math.PI / 2;
  jGlow.position.y = -0.015;
  journalGroup.add(jCover, jPages, jRibbon, jGlow);
  group.add(journalGroup);
  interactables.push(journalGroup);

  // 3) Stovetop Copper Kettle sitting FLUSH on Kitchen Hob (hob top = y 0.96)
  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(4.55, 0.96, 8.28);
  kettleGroup.userData = { interactType: 'kettle', label: 'Put the Tea Kettle On' };
  const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.16, 14), lowPolyMat(0xc97b52, { metalness: 0.68, roughness: 0.30, flatShading: false }));
  kBody.position.y = 0.08;
  const kLid = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lowPolyMat(0xdca077, { metalness: 0.65, roughness: 0.26, flatShading: false }));
  kLid.position.y = 0.16;
  const kKnob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), lowPolyMat(0x2d2926));
  kKnob.position.y = 0.22;
  const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 14, Math.PI), lowPolyMat(0x2d2926));
  kHandle.position.y = 0.17;
  const kSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.11, 8), lowPolyMat(0xc97b52, { metalness: 0.65, roughness: 0.3 }));
  kSpout.position.set(0.12, 0.11, 0);
  kSpout.rotation.z = -0.7;
  const kGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.20, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd58f, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
  );
  kGlow.rotation.x = -Math.PI / 2;
  kGlow.position.y = 0.008;
  kettleGroup.add(kBody, kLid, kKnob, kHandle, kSpout, kGlow);
  group.add(kettleGroup);
  interactables.push(kettleGroup);

  const steamGroup = new THREE.Group();
  steamGroup.position.set(4.71, 1.13, 8.28);
  steamGroup.visible = false;
  const steamPuffs = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.045, 0),
      new THREE.MeshBasicMaterial({ color: 0xf7f5f0, transparent: true, opacity: 0.45 })
    );
    steamGroup.add(puff);
    steamPuffs.push(puff);
  }
  group.add(steamGroup);

  // 4) Living Room Sofa Sit & TV hit proxies (both Sofa AND TV let you sit & play!)
  const sofaHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.05, 1.05),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  sofaHit.position.set(6.75, 0.55, 1.28);
  sofaHit.userData = { interactType: 'sofa', label: 'Sit on Sofa & Watch TV' };
  group.add(sofaHit);
  interactables.push(sofaHit);

  // Live glowing 3D TV screen sitting 0.003m flush on flat-screen-television panel front (z = +0.033)
  const tv3dCanvas = document.createElement('canvas');
  tv3dCanvas.width = 256;
  tv3dCanvas.height = 144;
  const tv3dCtx = tv3dCanvas.getContext('2d');
  const tv3dTex = new THREE.CanvasTexture(tv3dCanvas);
  tv3dTex.colorSpace = THREE.SRGBColorSpace;
  const tvScreen3d = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.56),
    new THREE.MeshBasicMaterial({ map: tv3dTex })
  );
  tvScreen3d.position.set(6.50, 0.94, -1.944);
  tvScreen3d.userData = { interactType: 'sofa', label: 'Watch TV & Play Console Games' };
  group.add(tvScreen3d);
  interactables.push(tvScreen3d);

  // Animated Round Wall Clock in Living Room (north wall above doorway/window side)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(3.85, 2.04, -2.46);
  const cRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 20), lowPolyMat(0x5b4230));
  cRim.rotation.x = Math.PI / 2;
  const cFace = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.055, 20), lowPolyMat(0xf7f0e4));
  cFace.rotation.x = Math.PI / 2;
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.01), lowPolyMat(0x2d2926));
  minHand.position.set(0, 0.05, 0.034);
  const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.16, 0.01), lowPolyMat(0xd96f5f));
  secHand.position.set(0, 0.05, 0.04);
  clockGroup.add(cRim, cFace, minHand, secHand);
  group.add(clockGroup);
  let tv3dAcc = 0;

  // 5) Real Framed Bathroom Mirror above Vanity Basin (guarantees a crisp visible mirror at eye level!)
  const bathMirrorGroup = new THREE.Group();
  bathMirrorGroup.position.set(-2.96, 1.56, 6.45);
  bathMirrorGroup.rotation.y = Math.PI / 2;
  bathMirrorGroup.userData = { interactType: 'mirror', label: 'Look in Bathroom Mirror' };

  const bmFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.78, 0.055), lowPolyMat(0xc8a37b));
  bmFrame.castShadow = true;
  let bmGlass;
  try {
    bmGlass = new Reflector(new THREE.PlaneGeometry(0.76, 0.66), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0xdce6ea
    });
  } catch {
    bmGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.66), mirrorGlassMat);
  }
  bmGlass.position.z = 0.032;
  // Subtle warm LED vanity bar above mirror (blooms softly!)
  const bmLightBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.035, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe8bd, emissiveIntensity: 1.65, roughness: 0.25 })
  );
  bmLightBar.position.set(0, 0.44, 0.04);
  bathMirrorGroup.add(bmFrame, bmGlass, bmLightBar);
  group.add(bathMirrorGroup);
  interactables.push(bathMirrorGroup);

  // --- Soft Ground Contact-AO Shadow Decals (eliminates "floating furniture" look!) ---
  const aoSpecs = [
    [-1.86, 0.92, 2.35, 1.65, 0.36], // Bed
    [-2.66, -0.25, 0.65, 0.65, 0.3], // Nightstand
    [2.48, -0.32, 0.95, 1.65, 0.34], // Desk
    [-2.25, -2.14, 1.25, 0.78, 0.36], // Wardrobe
    [-0.78, 2.12, 1.22, 0.72, 0.34], // Dresser
    [-1.35, 2.86, 1.75, 0.72, 0.32], // Hallway Sideboard
    [6.75, 1.28, 2.25, 1.22, 0.36], // Living Room Sofa
    [6.75, 0.22, 1.42, 0.80, 0.30], // Coffee Table
    [3.82, -0.25, 0.96, 0.96, 0.32], // Armchair
    [6.50, -1.98, 2.25, 0.72, 0.34], // Media Unit
    [4.55, 6.45, 2.05, 1.15, 0.36], // Kitchen Island
    [7.35, 6.65, 1.20, 2.05, 0.34], // Dining Table
    [-0.95, 8.20, 1.98, 0.98, 0.36], // Bath
    [-2.66, 6.45, 0.72, 1.25, 0.32] // Vanity
  ];
  aoSpecs.forEach(([x, z, w, d, op]) => {
    const sh = createContactShadow(w, d, op);
    sh.position.set(x, 0.008, z);
    group.add(sh);
  });

  // --- Cozy Storytelling Clutter (Slippers, Fruit Bowl, Cutting Board, Soap, Towels, Coaster) ---
  // Bedroom slippers beside bed
  [-0.10, 0.10].forEach((ox, i) => {
    const slip = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, 0.22), lowPolyMat(0xc88e74));
    slip.position.set(-1.35 + ox * 1.4, 0.022, 1.82 + i * 0.03);
    slip.rotation.y = i === 0 ? 0.18 : -0.14;
    slip.castShadow = true;
    group.add(slip);
  });
  // Desk coaster & ceramic pen cup (revealed neatly with the office desk!)
  const deskClutter = new THREE.Group();
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.008, 12), lowPolyMat(0xa5744a));
  coaster.position.set(2.38, 0.755, -0.58);
  const penCup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.095, 9), lowPolyMat(0x6d9387));
  penCup.position.set(2.60, 0.798, -0.64);
  const pen1 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5), lowPolyMat(0xd9b168));
  pen1.position.set(2.60, 0.85, -0.64); pen1.rotation.z = 0.25;
  deskClutter.add(coaster, penCup, pen1);
  group.add(deskClutter);

  // Kitchen Island cutting board + citrus fruit bowl + spice jars
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.024, 0.28), lowPolyMat(0x9b6f47));
  board.position.set(4.18, 0.805, 6.42); board.rotation.y = 0.08;
  group.add(board);
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.075, 14), lowPolyMat(0xf0e9df, { roughness: 0.3, flatShading: false }));
  fruitBowl.position.set(4.85, 0.83, 6.48);
  group.add(fruitBowl);
  [[0, 0.05, 0, 0xf29f4b], [-0.06, 0.04, 0.05, 0x8fb569], [0.06, 0.04, -0.04, 0xf5d45e], [0.05, 0.06, 0.05, 0xe06852]].forEach(([ox, oy, oz, col]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 9, 8), lowPolyMat(col, { roughness: 0.45, flatShading: false }));
    f.position.set(4.85 + ox, 0.83 + oy, 6.48 + oz);
    group.add(f);
  });
  [[0x8c5a3c, 5.20], [0xb88f5c, 5.31], [0x6e8c72, 5.42]].forEach(([col, sx]) => {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 8), lowPolyMat(col, { roughness: 0.4 }));
    jar.position.set(sx, 1.05, 8.20);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 8), lowPolyMat(0xcfa878));
    lid.position.set(sx, 1.11, 8.20);
    group.add(jar, lid);
  });

  // Bathroom Vanity soap dispenser + toothbrush cup + rolled towels beside tub
  const soapBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.14, 10), lowPolyMat(0xb67b4b, { roughness: 0.28, flatShading: false }));
  soapBottle.position.set(-2.72, 0.94, 6.18);
  const soapPump = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.02), lowPolyMat(0x2d2926));
  soapPump.position.set(-2.70, 1.02, 6.18);
  const tbCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.095, 10), lowPolyMat(0xeef4f6, { roughness: 0.3 }));
  tbCup.position.set(-2.72, 0.92, 6.72);
  const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 5), lowPolyMat(0x7ca296));
  brush.position.set(-2.72, 0.97, 6.72); brush.rotation.z = -0.22;
  group.add(soapBottle, soapPump, tbCup, brush);
  [0, 0.13].forEach((ox, i) => {
    const towel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 10), lowPolyMat(i === 0 ? 0xf2ebe0 : 0xa6c0bd));
    towel.rotation.z = Math.PI / 2;
    towel.position.set(-1.98, 0.06, 7.62 + ox);
    group.add(towel);
  });

  // Dedicated soft light washing the bathroom mirror & vanity
  const mirrorLight = new THREE.PointLight(0xfff4df, 0.75, 4.0, 1.5);
  mirrorLight.position.set(-2.55, 1.85, 6.45);
  group.add(mirrorLight);

  // 6) Interactive Kitchen Fridge (grab chilled snacks & drinks!)
  const fridgeHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
  fridgeHit.position.set(1.72, 0.95, 8.36);
  fridgeHit.userData = { interactType: 'fridge', label: 'Open Fridge (Grab Snack)' };
  group.add(fridgeHit);
  interactables.push(fridgeHit);

  // 7) Interactive Living Room Bookshelf (random bird facts & cozy haikus!)
  const bookHit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 1.15), new THREE.MeshBasicMaterial({ visible: false }));
  bookHit.position.set(8.56, 1.1, -0.55);
  bookHit.userData = { interactType: 'bookshelf', label: "Browse Eli's Books" };
  group.add(bookHit);
  interactables.push(bookHit);

  // 8) Interactive Front Door (check porch weather & gravel lane!)
  const frontDoorHit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.18, 1.06), new THREE.MeshBasicMaterial({ visible: false }));
  frontDoorHit.position.set(-2.88, 1.09, 3.60);
  frontDoorHit.userData = { interactType: 'frontDoor', label: 'Peek Out Front Door' };
  group.add(frontDoorHit);
  interactables.push(frontDoorHit);

  // 9) Interactive Bathroom Tub (toggle warm lavender bath steam!)
  const bathHit = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.80), new THREE.MeshBasicMaterial({ visible: false }));
  bathHit.position.set(-0.95, 0.36, 8.20);
  bathHit.userData = { interactType: 'bath', label: 'Run Warm Lavender Bath' };
  group.add(bathHit);
  interactables.push(bathHit);

  const bathSteamGroup = new THREE.Group();
  bathSteamGroup.position.set(-0.95, 0.74, 8.20);
  bathSteamGroup.visible = false;
  const bathSteamPuffs = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({ color: 0xf4f8fa, transparent: true, opacity: 0.32 })
    );
    bathSteamGroup.add(p);
    bathSteamPuffs.push(p);
  }
  group.add(bathSteamGroup);
  let bathRunning = false;

  let kettleOn = false;
  const glowRings = [letterGlow, jGlow, kGlow];

  // --- Load All Polyfork Open Plan GLB Models (EXACT measured Y & clear doorways!) ---
  const plantsToSway = [];
  const trackPlant = (p) => p.then((obj) => { if (obj) plantsToSway.push({ obj, baseRot: obj.rotation.z }); });

  const loads = [
    // === HALLWAY & FRONT ENTRY (completely open from X=-2.2 to X=8.5!) ===
    placeModel(group, 'sideboard-dd343b', { x: -1.35, z: 2.86, rotY: 0, colliders }),
    placeModel(group, 'woven-storage-basket-983d80', { x: -2.42, z: 2.88, rotY: 0.4 }),
    // Moved Dressing Mirror flush against the North Hallway wall (X=2.55, Z=2.84) -> ZERO doorway blocking!
    placeModel(group, 'dressing-mirror-7c0871', { x: 2.55, z: 2.84, rotY: 0, ground: true, colliders, colliderPad: -0.08 }),
    // framed-wall-art ALREADY has vertex Y in [1.20, 1.90] -> y:0, ground:false!
    placeModel(group, 'framed-wall-art-d2c8a2', { x: 7.40, y: 0.0, z: 2.60, rotY: 0, ground: false }),
    trackPlant(placeModel(group, 'floor-houseplant-8fad17', { x: 8.35, z: 3.95, rotY: -0.6, colliders, colliderPad: -0.15 })),
    // ceiling-pendant ALREADY has vertex Y in [-0.56, 2.60] -> y:0.40 puts cord flush on y=3.0 ceiling!
    placeModel(group, 'ceiling-pendant-d21307', { x: 2.40, y: 0.40, z: 3.60, ground: false }),

    // === LIVING ROOM (wide open entry lane straight from archway X=4.4..5.4!) ===
    placeModel(group, 'wool-rug-ab2bd1', { x: 6.75, y: 0.0, z: 0.20, rotY: Math.PI / 2, scale: 0.9, castShadow: false }),
    placeModel(group, 'sofa-9c0e7e', { x: 6.75, z: 1.28, rotY: Math.PI, colliders }),
    placeModel(group, 'throw-blanket-f1ab26', { x: 7.25, y: 0.46, z: 1.26, rotY: 0.4, ground: false }),
    placeModel(group, 'coffee-table-acc698', { x: 6.75, z: 0.22, rotY: 0, colliders }),
    placeModel(group, 'lounge-armchair-5a72ca', { x: 3.82, z: -0.25, rotY: Math.PI / 2 - 0.25, colliders }),
    placeModel(group, 'arc-floor-lamp-fa0b5f', { x: 8.15, z: 1.48, rotY: -2.2, colliders, colliderPad: -0.05 }),
    placeModel(group, 'low-media-unit-645e61', { x: 6.50, z: -1.98, rotY: 0, colliders }),
    placeModel(group, 'flat-screen-television-97b1f3', { x: 6.50, y: 0.45, z: -1.98, rotY: 0, ground: true }),
    placeModel(group, 'alcove-bookcase-83894d', { x: 8.58, z: -0.55, rotY: -Math.PI / 2, colliders }),
    trackPlant(placeModel(group, 'floor-houseplant-8fad17', { x: 8.32, z: -1.92, rotY: 0.5, colliders, colliderPad: -0.15 })),
    trackPlant(placeModel(group, 'floor-houseplant-8fad17', { x: 3.55, z: -1.92, rotY: 1.2, colliders, colliderPad: -0.15 })),
    placeModel(group, 'ceiling-pendant-d21307', { x: 6.40, y: 0.40, z: 0.20, ground: false }),

    // === KITCHEN & DINING NOOK (wide open entrance straight through archway!) ===
    placeModel(group, 'fridge-freezer-fb9b5a', { x: 1.72, z: 8.36, rotY: Math.PI, colliders }),
    placeModel(group, 'built-in-oven-housing-d292c6', { x: 2.50, z: 8.38, rotY: Math.PI, colliders }),
    placeModel(group, 'base-cabinet-run-71d050', { x: 3.45, z: 8.36, rotY: Math.PI, colliders }),
    placeModel(group, 'base-cabinet-run-71d050', { x: 4.45, z: 8.36, rotY: Math.PI, colliders }),
    placeModel(group, 'base-cabinet-run-71d050', { x: 5.45, z: 8.36, rotY: Math.PI, colliders }),
    // worktop-run & hob ALREADY have vertices starting at y=0.85 -> place at y:0.0!
    placeModel(group, 'worktop-run-643552', { x: 3.45, y: 0.0, z: 8.36, rotY: Math.PI, ground: false }),
    placeModel(group, 'worktop-run-643552', { x: 4.45, y: 0.0, z: 8.36, rotY: Math.PI, ground: false }),
    placeModel(group, 'worktop-run-643552', { x: 5.45, y: 0.0, z: 8.36, rotY: Math.PI, ground: false }),
    placeModel(group, 'kitchen-sink-7ea438', { x: 3.55, y: 0.72, z: 8.32, rotY: Math.PI, ground: false }),
    placeModel(group, 'hob-01fe88', { x: 4.55, y: 0.0, z: 8.30, rotY: Math.PI, ground: false }),
    placeModel(group, 'extractor-hood-04a9b8', { x: 4.55, y: 0.35, z: 8.38, rotY: Math.PI, ground: false }),
    // Island sized cleanly so BOTH north entrance AND south cooking aisle stay wide open!
    placeModel(group, 'kitchen-island-47f4c8', { x: 4.55, z: 6.45, rotY: 0, scale: 0.88, colliders }),
    placeModel(group, 'bar-stool-878f03', { x: 4.05, z: 5.76, rotY: 0 }),
    placeModel(group, 'bar-stool-878f03', { x: 5.02, z: 5.76, rotY: 0 }),
    placeModel(group, 'dining-table-7af83a', { x: 7.35, z: 6.65, rotY: Math.PI / 2, colliders }),
    placeModel(group, 'dining-chair-530532', { x: 6.55, z: 6.20, rotY: Math.PI / 2 }),
    placeModel(group, 'dining-chair-530532', { x: 6.55, z: 7.10, rotY: Math.PI / 2 }),
    placeModel(group, 'dining-chair-530532', { x: 8.15, z: 6.20, rotY: -Math.PI / 2 }),
    placeModel(group, 'dining-chair-530532', { x: 8.15, z: 7.10, rotY: -Math.PI / 2 }),
    placeModel(group, 'crockery-set-43bd4b', { x: 7.35, y: 0.75, z: 6.65, rotY: 0.3, ground: true }),
    placeModel(group, 'ceiling-pendant-d21307', { x: 7.35, y: 0.40, z: 6.65, ground: false }),

    // === BATHROOM (mirror glass + vanity + exact height towel rail!) ===
    placeModel(group, 'bath-fad968', { x: -0.95, z: 8.20, rotY: 0, colliders }),
    placeModel(group, 'shower-enclosure-a50c16', { x: 0.52, z: 8.12, rotY: -Math.PI / 2, colliders }),
    placeModel(group, 'vanity-basin-unit-3becd9', { x: -2.66, z: 6.45, rotY: Math.PI / 2, colliders }),
    // towel-rail ALREADY has vertex Y in [-0.40, 1.24] -> place at y:0.0!
    placeModel(group, 'towel-rail-81254f', { x: -2.89, y: 0.0, z: 7.55, rotY: Math.PI / 2, ground: false }),
    placeModel(group, 'toilet-2edbd9', { x: 0.65, z: 5.45, rotY: -Math.PI / 2, colliders }),
    placeModel(group, 'area-rug-5c56e2', { x: -1.15, y: 0.01, z: 6.65, rotY: Math.PI / 2, scale: 0.78, castShadow: false })
  ];

  Promise.allSettled(loads).then((results) => {
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length) {
      console.warn('Some Polyfork house models failed to load:', failed.length);
    }
  });

  return {
    group,
    interactables,
    setKettleOn(on) {
      kettleOn = !!on;
      steamGroup.visible = kettleOn;
    },
    toggleBath() {
      bathRunning = !bathRunning;
      bathSteamGroup.visible = bathRunning;
      return bathRunning;
    },
    update(dt, elapsed, tvChannel = 1, tvStatus = { mood: 'Golden', clock: '', clean: 0, photos: 0, story: '0/10' }, currentRoom = 'bedroom') {
      // Only run expensive real-time Reflector mirror pass when standing in the Bathroom! (2× FPS boost!)
      if (bmGlass && bmGlass.isReflector !== undefined) {
        bmGlass.visible = currentRoom === 'bathroom';
      } else if (bmGlass) {
        bmGlass.visible = currentRoom === 'bathroom';
      }
      glowRings.forEach((r, i) => {
        const s = 1 + Math.sin(elapsed * 3.2 + i) * 0.08;
        r.scale.set(s, s, 1);
        r.material.opacity = 0.35 + Math.sin(elapsed * 3.8 + i * 1.3) * 0.22;
      });
      // Animate wall clock hands
      secHand.rotation.z = -(elapsed * 0.1047) % (Math.PI * 2);
      minHand.rotation.z = -(elapsed * 0.01) % (Math.PI * 2);
      // Throttle 3D TV canvas redraw to ~10 FPS for silky smooth framerate
      tv3dAcc += dt;
      if (tv3dAcc >= 0.1) {
        tv3dAcc = 0;
        drawTVChannel(tv3dCtx, 256, 144, tvChannel, elapsed, tvStatus);
        tv3dTex.needsUpdate = true;
      }
      // Subtle living breeze sway on houseplants
      plantsToSway.forEach((p, i) => {
        p.obj.rotation.z = p.baseRot + Math.sin(elapsed * 1.05 + i * 1.7) * 0.012;
      });
      if (kettleOn) {
        steamPuffs.forEach((p, i) => {
          const cycle = (elapsed * 0.85 + i * 0.25) % 1;
          p.position.y = cycle * 0.45;
          p.position.x = Math.sin(elapsed * 2.2 + i) * 0.032;
          p.scale.setScalar(0.6 + cycle * 0.9);
          p.material.opacity = (1 - cycle) * 0.44;
        });
      }
      if (bathRunning) {
        bathSteamPuffs.forEach((p, i) => {
          const cycle = (elapsed * 0.42 + i / bathSteamPuffs.length) % 1;
          p.position.set((i - 2.5) * 0.22 + Math.sin(elapsed * 1.1 + i) * 0.06, cycle * 0.65, Math.cos(elapsed * 0.9 + i) * 0.12);
          p.scale.setScalar(0.75 + cycle * 0.95);
          p.material.opacity = (1 - cycle) * 0.28;
        });
      }
    },
    reset() {
      kettleOn = false;
      bathRunning = false;
      steamGroup.visible = false;
      bathSteamGroup.visible = false;
    }
  };
}
