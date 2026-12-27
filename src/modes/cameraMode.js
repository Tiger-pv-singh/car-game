import * as THREE from 'three';
import { savePhoto } from '../core/storage.js';

const BASE_FOV = 56;
const MIN_FOV = 14;
const MAX_FOV = 58;

/**
 * Telephoto window bird photography mode:
 * - Bounded panning out the north window
 * - Scroll / keyboard (+/-) FOV zoom (1.0x – 4.1x)
 * - Real-time projected species focus detection
 * - JPEG (0.72) snapshot capture with flash, shutter audio, & quota-guarded localStorage save
 */
export class CameraMode {
  constructor({ camera, renderer, scene, player, windowExt, audio, anchorPos, onPhotoSaved, onToast, onExit }) {
    this.camera = camera;
    this.renderer = renderer;
    this.scene = scene;
    this.player = player;
    this.windowExt = windowExt;
    this.audio = audio;
    this.anchorPos = anchorPos;
    this.onPhotoSaved = onPhotoSaved;
    this.onToast = onToast;
    this.onExit = onExit;

    this.active = false;
    this.yaw = 0;
    this.pitch = 0.04;
    this.targetFov = BASE_FOV;
    this.currentFov = BASE_FOV;
    this.normalFov = 62;

    this.detectedBird = null;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;

    // UI elements
    this.overlay = document.getElementById('photo-overlay');
    this.reticle = document.getElementById('vf-reticle');
    this.speciesTag = document.getElementById('vf-species-tag');
    this.zoomEl = document.getElementById('vf-zoom');
    this.countEl = document.getElementById('vf-count');
    this.flashEl = document.getElementById('shutter-flash');

    this._projVec = new THREE.Vector3();
    this._captureCanvas = document.createElement('canvas');
    this._captureCanvas.width = 768;
    this._captureCanvas.height = 432;

    this._bindEvents();
  }

