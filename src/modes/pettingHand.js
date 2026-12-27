import * as THREE from 'three';
import { lowPolyMat } from '../core/scene.js';

/**
 * First-person articulated 3D petting hand (fixed orientation!):
 * - Local -Z = fingertips reaching FORWARD over Miso's head
 * - Local +Z = wrist/forearm/sleeve stretching cleanly BACK toward player's shoulder
 * - Local -Y = palm facing DOWN to gently stroke Miso's fur (zero clipping!)
 * Syncs live with Closet skin tone, sleeve color, and wristwear (watch / bracelet).
 */
export class PettingHand {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.root = new THREE.Group();
    this.root.visible = false;

    this.skinMat = lowPolyMat(0xe8c2a0, { roughness: 0.72, flatShading: false });
    this.sleeveMat = lowPolyMat(0x5c7c9a, { roughness: 0.9, flatShading: false });
    this.cuffMat = lowPolyMat(0x4a6680, { roughness: 0.92, flatShading: false });

    // Forearm & sweater sleeve extending BACK along +Z toward shoulder
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.092, 0.42), this.sleeveMat);
    sleeve.position.set(0, 0.015, 0.34);
    this.root.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.098, 0.055), this.cuffMat);
    cuff.position.set(0, 0.012, 0.145);
    this.root.add(cuff);

    // Wrist
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.09, 10), this.skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, 0.006, 0.095);
    this.root.add(wrist);

    // Customizable wristwear (Gold Watch / Beaded Bracelet / Sport Band)
    this.watchGroup = new THREE.Group();
    const wBand = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.008, 6, 14), lowPolyMat(0x3a322c));
    wBand.position.set(0, 0.006, 0.105);
    const wDial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), lowPolyMat(0xdcb45c, { metalness: 0.75, roughness: 0.28 }));
    wDial.position.set(0, 0.045, 0.105);
    this.watchGroup.add(wBand, wDial);
    this.watchGroup.visible = false;
    this.root.add(this.watchGroup);

    this.braceletGroup = new THREE.Group();
    const bColors = [0xe07a5f, 0xf2cc6f, 0x81b29a, 0xf4ece1, 0x6f94bd, 0xe07a5f];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), lowPolyMat(bColors[i % bColors.length]));
      bead.position.set(Math.cos(a) * 0.042, 0.006 + Math.sin(a) * 0.042, 0.092);
      this.braceletGroup.add(bead);
    }
    this.braceletGroup.visible = false;
    this.root.add(this.braceletGroup);

    this.sportBand = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.009, 6, 14), lowPolyMat(0x52b69a));
    this.sportBand.position.set(0, 0.006, 0.10);
    this.sportBand.visible = false;
    this.root.add(this.sportBand);

    // Palm & Fingers (palm faces DOWN toward -Y, fingers point FORWARD toward -Z!)
    this.handPivot = new THREE.Group();
    this.handPivot.position.set(0, 0.004, 0.04);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.026, 0.095), this.skinMat);
    palm.position.set(0, 0, -0.045);
    this.handPivot.add(palm);

    this.fingers = [];
    [-0.032, -0.011, 0.011, 0.032].forEach((fx, i) => {
      const f = new THREE.Group();
      f.position.set(fx, -0.002, -0.092);
      const len = i === 1 || i === 2 ? 0.068 : 0.056;
      const fMesh = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.018, len), this.skinMat);
      fMesh.position.set(0, -0.004, -len / 2);
      f.add(fMesh);
      this.handPivot.add(f);
      this.fingers.push(f);
    });

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.048), this.skinMat);
    thumb.position.set(-0.054, -0.004, -0.042);
    thumb.rotation.y = 0.55;
    this.handPivot.add(thumb);
    this.root.add(this.handPivot);
    scene.add(this.root);

    // Rising heart particles
    this.hearts = [];
    const hs = new THREE.Shape();
    hs.moveTo(0, -0.025);
    hs.bezierCurveTo(0.035, -0.005, 0.045, 0.035, 0.02, 0.045);
    hs.bezierCurveTo(0.006, 0.05, 0, 0.032, 0, 0.028);
    hs.bezierCurveTo(0, 0.032, -0.006, 0.05, -0.02, 0.045);
    hs.bezierCurveTo(-0.045, 0.035, -0.035, -0.005, 0, -0.025);
    const hGeo = new THREE.ShapeGeometry(hs);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(hGeo, new THREE.MeshBasicMaterial({ color: 0xf08c8c, side: THREE.DoubleSide, transparent: true, opacity: 0 }));
      m.visible = false;
      scene.add(m);
      this.hearts.push({ mesh: m, life: 0, maxLife: 1.15, vel: new THREE.Vector3() });
    }

    this.active = false;
    this.t = 0;
    this.duration = 2.0;
    this.catRef = null;
    this.heartCooldown = 0;

    this._lookMat = new THREE.Matrix4();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  applyAppearance(cfg) {
    if (cfg.skin) this.skinMat.color.set(cfg.skin);
    if (cfg.topColor) {
      this.sleeveMat.color.set(cfg.topColor);
      this.cuffMat.color.set(cfg.topColor).multiplyScalar(0.84);
    }
    this.watchGroup.visible = cfg.wristwear === 'watch';
    this.braceletGroup.visible = cfg.wristwear === 'bracelet';
    this.sportBand.visible = cfg.wristwear === 'sport';
  }

  isPetting() {
    return this.active;
  }

  startPet(catObject) {
    this.catRef = catObject;
    this.active = true;
    this.t = 0;
    this.heartCooldown = 0.25;
    this.root.visible = true;
  }

  _spawnHeart(origin) {
    const slot = this.hearts.find((h) => h.life <= 0);
    if (!slot) return;
    slot.life = slot.maxLife;
    slot.mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.16,
      origin.y + 0.44,
      origin.z + (Math.random() - 0.5) * 0.16
    );
    slot.vel.set((Math.random() - 0.5) * 0.10, 0.34 + Math.random() * 0.12, (Math.random() - 0.5) * 0.10);
    slot.mesh.visible = true;
  }

  update(dt) {
    for (const h of this.hearts) {
      if (h.life <= 0) continue;
      h.life -= dt;
      if (h.life <= 0) { h.mesh.visible = false; continue; }
      const p = 1 - h.life / h.maxLife;
      h.mesh.position.addScaledVector(h.vel, dt);
      h.mesh.lookAt(this.camera.position);
      h.mesh.scale.setScalar(0.8 + Math.sin(p * Math.PI) * 0.65);
      h.mesh.material.opacity = (1 - p) * 0.92;
    }

    if (!this.active || !this.catRef) return;
    this.t += dt;

    // Shoulder sits cleanly below & right of camera view
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const shoulder = this.camera.position.clone()
      .addScaledVector(camRight, 0.26)
      .addScaledVector(camUp, -0.24);

    // Target spot hovers cleanly ABOVE Miso's upper back & head (never inside body!)
    const catTop = this.catRef.position.clone();
    catTop.y += 0.48;

    let handPos;
    let curl = -0.25;

    if (this.t < 0.36) {
      // Reach smoothly from shoulder out above Miso
      const u = this.t / 0.36;
      const ease = 1 - Math.pow(1 - u, 3);
      handPos = new THREE.Vector3().lerpVectors(shoulder, catTop, ease);
      curl = THREE.MathUtils.lerp(-0.1, -0.32, ease);
    } else if (this.t < 1.62) {
      // 3 gentle rhythmic palm-down petting strokes along Miso's fur
      const st = (this.t - 0.36) / (1.62 - 0.36);
      const wave = Math.sin(st * Math.PI * 6);
      const strokeDir = new THREE.Vector3().subVectors(catTop, shoulder);
      strokeDir.y = 0;
      if (strokeDir.lengthSq() < 0.001) strokeDir.set(0, 0, -1);
      strokeDir.normalize();

      handPos = catTop.clone()
        .addScaledVector(strokeDir, wave * 0.095)
        .add(new THREE.Vector3(0, Math.abs(wave) * 0.025, 0));
      curl = -0.35 + wave * 0.16;

      this.heartCooldown -= dt;
      if (this.heartCooldown <= 0) {
        this._spawnHeart(this.catRef.position);
        this.heartCooldown = 0.28;
      }
    } else if (this.t < this.duration) {
      // Pull hand smoothly back to shoulder
      const u = (this.t - 1.62) / (this.duration - 1.62);
      const ease = u * u * (3 - 2 * u);
      handPos = new THREE.Vector3().lerpVectors(catTop, shoulder, ease);
      curl = THREE.MathUtils.lerp(-0.3, 0.15, ease);
    } else {
      this.active = false;
      this.root.visible = false;
      return;
    }

    this.root.position.copy(handPos);
    // Point local +Z BACK toward shoulder -> local -Z (fingertips) points AWAY from player right over Miso!
    this._lookMat.lookAt(shoulder, handPos, this._up);
    this.root.quaternion.setFromRotationMatrix(this._lookMat);
    // Tilt slightly downward so palm hovers naturally parallel to Miso's back
    this.handPivot.rotation.x = curl;
    this.fingers.forEach((f) => (f.rotation.x = curl * 0.85));
  }
}
