import * as THREE from 'three';

/**
 * Handles smooth camera transition into/out of the desk laptop seat
 * and toggles the full-screen ChillOS overlay with Pointer Lock release.
 */
export class LaptopMode {
  constructor({ camera, player, seatPos, lookAtPos, desktop, onEnterAnim, onExitAnim, onExit, onExitComplete }) {
    this.camera = camera;
    this.player = player;
    this.seatPos = seatPos.clone();
    this.lookAtPos = lookAtPos.clone();
    this.desktop = desktop;
    this.onEnterAnim = onEnterAnim;
    this.onExitAnim = onExitAnim;
    this.onExit = onExit;
    this.onExitComplete = onExitComplete;

    this.active = false;
    this.phase = 'idle'; // 'idle' | 'entering' | 'open' | 'exiting'
    this.t = 0;
    this.duration = 0.92;

    this.startPos = new THREE.Vector3();
    this.startQuat = new THREE.Quaternion();
    this.seatQuat = new THREE.Quaternion();

    // Compute exact quaternion looking at laptop screen
    const tmp = camera.clone();
    tmp.position.copy(this.seatPos);
    tmp.lookAt(this.lookAtPos);
    this.seatQuat.copy(tmp.quaternion);

    this.overlay = document.getElementById('laptop-os');
    this.desktop.onExitRequest = () => {
      if (this.onExit) this.onExit();
    };
  }

  enter() {
    if (this.active) return;
    this.active = true;
    this.phase = 'entering';
    this.t = 0;

    this.player.savePose();
    this.player.controlsEnabled = false;
    this.player.clearKeys();
    this.player.exitPointerLock();

    this.startPos.copy(this.camera.position);
    this.startQuat.copy(this.camera.quaternion);
    if (this.onEnterAnim) this.onEnterAnim();
  }

  exit() {
    if (!this.active || this.phase === 'exiting') return;
    this.desktop.hide();
    this.overlay.classList.add('hidden');
    this.phase = 'exiting';
    this.t = 0;
    this.startPos.copy(this.camera.position);
    this.startQuat.copy(this.camera.quaternion);
    if (this.onExitAnim) this.onExitAnim();
  }

  forceExit() {
    if (!this.active) return;
    this.desktop.hide();
    this.overlay.classList.add('hidden');
    this.phase = 'idle';
    this.active = false;
    this.player.controlsEnabled = true;
    if (this.onExitAnim) this.onExitAnim();
  }

  update(dt) {
    if (!this.active) return;

    if (this.phase === 'entering') {
      this.t += dt;
      const u = Math.min(this.t / this.duration, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      this.camera.position.lerpVectors(this.startPos, this.seatPos, ease);
      this.camera.quaternion.slerpQuaternions(this.startQuat, this.seatQuat, ease);

      if (u >= 0.78 && this.overlay.classList.contains('hidden')) {
        this.overlay.classList.remove('hidden');
        this.desktop.show();
      }
      if (u >= 1) {
        this.phase = 'open';
      }
    } else if (this.phase === 'exiting') {
      this.t += dt;
      const u = Math.min(this.t / 0.52, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      const restorePos = this.player.savedPos;
      const restoreCam = this.camera.clone();
      restoreCam.position.copy(restorePos);
      restoreCam.rotation.set(this.player.savedPitch, this.player.savedYaw, 0, 'YXZ');

      this.camera.position.lerpVectors(this.startPos, restorePos, ease);
      this.camera.quaternion.slerpQuaternions(this.startQuat, restoreCam.quaternion, ease);

      if (u >= 1) {
        this.phase = 'idle';
        this.active = false;
        this.player.restorePose();
        this.player.controlsEnabled = true;
        if (this.onExitComplete) this.onExitComplete();
      }
    }
  }
}