  _bindEvents() {
    this._onWheel = (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.targetFov = THREE.MathUtils.clamp(this.targetFov + e.deltaY * 0.038, MIN_FOV, MAX_FOV);
    };
    this._onMouseMove = (e) => {
      if (!this.active) return;
      const fovScale = this.currentFov / BASE_FOV;
      const sens = 0.0022 * Math.max(0.32, fovScale);
      if (document.pointerLockElement === this.renderer.domElement) {
        this.yaw -= e.movementX * sens;
        this.pitch -= e.movementY * sens;
      } else {
        // Gentle direct panning if not pointer-locked
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        if (Math.abs(dx) < 80 && Math.abs(dy) < 80) {
          this.yaw -= dx * sens * 0.9;
          this.pitch -= dy * sens * 0.9;
        }
      }
      this.yaw = THREE.MathUtils.clamp(this.yaw, -0.78, 0.78);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.36, 0.56);
    };
    this._onClick = (e) => {
      if (!this.active) return;
      if (e.target.closest('button')) return;
      this.capture();
    };
    this._onKeyDown = (e) => {
      if (!this.active) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.capture();
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'KeyZ') {
        this.targetFov = THREE.MathUtils.clamp(this.targetFov - 6, MIN_FOV, MAX_FOV);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'KeyX') {
        this.targetFov = THREE.MathUtils.clamp(this.targetFov + 6, MIN_FOV, MAX_FOV);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (this.onExit) this.onExit();
      }
    };

    window.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('keydown', this._onKeyDown);
    if (this.overlay) this.overlay.addEventListener('click', this._onClick);
  }

  enter(photoCount = 0) {
    this.active = true;
    this.player.savePose();
    this.player.controlsEnabled = false;
    this.player.clearKeys();

    this.yaw = 0;
    this.pitch = 0.04;
    this.targetFov = BASE_FOV;
    this.currentFov = BASE_FOV;

    this.camera.position.copy(this.anchorPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();

    if (this.countEl) this.countEl.textContent = `${photoCount} saved`;
    this.overlay.classList.remove('hidden');
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.overlay.classList.add('hidden');
    this.camera.fov = this.normalFov;
    this.camera.updateProjectionMatrix();
    this.player.restorePose();
    this.player.controlsEnabled = true;
  }

  setPhotoCount(count) {
    if (this.countEl) this.countEl.textContent = `${count} saved`;
  }

  update(dt) {
    if (!this.active) return;
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, this.targetFov, Math.min(dt * 11, 1));
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.anchorPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    const zoomFactor = (MAX_FOV / this.currentFov).toFixed(1);
    if (this.zoomEl) this.zoomEl.textContent = `${zoomFactor}×`;

    // Detect closest visible bird inside viewfinder reticle
    const birds = this.windowExt.getActiveBirds();
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      this._projVec.copy(b.root.position);
      this._projVec.y += 0.14;
      this._projVec.project(this.camera);
      if (this._projVec.z > 1 || this._projVec.z < -1) continue;
      const d = Math.hypot(this._projVec.x, this._projVec.y);
      if (d < 0.42 && d < bestDist) {
        bestDist = d;
        best = { bird: b, ndcDist: d };
      }
    }

    if (best) {
      this.detectedBird = best.bird;
      const inFocus = best.ndcDist < 0.22;
      this.reticle.classList.toggle('locked', inFocus);
      this.speciesTag.textContent = inFocus
        ? `${best.bird.commonName.toUpperCase()} • LOCKED`
        : `${best.bird.commonName.toUpperCase()}`;
    } else {
      this.detectedBird = null;
      this.reticle.classList.remove('locked');
      this.speciesTag.textContent = 'SCANNING...';
    }
  }

  capture() {
    if (!this.active) return;
    // Play shutter flash & audio
    this.audio.playShutter();
    if (this.flashEl) {
      this.flashEl.classList.remove('flash');
      void this.flashEl.offsetWidth;
      this.flashEl.classList.add('flash');
    }

    // Render crisp scene frame directly before readback
    this.renderer.render(this.scene, this.camera);
    const srcCanvas = this.renderer.domElement;
    const dst = this._captureCanvas;
    const ctx = dst.getContext('2d');

    // Center-crop to 16:9 regardless of viewport ratio
    const srcAspect = srcCanvas.width / Math.max(srcCanvas.height, 1);
    const dstAspect = dst.width / dst.height;
    let sx = 0, sy = 0, sw = srcCanvas.width, sh = srcCanvas.height;
    if (srcAspect > dstAspect) {
      sw = srcCanvas.height * dstAspect;
      sx = (srcCanvas.width - sw) / 2;
    } else {
      sh = srcCanvas.width / dstAspect;
      sy = (srcCanvas.height - sh) / 2;
    }
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, dst.width, dst.height);

    const dataUrl = dst.toDataURL('image/jpeg', 0.72);
    const now = new Date();
    const bird = this.detectedBird;
    const photo = {
      id: `bird-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      species: bird ? bird.speciesId : 'scenic',
      commonName: bird ? bird.commonName : 'Window View',
      inFocus: !!bird,
      zoom: Number((MAX_FOV / this.currentFov).toFixed(1)),
      timestamp: now.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      mood: this.getMoodLabel ? this.getMoodLabel() : 'Golden Hour'
    };

    const res = savePhoto(photo);
    if (res.ok) {
      this.setPhotoCount(res.count);
      if (this.onToast) {
        this.onToast(
          bird ? `Captured ${bird.commonName}! Saved to Bird Gallery.` : 'Saved window snapshot to Bird Gallery.'
        );
      }
      if (this.onPhotoSaved) this.onPhotoSaved(res.photos, photo);
    } else {
      if (this.onToast) this.onToast(res.error || 'Could not save photo.', true);
    }
  }

  dispose() {
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.overlay) this.overlay.removeEventListener('click', this._onClick);
  }
}
