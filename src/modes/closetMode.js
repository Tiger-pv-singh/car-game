import * as THREE from 'three';
import { lowPolyMat } from '../core/scene.js';
import { loadCustomization, saveCustomization } from '../core/storage.js';

const SKIN_TONES = ['#f5d5be', '#e8c2a0', '#c9976f', '#9c6b49', '#613f29'];
const HAIR_COLORS = ['#2b221e', '#4a3326', '#8d5d3d', '#d6b172', '#b35942', '#6f8596'];
const TOP_COLORS = ['#5c7c9a', '#c9745d', '#6e9478', '#d9b168', '#7d6c8f', '#e8dfd1'];
const PANTS_COLORS = ['#3b4252', '#524943', '#6e7e6c', '#7c6550', '#2b2d38'];
const SHOE_COLORS = ['#d9d2c5', '#4b3b30', '#a65c4b', '#30343e'];
const FAIRY_COLORS = ['#ffc163', '#ff9eb5', '#91d5ff', '#9be6b8'];
const LAMP_COLORS = ['#ffc668', '#ffad85', '#fff2d9', '#cfa8ff'];
const COLLAR_COLORS = ['#e07a5f', '#6eb8a0', '#f2cc6f', '#89a8d8', '#d98cb3'];
const WALL_THEMES = {
  cream: { label: 'Warm Cream', wall: 0xf4ecdf, accent: 0xe8dfd0 },
  sage: { label: 'Sage Mist', wall: 0xdce6dc, accent: 0xcbd8cb },
  clay: { label: 'Sunset Clay', wall: 0xf0dcd0, accent: 0xe4c7b8 },
  slate: { label: 'Cozy Slate', wall: 0xcfd6de, accent: 0xbac4d0 }
};

/**
 * Interactive 3D Closet & Room Customizer:
 * - Swings the real Polyfork Wardrobe doors wide open!
 * - Displays a live 360°-rotatable 3D low-poly character avatar right in front of the closet.
 * - Live-customizes Skin, Hair style/color, Top style/color, Pants, Shoes, Accessories,
 *   PLUS house Wall Paint, Fairy Lights, Lamp Glow, and Miso's Collar color!
 * - Persists everything to localStorage automatically.
 */
export class ClosetMode {
  constructor({ scene, camera, player, wardrobe, room, lighting, onConfigChange, onExit }) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.wardrobe = wardrobe;
    this.room = room;
    this.lighting = lighting;
    this.onConfigChange = onConfigChange;
    this.onExit = onExit;

    this.config = loadCustomization();
    this.active = false;
    this.avatarYaw = 0.25;
    this.dragging = false;
    this.lastX = 0;

    // Build 3D Avatar Preview standing cleanly in front of the open Bedroom Wardrobe
    this.avatarGroup = new THREE.Group();
    this.avatarGroup.position.set(-2.25, 0.0, -1.42);
    this.avatarGroup.visible = false;
    scene.add(this.avatarGroup);

