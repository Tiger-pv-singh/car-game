import * as THREE from 'three';
import { createSceneContext } from './core/scene.js';
import { PlayerController } from './core/player.js';
import { InteractSystem } from './core/interact.js';
import { AudioEngine } from './core/audio.js';
import { loadPhotos, loadCatConfig, clearCatConfig } from './core/storage.js';
import { buildRoom } from './world/room.js';
import { LightingManager, MOOD_PRESETS } from './world/lighting.js';
import { buildProps } from './world/props.js';
import { buildRestOfHouse } from './world/house.js';
import { buildBackyard } from './world/backyard.js';
import { buildWindowExterior } from './world/window.js';
import { StoryEngine, ROOM_LABELS } from './core/story.js';
import { StoryBox } from './ui/storyBox.js';
import { JournalAndMap } from './ui/journal.js';
import { CatCreator } from './ui/catCreator.js';
import { CameraMode } from './modes/cameraMode.js';
import { LaptopMode } from './modes/laptopMode.js';
import { ClosetMode } from './modes/closetMode.js';
import { SofaMode } from './modes/sofaMode.js';
import { PettingHand } from './modes/pettingHand.js';
import { DesktopOS } from './os/desktop.js';
import { createGalleryApp } from './os/apps/gallery.js';
import { createLofiApp } from './os/apps/lofi.js';
import { createSnakeApp, createFlappyApp, createBrickApp } from './os/apps/minigames.js';

/**
 * Mutually exclusive top-level modes:
 * EXPLORE | CARRY | PHOTO | LAPTOP
 */
const MODE = {
  EXPLORE: 'EXPLORE',
  CARRY: 'CARRY',
  PHOTO: 'PHOTO',
  LAPTOP: 'LAPTOP',
  CLOSET: 'CLOSET',
  SOFA: 'SOFA',
  CAT_CREATOR: 'CAT_CREATOR'
};

// --- Bootstrap Core Systems ---
const canvas = document.getElementById('game-canvas');
const { renderer, scene, camera, render, setGradeForMood } = createSceneContext(canvas);
const audio = new AudioEngine();
const room = buildRoom(scene);
const lighting = new LightingManager(scene, renderer, room);
const windowExt = buildWindowExterior(scene, lighting);
const props = buildProps(scene, lighting, room.colliders);
const house = buildRestOfHouse(scene, room.colliders);
const backyard = buildBackyard(scene, room.colliders, lighting);
const player = new PlayerController(camera, canvas, room.colliders);
const interact = new InteractSystem(camera);
const storyBox = new StoryBox(audio);
const story = new StoryEngine(storyBox);
const pettingHand = new PettingHand(scene, camera);

interact.setTargets([...props.interactables, ...house.interactables, ...backyard.interactables, room.windowHitMesh]);

// --- UI Refs ---
const startOverlay = document.getElementById('start-overlay');
const btnStart = document.getElementById('btn-start');
const hudTopLeft = document.getElementById('hud-top-left');
const hudTopRight = document.getElementById('hud-top-right');
const hudHints = document.getElementById('hud-hints');
const hudMode = document.getElementById('hud-mode');
const hudRoom = document.getElementById('hud-room');
const roomCard = document.getElementById('room-card');
const roomCardLabel = document.getElementById('room-card-label');
let roomCardTimer = null;

function showRoomCard(label) {
  if (!roomCard || !roomCardLabel) return;
  roomCardLabel.textContent = label;
  roomCard.classList.add('visible');
  clearTimeout(roomCardTimer);
  roomCardTimer = setTimeout(() => roomCard.classList.remove('visible'), 2300);
}
const hudObjective = document.getElementById('hud-objective');
const hudClean = document.getElementById('hud-clean');
const hudCleanFill = document.getElementById('hud-clean-fill');
const hudPhotos = document.getElementById('hud-photos');
const crosshair = document.getElementById('crosshair');
const interactPrompt = document.getElementById('interact-prompt');
const promptKey = document.getElementById('prompt-key');
const promptText = document.getElementById('prompt-text');
const carryBadge = document.getElementById('carry-badge');
const carryLabel = document.getElementById('carry-label');
const btnMute = document.getElementById('btn-mute');
const btnReset = document.getElementById('btn-reset');
const btnJournal = document.getElementById('btn-journal');
const minimapWrap = document.getElementById('minimap-wrap');
const toastEl = document.getElementById('toast');
const napFadeEl = document.getElementById('nap-fade');
const moodButtons = Array.from(document.querySelectorAll('.pill-btn[data-mood]'));

