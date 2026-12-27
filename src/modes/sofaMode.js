import * as THREE from 'three';
import {
  drawTVChannel,
  startTetroGame,
  startBlocManGame,
  startDinoGame,
  startStarWaveGame
} from '../os/apps/tvGames.js';

/**
 * Living Room Sofa Sit Mode & Interactive TV Console Overlay:
 * - Smoothly sits player down on the cozy sofa facing the TV!
 * - Watch 4 animated live TV channels OR play 4 parody retro console games
 *   (TETRO, BLOC-MAN, DINO-HOP, STAR-WAVE).
 * - Trigger Eli & Nora's Final Tape Finale when [10/10] story notes are ready!
 */
export class SofaMode {
  constructor({ camera, player, getStatus, onPlayFinale, onExit }) {
    this.camera = camera;
    this.player = player;
    this.getStatus = getStatus;
    this.onPlayFinale = onPlayFinale;
    this.onExit = onExit;

    this.seatPos = new THREE.Vector3(6.55, 1.08, 1.18);
    this.lookAtPos = new THREE.Vector3(6.50, 0.96, -1.95);
    this.seatQuat = new THREE.Quaternion();
    const tmp = camera.clone();
    tmp.position.copy(this.seatPos);
    tmp.lookAt(this.lookAtPos);
    this.seatQuat.copy(tmp.quaternion);

    this.active = false;
    this.phase = 'idle'; // 'idle' | 'entering' | 'open' | 'exiting'
    this.t = 0;
    this.startPos = new THREE.Vector3();
    this.startQuat = new THREE.Quaternion();

    this.mode = 'tv'; // 'tv' | 'game'
    this.channel = 1;
    this.activeGame = null;
    this.activeGameId = null;

    this.overlay = this._createOverlay();
    document.body.appendChild(this.overlay);
    this.canvas = this.overlay.querySelector('#tv-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.scoreEl = this.overlay.querySelector('#tv-status-line');
    this.hintEl = this.overlay.querySelector('#tv-hint');
    this.finaleBtn = this.overlay.querySelector('#tv-finale-btn');

    this._onKey = (e) => {
      if (!this.active) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.mode === 'game') this.switchToChannel(this.channel);
        else this.exit();
      }
    };
    window.addEventListener('keydown', this._onKey);
  }

  _createOverlay() {
    const el = document.createElement('div');
    el.id = 'tv-overlay';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="tv-shell">
        <div class="tv-top">
          <div class="tv-brand">📺 ELMWOOD TV · SOFA</div>
          <div class="tv-status" id="tv-status-line">CH 01 · Rainy City Lo-Fi</div>
          <div class="tv-top-actions">
            <button class="tv-btn tv-btn-finale" id="tv-finale-btn">📼 Play Final Tape</button>
            <button class="tv-btn" id="tv-stand-btn">↩ Stand Up [Esc]</button>
          </div>
        </div>
        <div class="tv-screen-wrap">
          <canvas id="tv-canvas" width="560" height="330"></canvas>
        </div>
        <div class="tv-controls">
          <div class="tv-group">
            <span class="tv-glabel">Channels</span>
            <button class="tv-chip active" data-ch="1">CH 1 Lo-Fi</button>
            <button class="tv-chip" data-ch="2">CH 2 Fire</button>
            <button class="tv-chip" data-ch="3">CH 3 Home</button>
            <button class="tv-chip" data-ch="4">CH 4 Drift</button>
          </div>
          <div class="tv-group">
            <span class="tv-glabel">Console</span>
            <button class="tv-chip tv-game-chip" data-game="tetro">TETRO</button>
            <button class="tv-chip tv-game-chip" data-game="blocman">BLOC-MAN</button>
            <button class="tv-chip tv-game-chip" data-game="dinohop">DINO-HOP</button>
            <button class="tv-chip tv-game-chip" data-game="starwave">STAR-WAVE</button>
          </div>
        </div>
        <div class="tv-hint" id="tv-hint">Pick a channel to relax or launch a retro console game!</div>
      </div>
    `;

    el.querySelector('#tv-stand-btn').addEventListener('click', () => this.exit());
    el.querySelector('#tv-finale-btn').addEventListener('click', () => {
      if (this.onPlayFinale) this.onPlayFinale();
    });
    el.querySelectorAll('[data-ch]').forEach((b) => {
      b.addEventListener('click', () => this.switchToChannel(Number(b.dataset.ch)));
    });
    el.querySelectorAll('[data-game]').forEach((b) => {
      b.addEventListener('click', () => this.launchGame(b.dataset.game));
    });
    return el;
  }

  _stopGame() {
    if (this.activeGame && this.activeGame.destroy) {
      this.activeGame.destroy();
    }
    this.activeGame = null;
    this.activeGameId = null;
  }

  switchToChannel(ch) {
    this._stopGame();
    this.mode = 'tv';
    this.channel = ch;
    const names = { 1: 'CH 01 · Rainy City Lo-Fi', 2: 'CH 02 · Crackling Hearth', 3: 'CH 03 · Elmwood Live', 4: 'CH 04 · Midnight Drift' };
    this.scoreEl.textContent = names[ch] || 'TV';
    this.hintEl.textContent = 'Relax on the sofa · Press Esc to stand up, or pick a Console game!';
    this.overlay.querySelectorAll('.tv-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.ch && Number(b.dataset.ch) === ch);
    });
  }

  launchGame(id) {
    this._stopGame();
    this.mode = 'game';
    this.activeGameId = id;
    this.overlay.querySelectorAll('.tv-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.game === id);
    });
    const setStatus = (txt) => { this.scoreEl.textContent = txt; };
    if (id === 'tetro') this.activeGame = startTetroGame(this.canvas, setStatus);
    else if (id === 'blocman') this.activeGame = startBlocManGame(this.canvas, setStatus);
    else if (id === 'dinohop') this.activeGame = startDinoGame(this.canvas, setStatus);
    else if (id === 'starwave') this.activeGame = startStarWaveGame(this.canvas, setStatus);
    this.hintEl.textContent = this.activeGame?.hint || 'Esc returns to TV channels';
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
    this.switchToChannel(this.channel);
  }

  exit() {
    if (!this.active || this.phase === 'exiting') return;
    this._stopGame();
    this.overlay.classList.add('hidden');
    this.phase = 'exiting';
    this.t = 0;
    this.startPos.copy(this.camera.position);
    this.startQuat.copy(this.camera.quaternion);
  }

  forceExit() {
    if (!this.active) return;
    this._stopGame();
    this.overlay.classList.add('hidden');
    this.phase = 'idle';
    this.active = false;
    this.player.controlsEnabled = true;
  }

  update(dt, elapsed) {
    if (!this.active) return;
    if (this.phase === 'entering') {
      this.t += dt;
      const u = Math.min(this.t / 0.72, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      this.camera.position.lerpVectors(this.startPos, this.seatPos, ease);
      this.camera.quaternion.slerpQuaternions(this.startQuat, this.seatQuat, ease);
      if (u >= 0.75 && this.overlay.classList.contains('hidden')) {
        this.overlay.classList.remove('hidden');
      }
      if (u >= 1) this.phase = 'open';
    } else if (this.phase === 'exiting') {
      this.t += dt;
      const u = Math.min(this.t / 0.5, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      const restoreCam = this.camera.clone();
      restoreCam.position.copy(this.player.savedPos);
      restoreCam.rotation.set(this.player.savedPitch, this.player.savedYaw, 0, 'YXZ');
      this.camera.position.lerpVectors(this.startPos, this.player.savedPos, ease);
      this.camera.quaternion.slerpQuaternions(this.startQuat, restoreCam.quaternion, ease);
      if (u >= 1) {
        this.phase = 'idle';
        this.active = false;
        this.player.restorePose();
        this.player.controlsEnabled = true;
        if (this.onExit) this.onExit();
      }
    } else if (this.phase === 'open' && this.mode === 'tv') {
      drawTVChannel(this.ctx, this.canvas.width, this.canvas.height, this.channel, elapsed, this.getStatus());
    }
  }
}
