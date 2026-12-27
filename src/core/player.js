import * as THREE from 'three';

// Full connected house + backyard bounds
const HOUSE_MIN_X = -2.68;
const HOUSE_MAX_X = 8.68;
const YARD_MIN_X = -3.05;
const YARD_MAX_X = 11.75;
const HOUSE_MIN_Z = -2.18;
const HOUSE_MAX_Z = 17.35;
const PLAYER_RADIUS = 0.27;
const EYE_HEIGHT = 1.58;
const MOVE_SPEED = 3.05;
const ACCEL_RATE = 14.0;
const DECEL_RATE = 12.5;
const MAX_STRAFE_ROLL = 0.011; // ~0.63 deg subtle tilt into strafing
const ROLL_RATE = 9.5;
const BREATH_FREQ = 1.35; // ~4.65s full idle breath cycle
const BREATH_AMP = 0.004; // ±0.004m subtle vertical breathing drift

/**
 * First-person player controller with damped WASD inertia, Pointer Lock look,
 * subtle strafe roll, head-bob, idle breathing drift, and AABB sliding collision.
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
    this.velocity = new THREE.Vector3();
    this.strafeRoll = 0;
    this.bobTimer = 0;
    this.bobAmount = 0;
    this.breathTimer = 0;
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
    this._targetVelocity = new THREE.Vector3();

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
    this.velocity.set(0, 0, 0);
    this.strafeRoll = 0;
    this.isMoving = false;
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
    this.velocity.set(0, 0, 0);
    this.strafeRoll = 0;
    this.isMoving = false;
    this.applyCamera();
  }

  reset() {
    this.position.set(0.0, EYE_HEIGHT, 1.38);
    this.yaw = 0.0;
    this.pitch = -0.04;
    this.bobTimer = 0;
    this.bobAmount = 0;
    this.breathTimer = 0;
    this.clearKeys();
    this.applyCamera();
  }

  update(dt) {
    if (!this.controlsEnabled) return;
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt === 0) return;

    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                   (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const hasInput = fwd !== 0 || strafe !== 0;
    if (hasInput) {
      this._move.set(0, 0, 0);
      this._move.addScaledVector(this._forward, fwd);
      this._move.addScaledVector(this._right, strafe);
      this._move.normalize();

      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.35 : 1.0;
      this._targetVelocity.copy(this._move).multiplyScalar(MOVE_SPEED * sprint);
    } else {
      this._targetVelocity.set(0, 0, 0);
    }

    // Frame-rate-independent damped acceleration & deceleration
    const dampingRate = hasInput ? ACCEL_RATE : DECEL_RATE;
    const velocityBlend = 1 - Math.exp(-dampingRate * safeDt);
    this.velocity.lerp(this._targetVelocity, velocityBlend);
    if (!hasInput && this.velocity.lengthSq() < 1e-6) {
      this.velocity.set(0, 0, 0);
    }

    // Move with axis-separated sliding collision and bleed blocked-axis momentum
    const prevX = this.position.x;
    const prevZ = this.position.z;
    const desiredDx = this.velocity.x * safeDt;
    const desiredDz = this.velocity.z * safeDt;
    this.tryMove(desiredDx, desiredDz);
    const movedX = this.position.x - prevX;
    const movedZ = this.position.z - prevZ;

    if (Math.abs(desiredDx) > 1e-5 && Math.abs(movedX) < 1e-6) {
      this.velocity.x = 0;
    }
    if (Math.abs(desiredDz) > 1e-5 && Math.abs(movedZ) < 1e-6) {
      this.velocity.z = 0;
    }

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const actualSpeed = Math.hypot(movedX, movedZ) / safeDt;
    const speedRatio = THREE.MathUtils.clamp(actualSpeed / MOVE_SPEED, 0, 1.4);

    this.isMoving = speed > 0.08;

    if (speedRatio > 0.04) {
      const bobFreq = speedRatio <= 1.0
        ? 6.0 + 2.5 * speedRatio
        : 8.5 + (speedRatio - 1.0) * (3.0 / 0.35);
      this.bobTimer += safeDt * bobFreq;
    }
    const targetBob = THREE.MathUtils.clamp(speedRatio, 0, 1);
    const bobBlend = 1 - Math.exp(-10.0 * safeDt);
    this.bobAmount = THREE.MathUtils.lerp(this.bobAmount, targetBob, bobBlend);
    if (this.bobAmount < 1e-4 && targetBob === 0) {
      this.bobAmount = 0;
    }

    // Subtle camera roll into actual lateral strafing velocity (levels cleanly at rest)
    const lateralSpeed = this.velocity.dot(this._right);
    const targetRoll = -THREE.MathUtils.clamp(lateralSpeed / MOVE_SPEED, -1, 1) * MAX_STRAFE_ROLL;
    const rollBlend = 1 - Math.exp(-ROLL_RATE * safeDt);
    this.strafeRoll = THREE.MathUtils.lerp(this.strafeRoll, targetRoll, rollBlend);
    if (Math.abs(this.strafeRoll) < 1e-5 && targetRoll === 0) {
      this.strafeRoll = 0;
    }

    // Continuous subtle idle breathing clock (wrapped to preserve float precision)
    this.breathTimer = (this.breathTimer + safeDt * BREATH_FREQ) % (Math.PI * 2);

    this.applyCamera();
  }

  tryMove(dx, dz) {
    // Allow wider X span once outdoors in the Backyard (z >= 8.9)
    const minX = this.position.z >= 8.9 ? YARD_MIN_X : HOUSE_MIN_X;
    const maxX = this.position.z >= 8.9 ? YARD_MAX_X : HOUSE_MAX_X;
    const nextX = THREE.MathUtils.clamp(this.position.x + dx, minX, maxX);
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
    if (z >= 8.85) return 'backyard';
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
    const breathY = Math.sin(this.breathTimer) * BREATH_AMP * (1 - this.bobAmount);
    const rightX = Math.cos(this.yaw) * bobX;
    const rightZ = -Math.sin(this.yaw) * bobX;

    this.camera.position.set(
      this.position.x + rightX,
      EYE_HEIGHT + bobY + breathY,
      this.position.z + rightZ
    );
    this.camera.rotation.set(this.pitch, this.yaw, this.strafeRoll, 'YXZ');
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