const FRIDGE_SNACKS = [
  'You sip chilled peach soda. Sweet and fizzy!',
  'You grab a crisp honeycrisp apple from the crisper.',
  'Cold strawberry milk—feels like Sunday morning.',
  'Leftover lemon scone wrapped neatly in wax paper.'
];
const BOOK_NOTES = [
  { speaker: 'ledger', text: '“Blue Jays stash hundreds of acorns each autumn—and still somehow remember most of them.”' },
  { speaker: 'note', text: '“Haiku tucked in page 44: Soft rain taps the glass / ginger cat curls on the rug / warm tea waits for dusk.”' },
  { speaker: 'ledger', text: '“Barn and Night Owls hunt by sound alone; one feather edge is combed silently for midnight flight.”' },
  { speaker: 'note', text: '“Margin note: Never rush a morning when the oak floor is warm with sunlight.”' }
];
let snackIdx = 0;
let bookIdx = 0;
let napping = false;

// --- State ---
let started = false;
let currentMode = MODE.EXPLORE;
let currentRoomId = 'bedroom';
let carriedItem = null;
let celebratedClean = false;
let toastTimer = null;

story.onObjectiveChange = (text) => {
  if (hudObjective) hudObjective.textContent = text;
};

function showToast(msg, isError = false) {
  toastEl.textContent = msg;
  toastEl.classList.toggle('error', isError);
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

function updateCleanHUD() {
  const stats = props.getCleanStats();
  hudClean.textContent = `Clean: ${stats.percent}%`;
  hudCleanFill.style.width = `${stats.percent}%`;
  if (started) story.onCleanProgress(stats.percent);
  if (stats.percent === 100 && !celebratedClean) {
    celebratedClean = true;
    audio.playFanfare();
    showToast('Room sparkling clean! 100% — time to relax.');
  }
}

function updatePhotoHUD(count = loadPhotos().length) {
  hudPhotos.textContent = `Photos: ${count}`;
  cameraMode.setPhotoCount(count);
}

function syncMoodButtons(moodId) {
  moodButtons.forEach((b) => b.classList.toggle('active', b.dataset.mood === moodId));
}

const SVG_VOL_ON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
const SVG_VOL_OFF = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function syncMuteIcon() {
  btnMute.innerHTML = audio.muted ? SVG_VOL_OFF : SVG_VOL_ON;
}

function setMode(next) {
  currentMode = next;
  hudMode.textContent = next;
  const showCross = started && (next === MODE.EXPLORE || next === MODE.CARRY);
  crosshair.classList.toggle('hidden', !showCross);
  carryBadge.classList.toggle('hidden', next !== MODE.CARRY);
  const hideHud = !started || next === MODE.PHOTO || next === MODE.LAPTOP || next === MODE.CLOSET || next === MODE.SOFA || next === MODE.CAT_CREATOR;
  hudTopLeft.classList.toggle('hidden', hideHud);
  hudTopRight.classList.toggle('hidden', hideHud);
  hudHints.classList.toggle('hidden', hideHud);
  if (minimapWrap) {
    minimapWrap.classList.toggle('hidden', hideHud);
  }
  if (hideHud) {
    interactPrompt.classList.add('hidden');
  }
}

// --- Laptop OS & Modes ---
const desktop = new DesktopOS({
  lighting,
  audio,
  apps: [
    createGalleryApp(),
    createLofiApp(audio, lighting),
    createSnakeApp(),
    createFlappyApp(),
    createBrickApp()
  ],
  onPhotosChanged: () => updatePhotoHUD()
});

const cameraMode = new CameraMode({
  camera,
  renderer,
  scene,
  player,
  windowExt,
  audio,
  anchorPos: room.windowPhotoAnchor,
  onPhotoSaved: (photos, photo) => {
    updatePhotoHUD(photos.length);
    desktop.notifyPhotosChanged();
    if (photo) story.onBirdPhoto(photo.species, photo.commonName);
  },
  onToast: showToast,
  onExit: () => {
    cameraMode.exit();
    setMode(MODE.EXPLORE);
    player.requestPointerLock();
  }
});
cameraMode.getMoodLabel = () => lighting.getPreset().label;

const laptopMode = new LaptopMode({
  camera,
  player,
  seatPos: room.laptopSeatPos,
  lookAtPos: room.laptopLookAt,
  desktop,
  onEnterAnim: () => props.setLaptopOpen(true),
  onExitAnim: () => props.setLaptopOpen(false),
  onExit: () => {
    laptopMode.exit();
  },
  onExitComplete: () => {
    setMode(MODE.EXPLORE);
  }
});

const closetMode = new ClosetMode({
  scene,
  camera,
  player,
  wardrobe: props.wardrobeCtrl,
  room,
  lighting,
  onConfigChange: (cfg) => {
    pettingHand.applyAppearance(cfg);
  },
  onExit: () => {
    closetMode.exit();
    setMode(MODE.EXPLORE);
  }
});
pettingHand.applyAppearance(closetMode.config);

// Load saved one-time cat configuration (locked after first confirmation!)
let catConfig = loadCatConfig();
props.applyCatConfig(catConfig);

const catCreator = new CatCreator({
  camera,
  catObject: props.cat,
  onPreview: (previewCfg) => {
    props.applyCatConfig(previewCfg);
  },
  onConfirm: (lockedCfg) => {
    catConfig = lockedCfg;
    props.applyCatConfig(catConfig);
    audio.playPurr();
    showToast(`${catConfig.name} is now your companion for this run! ♥`);
    setMode(MODE.EXPLORE);
    showRoomCard('Bedroom');
    try { story.startPrologue(); } catch {}
    try { player.requestPointerLock(); } catch {}
  }
});

const sofaMode = new SofaMode({
  camera,
  player,
  getStatus: () => {
    const p = story.getProgress();
    return {
      mood: lighting.getPreset().label,
      clock: lighting.getMoodTimeString(elapsed),
      clean: props.getCleanStats().percent,
      photos: loadPhotos().length,
      story: `${p.done}/${p.total}`
    };
  },
  onPlayFinale: () => {
    const won = story.tryTriggerFinale();
    if (won) audio.playFanfare();
  },
  onExit: () => {
    setMode(MODE.EXPLORE);
  }
});

const journal = new JournalAndMap({
  story,
  player,
  cat: props.cat,
  audio,
  getStats: () => ({
    clean: props.getCleanStats().percent,
    photos: loadPhotos().length,
    species: story.birdsSeen.size
  }),
  onClose: () => {
    if (currentMode === MODE.EXPLORE || currentMode === MODE.CARRY) {
      player.requestPointerLock();
    }
  }
});

// Sync mood changes across laptop texture, color grade, east garden sky, audio presets, and HUD pills
lighting.onMoodChange((moodId, preset) => {
  props.updateLaptopMood(moodId);
  syncMoodButtons(moodId);
  if (setGradeForMood) setGradeForMood(moodId);
  if (room.eastSkyMat) {
    room.eastSkyMat.color.setHex(
      moodId === 'morning' ? 0xbfe2f2 : moodId === 'golden' ? 0xf2ba8c : 0x1b2942
    );
  }
  if (audio.unlocked) {
    audio.applyMoodMix(preset.defaultRainVol, preset.defaultBirdVol);
  }
});
if (setGradeForMood) setGradeForMood(lighting.targetMood);
audio.onChange((state) => {
  syncMuteIcon();
  props.setRadioVisual(state.radioOn);
});
props.updateLaptopMood(lighting.targetMood);
props.setRadioVisual(audio.radioOn);

// --- Actions ---
function switchMood(moodId) {
  if (!MOOD_PRESETS[moodId]) return;
  audio.unlock();
  audio.playSwitch();
  lighting.setMood(moodId);
  story.onMoodSwitch(moodId);
  showToast(`${MOOD_PRESETS[moodId].label} atmosphere`);
}

function resetRoom() {
  const ok = window.confirm('Reset your entire run? This clears progress and lets you adopt & customize a new cat.');
  if (!ok) return;
  audio.unlock();
  audio.playSwitch();
  if (currentMode === MODE.PHOTO) cameraMode.exit();
  if (currentMode === MODE.LAPTOP) laptopMode.forceExit();
  if (currentMode === MODE.CLOSET) closetMode.exit();
  if (currentMode === MODE.SOFA) sofaMode.forceExit();
  carriedItem = null;
  celebratedClean = false;
  kettleBoiled = false;
  currentRoomId = 'bedroom';
  if (hudRoom) hudRoom.textContent = ROOM_LABELS.bedroom;
  clearCatConfig();
  catConfig = loadCatConfig();
  props.resetItems();
  props.applyCatConfig(catConfig);
  house.reset();
  storyBox.clear();
  story.reset();
  player.reset();
  updateCleanHUD();
  // Re-open the one-time Cat Creator fresh on full run reset!
  setMode(MODE.CAT_CREATOR);
  catCreator.show(catConfig);
}

function dropCarriedItem() {
  if (currentMode !== MODE.CARRY || !carriedItem) return;
  const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const dropPos = player.position.clone().addScaledVector(fwd, 0.85);
  dropPos.x = THREE.MathUtils.clamp(dropPos.x, -2.55, 2.55);
  dropPos.z = THREE.MathUtils.clamp(dropPos.z, -2.10, 2.10);
  dropPos.y = 0.0;
  carriedItem.mesh.position.copy(dropPos);
  carriedItem.mesh.rotation.set(0, player.yaw, 0);
  carriedItem.mesh.userData.enabled = true;
  carriedItem.state = 'loose';
  carriedItem = null;
  audio.playSwitch();
  setMode(MODE.EXPLORE);
}

function handleInteract() {
  if (!started) return;
  if (currentMode === MODE.PHOTO || currentMode === MODE.LAPTOP) return;

  const hit = interact.current;

  if (currentMode === MODE.CARRY && carriedItem) {
    if (hit && hit.data.interactType === 'receptacle') {
      const targetCat = hit.data.category;
      if (targetCat === carriedItem.category) {
        props.placeItemInReceptacle(carriedItem, targetCat);
        audio.playPlace();
        showToast(`Put away ${carriedItem.name}!`);
        carriedItem = null;
        setMode(MODE.EXPLORE);
        updateCleanHUD();
      } else {
        audio.playWrong();
        const needed =
          carriedItem.category === 'trash'
            ? 'Trash Bin'
            : carriedItem.category === 'clothes'
              ? 'Laundry Basket'
              : 'Desk Dish Tray';
        showToast(`Wrong bin! Put ${carriedItem.name} in the ${needed}.`, true);
      }
    } else {
      showToast('Walk to the glowing bin, basket, or tray (or press G to drop).');
    }
    return;
  }

  // EXPLORE mode interactions
  if (!hit) return;
  const type = hit.data.interactType;
  if (type === 'item') {
    const item = props.items.find((i) => i.id === hit.data.itemId);
    if (!item || item.state !== 'loose') return;
    carriedItem = item;
    item.state = 'carried';
    item.mesh.userData.enabled = false;
    carryLabel.textContent = `Carrying: ${item.name}`;
    audio.playPickup();
    setMode(MODE.CARRY);
  } else if (type === 'lamp') {
    const on = lighting.toggleLamp();
    audio.playSwitch();
    showToast(on ? 'Desk lamp switched ON.' : 'Desk lamp switched OFF.');
  } else if (type === 'radio') {
    const on = audio.toggleRadio();
    audio.playSwitch();
    story.onRadioToggle(on);
    showToast(on ? 'Lo-Fi Radio ON ♪' : 'Lo-Fi Radio paused.');
  } else if (type === 'cat') {
    props.catAI.pet();
    pettingHand.startPet(props.cat);
    audio.playPurr();
    story.onPetCat();
    showToast(`${catConfig.name || 'Miso'} purrs happily! ♥`);
  } else if (type === 'closet') {
    story.onOpenCloset();
    setMode(MODE.CLOSET);
    closetMode.enter();
  } else if (type === 'mayaLetter') {
    audio.playPickup();
    story.readMayaLetter();
  } else if (type === 'claraJournal') {
    audio.playPickup();
    story.readClaraJournal();
  } else if (type === 'kettle') {
    kettleBoiled = true;
    house.setKettleOn(true);
    audio.playSwitch();
    story.startKettle();
    showToast('Kettle is warming up for tea! ☕');
  } else if (type === 'mirror') {
    audio.playSwitch();
    story.inspectMirror();
  } else if (type === 'fridge') {
    audio.playPickup();
    showToast(FRIDGE_SNACKS[snackIdx % FRIDGE_SNACKS.length]);
    snackIdx++;
  } else if (type === 'bookshelf') {
    if (audio.playJournal) audio.playJournal();
    else audio.playSwitch();
    storyBox.enqueue(BOOK_NOTES[bookIdx % BOOK_NOTES.length]);
    bookIdx++;
  } else if (type === 'frontDoor') {
    audio.playSwitch();
    const mood = lighting.targetMood;
    const msg =
      mood === 'rainy'
        ? 'Cool rain glistens across the gravel lane. A pair of headlights might appear soon...'
        : mood === 'golden'
          ? 'Warm amber breeze drifts off the coast road. Cedar trees smell sweet.'
          : 'Crisp morning dew sparkles across the front porch. Birdsong echoes down the lane.';
    storyBox.enqueue([{ speaker: 'narrator', text: msg }]);
  } else if (type === 'bath') {
    const on = house.toggleBath();
    audio.playSwitch();
    showToast(on ? 'Running a warm lavender bath... ♨' : 'Turned off the bath tap.');
  } else if (type === 'bed') {
    if (napping) return;
    napping = true;
    if (audio.playUISuccess) audio.playUISuccess();
    if (napFadeEl) napFadeEl.classList.add('active');
    showToast('Taking a cozy catnap...');
    setTimeout(() => {
      const order = ['morning', 'golden', 'rainy'];
      const nextMood = order[(order.indexOf(lighting.targetMood) + 1) % order.length];
      switchMood(nextMood);
      if (napFadeEl) napFadeEl.classList.remove('active');
      napping = false;
    }, 850);
  } else if (type === 'firepit') {
    const lit = backyard.toggleFire();
    audio.playSwitch();
    showToast(lit ? 'Lit the backyard firepit! Warm & crackling.' : 'Extinguished the firepit.');
  } else if (type === 'sofa') {
    setMode(MODE.SOFA);
    sofaMode.enter();
  } else if (type === 'window') {
    setMode(MODE.PHOTO);
    cameraMode.enter(loadPhotos().length);
  } else if (type === 'laptop') {
    story.onLaptopOpen();
    setMode(MODE.LAPTOP);
    laptopMode.enter();
  }
}

// --- Bind UI & Keyboard Events (bulletproof: overlay ALWAYS dismisses immediately!) ---
function enterGame() {
  if (started) return;
  started = true;
  if (startOverlay) {
    startOverlay.classList.add('hidden');
    startOverlay.style.display = 'none';
  }
  try { audio.unlock(); } catch {}
  try { updateCleanHUD(); } catch {}
  try { updatePhotoHUD(); } catch {}
  try {
    if (hudObjective) hudObjective.textContent = story.getObjectiveText();
  } catch {}
  setMode(MODE.EXPLORE);
  if (!catConfig.locked) {
    // One-time start-of-run cat customization (locked after confirming until full run reset!)
    props.cat.position.set(0.08, 0.018, 0.18);
    props.cat.rotation.set(0, 0.35, 0);
    setMode(MODE.CAT_CREATOR);
    catCreator.show(catConfig);
  } else {
    showRoomCard('Bedroom');
    try { story.startPrologue(); } catch {}
    try { player.requestPointerLock(); } catch {}
  }
}

if (btnStart) {
  btnStart.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    enterGame();
  });
}

