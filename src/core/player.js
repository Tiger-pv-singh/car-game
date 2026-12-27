import * as THREE from 'three';

// Full connected house interior bounds
const HOUSE_MIN_X = -2.68;
const HOUSE_MAX_X = 8.68;
const HOUSE_MIN_Z = -2.18;
const HOUSE_MAX_Z = 8.48;
const PLAYER_RADIUS = 0.27;
const EYE_HEIGHT = 1.58;
const MOVE_SPEED = 3.05;

/**
 * First-person player controller with WASD movement, Pointer Lock look,
 * gentle head-bob, and AABB sliding collision against room bounds & furniture.
 */
export class PlayerController {
  constructor(camera, domElement, colliders = []) {
    this.camera = camera;
    this.domElement = domElement;
    this.colliders = colliders;

    this.position = new THREE.Vector3(0.0, EYE_HEIGHT, 1.38);
    this.yaw = 0.0; // Facing -Z (toward window!)
    this.pitch = -0.04;

    this.keys = new Set();
    this.bobTimer = 0;
    this.bobAmount = 0;
    this.isMoving = false;
    this.locked = false;
    this.controlsEnabled = true;

    this.savedPos = new THREE.Vector3();
    this.savedYaw = 0;
    this.savedPitch = 0;

    // Fallback drag look if pointer lock is denied or released
    this.dragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._move = new THREE.Vector3();

    this._bindEvents();
    this.applyCamera();
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.controlsEnabled) e.preventDefault();
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onMouseMove = (e) => {
      if (!this.controlsEnabled) return;
      const sensitivity = 0.0021;
      if (document.pointerLockElement === this.domElement) {
        this.yaw -= e.movementX * sensitivity;
        this.pitch -= e.movementY * sensitivity;
        this.pitch = THREE.MathUtils.clamp(this.pitch, -1.32, 1.25);
      } else if (this.dragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.yaw -= dx * sensitivity * 1.4;
        this.pitch -= dy * sensitivity * 1.4;
        this.pitch = THREE.MathUtils.clamp(this.pitch, -1.32, 1.25);
      }
    };
    this._onMouseDown = (e) => {
      if (!this.controlsEnabled || e.button !== 0) return;
      if (document.pointerLockElement !== this.domElement) {
        this.dragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };
    this._onMouseUp = () => {
      this.dragging = false;
    };
    this._onPointerLockChange = () => {
      this.locked = document.pointerLockElement === this.domElement;
      if (this.onLockChange) this.onLockChange(this.locked);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.dragging = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    window.addEventListener('blur', this._onBlur);
  }

  requestPointerLock() {
    try {
      if (document.pointerLockElement !== this.domElement && this.domElement.requestPointerLock) {
        const p = this.domElement.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Fallback drag-look stays active if browser denies pointer lock.
    }
  }

  exitPointerLock() {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore exit errors
    }
  }

  clearKeys() {
    this.keys.clear();
    this.dragging = false;
  }

  savePose() {
    this.savedPos.copy(this.position);
    this.savedYaw = this.yaw;
    this.savedPitch = this.pitch;
  }

  restorePose() {
    this.position.copy(this.savedPos);
    this.yaw = this.savedYaw;
    this.pitch = this.savedPitch;
    this.applyCamera();
  }

  reset() {
    this.position.set(0.0, EYE_HEIGHT, 1.38);
    this.yaw = 0.0;
    this.pitch = -0.04;
    this.bobTimer = 0;
    this.bobAmount = 0;
    this.clearKeys();
    this.applyCamera();
  }

  update(dt) {
    if (!this.controlsEnabled) return;

    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                   (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    this._move.set(0, 0, 0);
    if (fwd !== 0 || strafe !== 0) {
      this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this._move.addScaledVector(this._forward, fwd);
      this._move.addScaledVector(this._right, strafe);
      this._move.normalize();

      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.35 : 1.0;
      const step = MOVE_SPEED * sprint * dt;
      this.tryMove(this._move.x * step, this._move.z * step);
      this.isMoving = true;
      this.bobTimer += dt * (sprint > 1 ? 11.5 : 8.5);
      this.bobAmount = THREE.MathUtils.lerp(this.bobAmount, 1, Math.min(dt * 10, 1));
    } else {
      this.isMoving = false;
      this.bobAmount = THREE.MathUtils.lerp(this.bobAmount, 0, Math.min(dt * 10, 1));
    }

    this.applyCamera();
  }

  tryMove(dx, dz) {
    // Axis-separated movement gives silky-smooth sliding along walls & furniture
    const nextX = THREE.MathUtils.clamp(this.position.x + dx, HOUSE_MIN_X, HOUSE_MAX_X);
    if (!this._collides(nextX, this.position.z)) {
      this.position.x = nextX;
    }
    const nextZ = THREE.MathUtils.clamp(this.position.z + dz, HOUSE_MIN_Z, HOUSE_MAX_Z);
    if (!this._collides(this.position.x, nextZ)) {
      this.position.z = nextZ;
    }
  }

  getCurrentRoom() {
    const x = this.position.x;
    const z = this.position.z;
    if (z < 2.5) return x < 3.0 ? 'bedroom' : 'living';
    if (z < 4.7) return 'hallway';
    return x < 1.2 ? 'bathroom' : 'kitchen';
  }

  _collides(x, z) {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (
        x + PLAYER_RADIUS > c.minX &&
        x - PLAYER_RADIUS < c.maxX &&
        z + PLAYER_RADIUS > c.minZ &&
        z - PLAYER_RADIUS < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  applyCamera() {
    const bobY = Math.sin(this.bobTimer) * 0.026 * this.bobAmount;
    const bobX = Math.cos(this.bobTimer * 0.5) * 0.012 * this.bobAmount;
    const rightX = Math.cos(this.yaw) * bobX;
    const rightZ = -Math.sin(this.yaw) * bobX;

    this.camera.position.set(
      this.position.x + rightX,
      EYE_HEIGHT + bobY,
      this.position.z + rightZ
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    window.removeEventListener('blur', this._onBlur);
  }
}
