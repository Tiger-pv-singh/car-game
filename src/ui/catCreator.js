import * as THREE from 'three';
import { saveCatConfig, DEFAULT_CAT_CONFIG } from '../core/storage.js';

const BREEDS = [
  { id: 'cat-option-b-base', label: 'Ginger' },
  { id: 'li-hua-tabby-cat-ec5a38', label: 'Tabby' },
  { id: 'siamese-cat-4e8612', label: 'Siamese' },
  { id: 'ragdoll-cat-e88828', label: 'Ragdoll' },
  { id: 'arched-black-cat-407cf6', label: 'Black Cat' }
];
const COLLARS = ['#e07a5f', '#6eb8a0', '#f2cc6f', '#89a8d8', '#d98cb3', '#3b3f4a'];
const BELLS = [
  { val: '#f4c95d', label: 'Gold' },
  { val: '#d4dce6', label: 'Silver' },
  { val: '#e3a598', label: 'Rose' },
  { val: 'none', label: 'None' }
];
const SIZES = [
  { val: 'tiny', label: 'Tiny' },
  { val: 'normal', label: 'Normal' },
  { val: 'chonky', label: 'Chonky' }
];

/**
 * Start-of-run Cat Creator overlay.
 * Frames the REAL 3D Polyfork cat live on the bedroom rug so the player picks
 * their cat's breed, name, collar, bell & size once — then locks it for the run!
 */
export class CatCreator {
  constructor({ camera, catObject, onPreview, onConfirm }) {
    this.camera = camera;
    this.catObject = catObject;
    this.onPreview = onPreview;
    this.onConfirm = onConfirm;

    this.active = false;
    this.config = { ...DEFAULT_CAT_CONFIG };
    this.angle = 0.45;
    this.panel = this._createPanel();
    document.body.appendChild(this.panel);
  }

  _createPanel() {
    const el = document.createElement('div');
    el.id = 'cat-creator-panel';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="cc-head">
        <div class="cl-eyebrow">NEW RUN · ONE-TIME CHOICE</div>
        <div class="cc-title">Adopt Your Cat</div>
        <p class="cc-warn">Once confirmed, your cat’s name, breed &amp; collar are <b>locked for this entire run</b> until you fully reset.</p>
      </div>
      <div class="cc-body" id="cc-body"></div>
      <button class="cc-confirm-btn" id="cc-confirm-btn">Confirm &amp; Enter Elmwood</button>
    `;
    el.querySelector('#cc-confirm-btn').addEventListener('click', () => {
      const nameInput = el.querySelector('#cc-name-input');
      const cleaned = (nameInput?.value || '').trim().slice(0, 18);
      this.config.name = cleaned || 'Miso';
      this.config.locked = true;
      saveCatConfig(this.config);
      this.hide();
      if (this.onConfirm) this.onConfirm({ ...this.config });
    });
    return el;
  }

  _renderControls() {
    const body = this.panel.querySelector('#cc-body');
    body.innerHTML = '';

    // Name input
    const nameRow = document.createElement('div');
    nameRow.className = 'cl-group';
    nameRow.innerHTML = `
      <div class="cl-label">Cat Name</div>
      <input id="cc-name-input" class="cc-input" type="text" maxlength="18" value="${this.config.name.replace(/"/g, '&quot;')}" placeholder="Miso" />
    `;
    body.appendChild(nameRow);
    nameRow.querySelector('#cc-name-input').addEventListener('input', (e) => {
      this.config.name = e.target.value.slice(0, 18);
    });

    const addChoices = (label, options, key, valProp = 'val') => {
      const row = document.createElement('div');
      row.className = 'cl-group';
      row.innerHTML = `<div class="cl-label">${label}</div>`;
      const wrap = document.createElement('div');
      wrap.className = 'cl-choices';
      options.forEach((opt) => {
        const val = opt[valProp] ?? opt.id;
        const b = document.createElement('button');
        b.className = `cl-chip ${this.config[key] === val ? 'active' : ''}`;
        b.textContent = opt.label;
        b.addEventListener('click', () => {
          this.config[key] = val;
          if (this.onPreview) this.onPreview({ ...this.config });
          this._renderControls();
        });
        wrap.appendChild(b);
      });
      row.appendChild(wrap);
      body.appendChild(row);
    };

    addChoices('Coat / Breed', BREEDS, 'breed', 'id');

    // Collar swatches
    const colRow = document.createElement('div');
    colRow.className = 'cl-group';
    colRow.innerHTML = '<div class="cl-label">Collar Color</div>';
    const wrap = document.createElement('div');
    wrap.className = 'cl-swatches';
    COLLARS.forEach((c) => {
      const b = document.createElement('button');
      b.className = `cl-swatch ${this.config.collar === c ? 'active' : ''}`;
      b.style.background = c;
      b.addEventListener('click', () => {
        this.config.collar = c;
        if (this.onPreview) this.onPreview({ ...this.config });
        this._renderControls();
      });
      wrap.appendChild(b);
    });
    colRow.appendChild(wrap);
    body.appendChild(colRow);

    addChoices('Bell', BELLS, 'bell', 'val');
    addChoices('Size', SIZES, 'size', 'val');
  }

  show(initialCfg = DEFAULT_CAT_CONFIG) {
    this.config = { ...DEFAULT_CAT_CONFIG, ...initialCfg, locked: false };
    this.active = true;
    this.angle = 0.55;
    if (this.onPreview) this.onPreview({ ...this.config });
    this._renderControls();
    this.panel.classList.remove('hidden');
  }

  hide() {
    this.active = false;
    this.panel.classList.add('hidden');
  }

  update(dt) {
    if (!this.active || !this.catObject) return;
    this.angle += dt * 0.35;
    const cx = this.catObject.position.x;
    const cz = this.catObject.position.z;
    const dist = 1.25;
    const targetCam = new THREE.Vector3(
      cx + Math.sin(this.angle) * dist + 0.25,
      0.72,
      cz + Math.cos(this.angle) * dist
    );
    this.camera.position.lerp(targetCam, Math.min(dt * 6, 1));
    this.camera.lookAt(cx + 0.16, 0.28, cz);
  }
}