canvas.addEventListener('click', () => {
  if (!started) return;
  audio.unlock();
  if ((currentMode === MODE.EXPLORE || currentMode === MODE.CARRY) && !player.locked) {
    player.requestPointerLock();
  }
});

moodButtons.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    switchMood(btn.dataset.mood);
  });
});

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.unlock();
  audio.toggleMute();
});

btnReset.addEventListener('click', (e) => {
  e.stopPropagation();
  resetRoom();
});

if (btnJournal) {
  btnJournal.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    journal.toggle();
  });
}
if (minimapWrap) {
  minimapWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    journal.toggle();
  });
}

window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (journal.journalOpen) {
    if (e.code === 'Escape' || e.code === 'KeyJ') {
      e.preventDefault();
      journal.close();
    }
    return;
  }
  if (e.code === 'KeyJ' && (currentMode === MODE.EXPLORE || currentMode === MODE.CARRY)) {
    e.preventDefault();
    audio.unlock();
    journal.open();
    return;
  }
  if (e.code === 'KeyM' && currentMode !== MODE.LAPTOP) {
    audio.unlock();
    audio.toggleMute();
    showToast(audio.muted ? 'Audio muted' : 'Audio unmuted');
    return;
  }
  if (currentMode === MODE.LAPTOP) {
    if (e.code === 'Escape') {
      laptopMode.exit();
    }
    return;
  }
  if (currentMode === MODE.PHOTO || currentMode === MODE.CLOSET || currentMode === MODE.SOFA || currentMode === MODE.CAT_CREATOR) {
    return; // handled inside active mode
  }

  if (e.code === 'KeyF' || e.code === 'Enter') {
    if (storyBox.visible) {
      e.preventDefault();
      audio.unlock();
      storyBox.advance();
      return;
    }
  }
  if (e.code === 'KeyE') {
    e.preventDefault();
    audio.unlock();
    handleInteract();
  } else if (e.code === 'KeyG' || e.code === 'KeyQ') {
    if (currentMode === MODE.CARRY) dropCarriedItem();
  } else if (e.code === 'Digit1') {
    switchMood('morning');
  } else if (e.code === 'Digit2') {
    switchMood('golden');
  } else if (e.code === 'Digit3') {
    switchMood('rainy');
  }
});