    // Subtle wooden turntable mat
    this.pad = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.025, 20), lowPolyMat(0xc4a27c));
    this.pad.position.set(-2.25, 0.012, -1.42);
    this.pad.visible = false;
    scene.add(this.pad);

    // Dedicated soft closet mirror light
    this.closetLight = new THREE.PointLight(0xfff0d4, 0, 4.5, 1.4);
    this.closetLight.position.set(-2.0, 2.05, -0.55);
    scene.add(this.closetLight);

    // Create overlay panel DOM dynamically (clean & zero HTML bloat!)
    this.panel = this._createPanel();
    document.body.appendChild(this.panel);

    this.applyRoomAndAvatar();
    this._bindEvents();
  }

  _bindEvents() {
    this._onDown = (e) => {
      if (!this.active || e.target.closest('#closet-panel')) return;
      this.dragging = true;
      this.lastX = e.clientX;
    };
    this._onMove = (e) => {
      if (!this.active || !this.dragging) return;
      this.avatarYaw += (e.clientX - this.lastX) * 0.012;
      this.lastX = e.clientX;
    };
    this._onUp = () => { this.dragging = false; };
    this._onKey = (e) => {
      if (this.active && e.code === 'Escape') {
        e.preventDefault();
        if (this.onExit) this.onExit();
      }
    };
    window.addEventListener('mousedown', this._onDown);
    window.addEventListener('mousemove', this._onMove);
    window.addEventListener('mouseup', this._onUp);
    window.addEventListener('keydown', this._onKey);
  }

  _createPanel() {
    const el = document.createElement('div');
    el.id = 'closet-panel';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="cl-head">
        <div>
          <div class="cl-eyebrow">3D CLOSET &amp; HOME STUDIO</div>
          <div class="cl-title">Customize Look &amp; Room</div>
        </div>
        <button class="cl-close-btn" id="cl-close-btn">Done [Esc]</button>
      </div>
      <div class="cl-tabs">
        <button class="cl-tab active" data-tab="avatar">🧍 Your Look</button>
        <button class="cl-tab" data-tab="room">🏠 Room Style</button>
      </div>
      <div class="cl-body" id="cl-body"></div>
      <div class="cl-foot">Drag beside panel to spin 360° · Saved automatically</div>
    `;
    el.querySelector('#cl-close-btn').addEventListener('click', () => {
      if (this.onExit) this.onExit();
    });
    el.querySelectorAll('.cl-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.querySelectorAll('.cl-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this._renderTab(btn.dataset.tab);
      });
    });
    return el;
  }

  _renderTab(tab) {
    const body = this.panel.querySelector('#cl-body');
    body.innerHTML = '';

    const addSwatches = (label, colors, key) => {
      const row = document.createElement('div');
      row.className = 'cl-group';
      row.innerHTML = `<div class="cl-label">${label}</div>`;
      const wrap = document.createElement('div');
      wrap.className = 'cl-swatches';
      colors.forEach((c) => {
        const b = document.createElement('button');
        b.className = `cl-swatch ${this.config[key] === c ? 'active' : ''}`;
        b.style.background = c;
        b.addEventListener('click', () => {
          this.config[key] = c;
          this._commit();
          this._renderTab(tab);
        });
        wrap.appendChild(b);
      });
      row.appendChild(wrap);
      body.appendChild(row);
    };

    const addChoices = (label, options, key) => {
      const row = document.createElement('div');
      row.className = 'cl-group';
      row.innerHTML = `<div class="cl-label">${label}</div>`;
      const wrap = document.createElement('div');
      wrap.className = 'cl-choices';
      options.forEach(([val, text]) => {
        const b = document.createElement('button');
        b.className = `cl-chip ${this.config[key] === val ? 'active' : ''}`;
        b.textContent = text;
        b.addEventListener('click', () => {
          this.config[key] = val;
          this._commit();
          this._renderTab(tab);
        });
        wrap.appendChild(b);
      });
      row.appendChild(wrap);
      body.appendChild(row);
    };

    if (tab === 'avatar') {
      const presets = {
        cozy: { label: 'Cozy Rainy', hairStyle: 'beanie', hairColor: '#4a3326', topStyle: 'hoodie', topColor: '#5c7c9a', pantsColor: '#3b4252', accessory: 'scarf', wristwear: 'watch', bag: 'none' },
        morning: { label: 'Sunday Sun', hairStyle: 'short', hairColor: '#8d5d3d', topStyle: 'cardigan', topColor: '#6e9478', pantsColor: '#524943', accessory: 'glasses', wristwear: 'bracelet', bag: 'satchel' },
        artist: { label: 'Studio Artist', hairStyle: 'curly', hairColor: '#2b221e', topStyle: 'tee', topColor: '#c9745d', pantsColor: '#6e7e6c', accessory: 'glasses', wristwear: 'sport', bag: 'tote' },
        cat: { label: 'Cat Lover', hairStyle: 'bob', hairColor: '#b35942', topStyle: 'hoodie', topColor: '#d9b168', pantsColor: '#2b2d38', accessory: 'catEars', wristwear: 'bracelet', bag: 'none' }
      };
      const prRow = document.createElement('div');
      prRow.className = 'cl-group';
      prRow.innerHTML = '<div class="cl-label">Quick Outfit Presets</div>';
      const prWrap = document.createElement('div');
      prWrap.className = 'cl-choices';
      Object.values(presets).forEach((p) => {
        const b = document.createElement('button');
        b.className = 'cl-chip';
        b.textContent = p.label;
        b.addEventListener('click', () => {
          const { label, ...patch } = p;
          Object.assign(this.config, patch);
          this._commit();
          this._renderTab(tab);
        });
        prWrap.appendChild(b);
      });
      prRow.appendChild(prWrap);
      body.appendChild(prRow);

      addSwatches('Skin Tone', SKIN_TONES, 'skin');
      addChoices('Hair Style', [['short', 'Short'], ['bob', 'Bob'], ['curly', 'Curly'], ['beanie', 'Beanie']], 'hairStyle');
      addSwatches('Hair / Hat Color', HAIR_COLORS, 'hairColor');
      addChoices('Top Style', [['hoodie', 'Hoodie'], ['cardigan', 'Cardigan'], ['tee', 'T-Shirt']], 'topStyle');
      addSwatches('Top Color', TOP_COLORS, 'topColor');
      addSwatches('Pants Color', PANTS_COLORS, 'pantsColor');
      addSwatches('Shoes Color', SHOE_COLORS, 'shoeColor');
      addChoices('Wristwear (seen on hand!)', [['none', 'None'], ['watch', 'Gold Watch'], ['bracelet', 'Beaded'], ['sport', 'Sport Band']], 'wristwear');
      addChoices('Bag / Carry', [['none', 'None'], ['satchel', 'Satchel'], ['tote', 'Tote Bag']], 'bag');
      addChoices('Head / Neck Accessory', [['none', 'None'], ['glasses', 'Glasses'], ['catEars', 'Cat Ears'], ['scarf', 'Scarf']], 'accessory');
    } else {
      addChoices('Wall Paint', Object.entries(WALL_THEMES).map(([k, v]) => [k, v.label]), 'wallTheme');
      addSwatches('Fairy Lights', FAIRY_COLORS, 'fairyColor');
      addSwatches('Desk Lamp Glow', LAMP_COLORS, 'lampColor');
      const lockNote = document.createElement('div');
      lockNote.className = 'cl-group';
      lockNote.innerHTML = `<div class="cl-label">Cat Appearance</div><div style="font-size:11.5px;color:rgba(247,239,226,0.68);line-height:1.45;">Locked for this run! To adopt &amp; customize a different cat, use <b>Reset</b> to start a new run.</div>`;
      body.appendChild(lockNote);
    }
  }

  _commit() {
    saveCustomization(this.config);
    this.applyRoomAndAvatar();
    if (this.onConfigChange) this.onConfigChange(this.config);
  }

  applyRoomAndAvatar() {
    this._rebuildAvatar();

    // Update room wall paint live
    const wt = WALL_THEMES[this.config.wallTheme] || WALL_THEMES.cream;
    if (this.room && this.room.wallMat) this.room.wallMat.color.setHex(wt.wall);
    if (this.room && this.room.accentWallMat) this.room.accentWallMat.color.setHex(wt.accent);

    // Update fairy light glow
    if (this.room && this.room.fairyBulbs) {
      this.room.fairyBulbs.forEach((b) => {
        b.material.emissive.set(this.config.fairyColor);
      });
    }

    // Update desk lamp light tint
    if (this.lighting && this.lighting.deskLampLight) {
      this.lighting.deskLampLight.color.set(this.config.lampColor);
      if (this.lighting._deskLampBulb) {
        this.lighting._deskLampBulb.material.emissive.set(this.config.lampColor);
      }
    }
  }

  _rebuildAvatar() {
    while (this.avatarGroup.children.length) {
      this.avatarGroup.remove(this.avatarGroup.children[0]);
    }
    const cfg = this.config;
    const skinMat = lowPolyMat(cfg.skin, { roughness: 0.72, flatShading: false });
    const hairMat = lowPolyMat(cfg.hairColor, { roughness: 0.85 });
    const topMat = lowPolyMat(cfg.topColor, { roughness: 0.9 });
    const pantsMat = lowPolyMat(cfg.pantsColor, { roughness: 0.92 });
    const shoeMat = lowPolyMat(cfg.shoeColor, { roughness: 0.7 });

    // Legs
    [-0.10, 0.10].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.15), pantsMat);
      leg.position.set(lx, 0.36, 0);
      leg.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.10, 0.23), shoeMat);
      shoe.position.set(lx, 0.055, 0.04);
      this.avatarGroup.add(leg, shoe);
    });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), topMat);
    torso.position.set(0, 0.94, 0);
    torso.castShadow = true;
    this.avatarGroup.add(torso);

    if (cfg.topStyle === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.22), topMat);
      hood.position.set(0, 1.24, -0.05);
      this.avatarGroup.add(hood);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.03), topMat);
      pocket.position.set(0, 0.80, 0.125);
      this.avatarGroup.add(pocket);
    } else if (cfg.topStyle === 'cardigan') {
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.25), lowPolyMat(0xf5efe6));
      shirt.position.set(0, 0.94, 0.005);
      this.avatarGroup.add(shirt);
    }

    // Arms (short sleeves for tee)
    const armLen = cfg.topStyle === 'tee' ? 0.22 : 0.48;
    [-0.28, 0.28].forEach((ax) => {
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, armLen, 0.14), topMat);
      sleeve.position.set(ax, 1.18 - armLen / 2, 0);
      this.avatarGroup.add(sleeve);
      if (cfg.topStyle === 'tee') {
        const bare = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.11), skinMat);
        bare.position.set(ax, 0.84, 0);
        this.avatarGroup.add(bare);
      }
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), skinMat);
      hand.position.set(ax, 0.67, 0);
      this.avatarGroup.add(hand);
    });

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.30), skinMat);
    head.position.set(0, 1.42, 0);
    head.castShadow = true;
    this.avatarGroup.add(head);

    // Eyes & cozy smile
    const eyeMat = lowPolyMat(0x1f222a, { roughness: 0.2 });
    [-0.07, 0.07].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.02), eyeMat);
      eye.position.set(ex, 1.43, 0.15);
      this.avatarGroup.add(eye);
    });

    // Hair Styles
    if (cfg.hairStyle === 'short') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.13, 0.33), hairMat);
      cap.position.set(0, 1.58, -0.01);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.09), hairMat);
      back.position.set(0, 1.46, -0.14);
      this.avatarGroup.add(cap, back);
    } else if (cfg.hairStyle === 'bob') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.35), hairMat);
      cap.position.set(0, 1.58, -0.01);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.12), hairMat);
      back.position.set(0, 1.42, -0.13);
      this.avatarGroup.add(cap, back);
    } else if (cfg.hairStyle === 'curly') {
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), hairMat);
        puff.position.set(Math.cos(ang) * 0.14, 1.56 + (i % 2) * 0.04, Math.sin(ang) * 0.13 - 0.02);
        this.avatarGroup.add(puff);
      }
    } else if (cfg.hairStyle === 'beanie') {
      const hat = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), hairMat);
      hat.scale.set(1, 0.85, 1);
      hat.position.set(0, 1.56, 0);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 12), hairMat);
      cuff.position.set(0, 1.52, 0);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), lowPolyMat(0xf4ead8));
      pom.position.set(0, 1.72, -0.02);
      this.avatarGroup.add(hat, cuff, pom);
    }

    // Accessories
    if (cfg.accessory === 'glasses') {
      const frameMat = lowPolyMat(0x282320);
      [-0.075, 0.075].forEach((gx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 6, 14), frameMat);
        ring.position.set(gx, 1.43, 0.16);
        this.avatarGroup.add(ring);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), frameMat);
      bridge.position.set(0, 1.43, 0.16);
      this.avatarGroup.add(bridge);
    } else if (cfg.accessory === 'catEars') {
      [-0.11, 0.11].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 4), lowPolyMat(0xd98f54));
        ear.position.set(ex, 1.66, 0.02);
        this.avatarGroup.add(ear);
      });
    } else if (cfg.accessory === 'scarf') {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.09, 10), lowPolyMat(0xd96f5f));
      sc.position.set(0, 1.24, 0.01);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.04), lowPolyMat(0xd96f5f));
      tail.position.set(0.08, 1.12, 0.14);
      this.avatarGroup.add(sc, tail);
    }

    // Wristwear visible on right wrist of avatar too!
    if (cfg.wristwear === 'watch') {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 10), lowPolyMat(0xdcb45c, { metalness: 0.72 }));
      w.position.set(0.28, 0.73, 0);
      this.avatarGroup.add(w);
    } else if (cfg.wristwear === 'bracelet') {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 12), lowPolyMat(0xe07a5f));
      b.rotation.x = Math.PI / 2;
      b.position.set(0.28, 0.73, 0);
      this.avatarGroup.add(b);
    } else if (cfg.wristwear === 'sport') {
      const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.04, 10), lowPolyMat(0x52b69a));
      sb.position.set(0.28, 0.73, 0);
      this.avatarGroup.add(sb);
    }

    // Bag / Satchel / Tote on avatar
    if (cfg.bag === 'satchel') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.28), lowPolyMat(0x8c5a3c));
      bag.position.set(-0.27, 0.74, 0.02);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.28), lowPolyMat(0x6e442c));
      strap.position.set(-0.10, 1.00, 0);
      strap.rotation.z = -0.68;
      this.avatarGroup.add(bag, strap);
    } else if (cfg.bag === 'tote') {
      const tote = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.30, 0.26), lowPolyMat(0xe8dcc8));
      tote.position.set(0.29, 0.76, 0.02);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 5, 10, Math.PI), lowPolyMat(0xc9745d));
      handle.rotation.y = Math.PI / 2;
      handle.position.set(0.29, 0.92, 0.02);
      this.avatarGroup.add(tote, handle);
    }
  }

  enter() {
    this.active = true;
    this.player.savePose();
    this.player.controlsEnabled = false;
    this.player.clearKeys();
    this.player.exitPointerLock();

    this.avatarGroup.visible = true;
    this.pad.visible = true;
    this.closetLight.intensity = 1.65;
    if (this.wardrobe && this.wardrobe.setOpen) this.wardrobe.setOpen(true);

    this.panel.classList.remove('hidden');
    this._renderTab('avatar');
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.panel.classList.add('hidden');
    this.avatarGroup.visible = false;
    this.pad.visible = false;
    this.closetLight.intensity = 0;
    if (this.wardrobe && this.wardrobe.setOpen) this.wardrobe.setOpen(false);
    this.player.restorePose();
    this.player.controlsEnabled = true;
  }

  update(dt, elapsed) {
    if (!this.active) return;
    if (!this.dragging) {
      this.avatarYaw += dt * 0.22;
    }
    this.avatarGroup.rotation.y = this.avatarYaw;
    this.avatarGroup.position.y = Math.sin(elapsed * 2.0) * 0.008;

    // Frame avatar cleanly on the left-center so right panel never blocks it!
    const targetCamPos = new THREE.Vector3(-1.35, 1.32, 0.35);
    const lookAt = new THREE.Vector3(-2.05, 1.05, -1.42);
    this.camera.position.lerp(targetCamPos, Math.min(dt * 7, 1));
    this.camera.lookAt(lookAt);
  }
}