// --- Carry Item Position Helper ---
const _carryForward = new THREE.Vector3();
const _carryRight = new THREE.Vector3();
function updateCarriedItem(elapsed) {
  if (currentMode !== MODE.CARRY || !carriedItem) return;
  camera.getWorldDirection(_carryForward);
  _carryRight.crossVectors(_carryForward, camera.up).normalize();
  const target = camera.position
    .clone()
    .addScaledVector(_carryForward, 0.72)
    .addScaledVector(_carryRight, 0.22);
  target.y -= 0.16 + Math.sin(elapsed * 4.2) * 0.012;
  carriedItem.mesh.position.lerp(target, 0.35);
  carriedItem.mesh.rotation.y = player.yaw + 0.3;
}

// --- Contextual Crosshair Prompt ---
function updateInteractPrompt() {
  if (!started || (currentMode !== MODE.EXPLORE && currentMode !== MODE.CARRY) || pettingHand.isPetting()) {
    interactPrompt.classList.add('hidden');
    return;
  }
  const hit = interact.update();
  if (!hit) {
    crosshair.classList.remove('active');
    interactPrompt.classList.add('hidden');
    return;
  }

  if (currentMode === MODE.CARRY && carriedItem) {
    if (hit.data.interactType === 'receptacle') {
      const match = hit.data.category === carriedItem.category;
      crosshair.classList.toggle('active', match);
      promptKey.textContent = 'E';
      promptText.textContent = match ? `Place in ${hit.data.label}` : `${hit.data.label} (wrong bin)`;
      interactPrompt.classList.remove('hidden');
    } else {
      crosshair.classList.remove('active');
      interactPrompt.classList.add('hidden');
    }
    return;
  }

  crosshair.classList.add('active');
  promptKey.textContent = 'E';
  promptText.textContent = hit.data.label || 'Interact';
  interactPrompt.classList.remove('hidden');
}

// --- Main Loop ---
let prevTime = performance.now();
let elapsed = 0;
let stepTimer = 0;
let kettleBoiled = false;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min((now - prevTime) / 1000, 0.05);
  prevTime = now;
  elapsed += dt;

  // Always animate cozy atmosphere, curtains, birds, backyard firepit, kettle steam, bin lids, dust motes, hand & cat rig
  lighting.update(dt);
  if (room.updateCurtains) room.updateCurtains(elapsed);
  windowExt.update(dt, elapsed);
  backyard.update(dt, elapsed);
  if (currentMode !== MODE.CAT_CREATOR) props.catAI.update(dt, elapsed);
  props.updateEffects(dt, elapsed);
  pettingHand.update(dt);
  const st = story.getProgress();
  house.update(dt, elapsed, sofaMode.channel, {
    mood: lighting.getPreset().label,
    clock: lighting.getMoodTimeString(elapsed),
    clean: props.getCleanStats().percent,
    photos: loadPhotos().length,
    story: `${st.done}/${st.total}`
  }, currentRoomId);

  // Hide bottom-left key hints cleanly while parchment story box is open (zero overlap!)
  if (hudHints && started && (currentMode === MODE.EXPLORE || currentMode === MODE.CARRY)) {
    hudHints.classList.toggle('hidden', storyBox.visible);
  }

  if (started) {
    if (currentMode === MODE.EXPLORE || currentMode === MODE.CARRY) {
      if (!journal.journalOpen) {
        player.update(dt);
        if (player.isMoving && audio.playFootstep) {
          stepTimer -= dt;
          if (stepTimer <= 0) {
            const surf = currentRoomId === 'kitchen' || currentRoomId === 'bathroom' ? 'tile' : 'wood';
            audio.playFootstep(surf);
            stepTimer = 0.44;
          }
        } else {
          stepTimer = 0.14;
        }
      }
      const roomId = player.getCurrentRoom();
      if (roomId !== currentRoomId) {
        currentRoomId = roomId;
        const rLabel = ROOM_LABELS[roomId] || roomId;
        if (hudRoom) hudRoom.textContent = rLabel;
        showRoomCard(rLabel);
        story.onEnterRoom(roomId);
      }

      // Spatial proximity audio mixing (rain louder near windows / outdoors, radio warmest in bedroom, kettle in kitchen!)
      if (audio.setSpatialLevels) {
        const px = player.position.x;
        const pz = player.position.z;
        const distWin = Math.min(Math.hypot(px - 0, pz + 2.5), Math.hypot(px - 6, pz + 2.5));
        const distRadio = Math.hypot(px + 2.6, pz + 0.25);
        const distKettle = Math.hypot(px - 4.55, pz - 8.28);
        const outdoors = roomId === 'backyard';
        audio.setSpatialLevels({
          rainProx: outdoors ? 1.25 : THREE.MathUtils.clamp(1.25 - distWin * 0.11, 0.36, 1.25),
          radioProx: outdoors ? 0.14 : THREE.MathUtils.clamp(1.0 - distRadio * 0.085, 0.28, 1.0),
          radioMuffle: roomId === 'bedroom' ? 1.0 : roomId === 'hallway' ? 0.68 : outdoors ? 0.28 : 0.42,
          kettleProx: kettleBoiled ? THREE.MathUtils.clamp(1.0 - distKettle * 0.22, 0, 1) : 0
        });
      }

      journal.updateMiniMap();
      updateCarriedItem(elapsed);
      updateInteractPrompt();
      props.highlightReceptacle(currentMode === MODE.CARRY && carriedItem ? carriedItem.category : null, elapsed);
    } else if (currentMode === MODE.PHOTO) {
      cameraMode.update(dt);
      props.highlightReceptacle(null, elapsed);
    } else if (currentMode === MODE.LAPTOP) {
      laptopMode.update(dt);
      props.highlightReceptacle(null, elapsed);
    } else if (currentMode === MODE.CLOSET) {
      closetMode.update(dt, elapsed);
      props.highlightReceptacle(null, elapsed);
    } else if (currentMode === MODE.SOFA) {
      sofaMode.update(dt, elapsed);
      props.highlightReceptacle(null, elapsed);
    } else if (currentMode === MODE.CAT_CREATOR) {
      catCreator.update(dt);
      props.highlightReceptacle(null, elapsed);
    }
  } else {
    // Live fullscreen diorama title camera — slow cinematic sweep looking out the cozy bedroom window!
    camera.position.set(Math.sin(elapsed * 0.14) * 0.55 - 0.15, 1.54 + Math.sin(elapsed * 0.22) * 0.03, 1.62);
    camera.lookAt(0.15, 1.22, -2.0);
  }

  render(dt);
}

updateCleanHUD();
updatePhotoHUD();
requestAnimationFrame(tick);
