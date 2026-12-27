import * as THREE from 'three';

export const MOOD_PRESETS = {
  morning: {
    id: 'morning',
    label: 'Morning',
    skyTop: 0x5ca6e6,
    skyBottom: 0xffe6c7,
    fogColor: 0xdce8ef,
    fogDensity: 0.012,
    sunColor: 0xfff3d8,
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(-4.2, 6.2, -9.5),
    hemiSky: 0xdceeff,
    hemiGround: 0x8f765a,
    hemiIntensity: 1.05,
    ambientColor: 0xfff8ee,
    ambientIntensity: 0.42,
    windowFillColor: 0xdff0ff,
    windowFillIntensity: 1.25,
    pendantIntensity: 0.25,
    pendantEmissive: 0.35,
    fairyEmissive: 0.35,
    exposure: 1.08,
    rainOpacity: 0.0,
    starOpacity: 0.0,
    beamColor: 0xffe8b0,
    beamOpacity: 0.14,
    beamAngleX: 0.08,
    celestialPos: new THREE.Vector3(-5.0, 8.5, -24),
    celestialColor: 0xfff6c7,
    celestialSize: 1.8,
    baseHour: 8,
    baseMinute: 24,
    hillNear: 0x5f8f5b,
    hillFar: 0x7ea59d,
    leafTint: 0x5d9157,
    wallpaper: 'linear-gradient(135deg, #b8e1f5 0%, #f5e6cf 58%, #f8d4b4 100%)',
    defaultBirdVol: 0.42,
    defaultRainVol: 0.05
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    skyTop: 0x554c82,
    skyBottom: 0xffa86a,
    fogColor: 0xe3b89c,
    fogDensity: 0.015,
    sunColor: 0xffb36c,
    sunIntensity: 2.65,
    sunPos: new THREE.Vector3(6.2, 3.3, -9.0),
    hemiSky: 0xffd0a1,
    hemiGround: 0x61443c,
    hemiIntensity: 0.78,
    ambientColor: 0xffdcb8,
    ambientIntensity: 0.28,
    windowFillColor: 0xffb676,
    windowFillIntensity: 1.45,
    pendantIntensity: 0.85,
    pendantEmissive: 1.0,
    fairyEmissive: 1.25,
    exposure: 1.05,
    rainOpacity: 0.0,
    starOpacity: 0.15,
    beamColor: 0xffa652,
    beamOpacity: 0.18,
    beamAngleX: -0.14,
    celestialPos: new THREE.Vector3(6.8, 3.6, -24),
    celestialColor: 0xffd17a,
    celestialSize: 2.25,
    baseHour: 17,
    baseMinute: 48,
    hillNear: 0x586949,
    hillFar: 0x866d6e,
    leafTint: 0x6d7d44,
    wallpaper: 'linear-gradient(135deg, #52467a 0%, #c96f6b 54%, #f7b87a 100%)',
    defaultBirdVol: 0.25,
    defaultRainVol: 0.08
  },
  rainy: {
    id: 'rainy',
    label: 'Rainy Night',
    skyTop: 0x0f182e,
    skyBottom: 0x263c5a,
    fogColor: 0x162238,
    fogDensity: 0.022,
    sunColor: 0x8cb8e8,
    sunIntensity: 0.72,
    sunPos: new THREE.Vector3(-4.0, 5.2, -9.5),
    hemiSky: 0x3b5378,
    hemiGround: 0x282124,
    hemiIntensity: 0.56,
    ambientColor: 0x607294,
    ambientIntensity: 0.22,
    windowFillColor: 0x5d8fc4,
    windowFillIntensity: 0.85,
    pendantIntensity: 1.15,
    pendantEmissive: 1.1,
    fairyEmissive: 1.85,
    exposure: 1.06,
    rainOpacity: 0.62,
    starOpacity: 0.82,
    beamColor: 0x9ec4f0,
    beamOpacity: 0.095,
    beamAngleX: 0.06,
    celestialPos: new THREE.Vector3(-6.2, 7.6, -24),
    celestialColor: 0xe6f0ff,
    celestialSize: 1.25,
    baseHour: 23,
    baseMinute: 12,
    hillNear: 0x1d313d,
    hillFar: 0x1b2938,
    leafTint: 0x264442,
    wallpaper: 'linear-gradient(135deg, #10192d 0%, #20314f 52%, #394867 100%)',
    defaultBirdVol: 0.04,
    defaultRainVol: 0.55
  }
};

/**
 * Manages smooth mood lighting transitions, room pendant/fairy bulbs, and desk lamp state.
 */
export class LightingManager {
  constructor(scene, renderer, roomRefs) {
    this.scene = scene;
    this.renderer = renderer;
    this.fairyBulbs = roomRefs.fairyBulbs || [];
    this.pendantBulb = roomRefs.pendantBulb || null;

    this.currentMood = 'golden';
    this.targetMood = 'golden';
    this.lampOn = true;

    // Animated current scalar state
    const init = MOOD_PRESETS.golden;
    this.state = {
      sunColor: new THREE.Color(init.sunColor),
      hemiSky: new THREE.Color(init.hemiSky),
      hemiGround: new THREE.Color(init.hemiGround),
      ambientColor: new THREE.Color(init.ambientColor),
      windowFillColor: new THREE.Color(init.windowFillColor),
      fogColor: new THREE.Color(init.fogColor),
      skyTop: new THREE.Color(init.skyTop),
      skyBottom: new THREE.Color(init.skyBottom),
      hillNear: new THREE.Color(init.hillNear),
      hillFar: new THREE.Color(init.hillFar),
      leafTint: new THREE.Color(init.leafTint),
      celestialColor: new THREE.Color(init.celestialColor),
      sunPos: init.sunPos.clone(),
      celestialPos: init.celestialPos.clone(),
      sunIntensity: init.sunIntensity,
      hemiIntensity: init.hemiIntensity,
      ambientIntensity: init.ambientIntensity,
      windowFillIntensity: init.windowFillIntensity,
      pendantIntensity: init.pendantIntensity,
      pendantEmissive: init.pendantEmissive,
      fairyEmissive: init.fairyEmissive,
      fogDensity: init.fogDensity,
      exposure: init.exposure,
      rainOpacity: init.rainOpacity,
      starOpacity: init.starOpacity,
      beamColor: new THREE.Color(init.beamColor),
      beamOpacity: init.beamOpacity,
      beamAngleX: init.beamAngleX,
      celestialSize: init.celestialSize
    };

    // Core lights
    this.hemiLight = new THREE.HemisphereLight(init.hemiSky, init.hemiGround, init.hemiIntensity);
    scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(init.ambientColor, init.ambientIntensity);
    scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(init.sunColor, init.sunIntensity);
    this.sunLight.position.copy(init.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1.0;
    this.sunLight.shadow.camera.far = 26;
    this.sunLight.shadow.camera.left = -5.5;
    this.sunLight.shadow.camera.right = 5.5;
    this.sunLight.shadow.camera.top = 5.5;
    this.sunLight.shadow.camera.bottom = -5.5;
    this.sunLight.shadow.bias = -0.0008;
    scene.add(this.sunLight);

    // Subtle interior bounce light just inside window
    this.windowFill = new THREE.PointLight(init.windowFillColor, init.windowFillIntensity, 8.5, 1.5);
    this.windowFill.position.set(0, 1.75, -1.75);
    scene.add(this.windowFill);

    // Warm overhead pendant light
    this.pendantLight = new THREE.PointLight(0xffd394, init.pendantIntensity, 9.0, 1.4);
    this.pendantLight.position.set(0, 2.38, 0);
    scene.add(this.pendantLight);

    // Desk lamp warm point light (placed near lamp head on east desk)
    this.deskLampLight = new THREE.PointLight(0xffc97a, 1.65, 4.4, 1.6);
    this.deskLampLight.position.set(2.42, 1.12, -0.94);
    scene.add(this.deskLampLight);

    this._deskLampBulb = null;
    this._moodListeners = [];
    this.elapsed = 0;
    this._lampBreath = 1.0;

    this.beamGroup = new THREE.Group();
    this.beamGroup.name = 'window-light-shafts';
    this.windowBeams = this._buildWindowBeams();
    scene.add(this.beamGroup);

    this.applyToScene();
  }

  _createBeamTexture() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Soft vertical fade: brightest near the upper window pane, fading gently into the room
    const vGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    vGrad.addColorStop(0.12, 'rgba(255, 255, 255, 0.85)');
    vGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.65)');
    vGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.22)');
    vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle internal ray streaks for organic volumetric depth
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 4; i++) {
      const rx = 20 + i * 28;
      const rw = 12 + (i % 2) * 8;
      const sGrad = ctx.createLinearGradient(rx, 0, rx + rw, 0);
      sGrad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
      sGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
      sGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(rx, 0, rw, canvas.height);
    }

    // Soft horizontal edge mask so shafts have no hard sides
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    hGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    hGrad.addColorStop(0.18, 'rgba(255, 255, 255, 1.0)');
    hGrad.addColorStop(0.82, 'rgba(255, 255, 255, 1.0)');
    hGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  _buildWindowBeams() {
    const tex = this._createBeamTexture();
    const specs = [
      // Bedroom north window (center x: 0, width 2.8, y: 0.85..2.40)
      { x: 0.0, y: 2.34, z: -2.42, width: 2.55, length: 2.65, phase: 0.0, weight: 1.0 },
      // Living room north window (center x: 6.0, width 3.0, y: 0.75..2.45)
      { x: 6.0, y: 2.39, z: -2.42, width: 2.85, length: 2.75, phase: 1.7, weight: 0.92 }
    ];

    const beams = [];
    for (const spec of specs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.x, spec.y, spec.z);
      pivot.rotation.x = -0.68; // negative X rotation slants bottom inward (+z) toward room floor
      this.beamGroup.add(pivot);

      const layers = [
        { widthScale: 1.0, lenScale: 1.0, zOff: 0.0, yTilt: 0.0, opacityScale: 0.78 },
        { widthScale: 0.72, lenScale: 0.92, zOff: 0.14, yTilt: 0.09, opacityScale: 0.56 }
      ];

      layers.forEach((layer, idx) => {
        const geo = new THREE.PlaneGeometry(spec.width * layer.widthScale, spec.length * layer.lenScale);
        // Shift pivot to top edge so shafts hang softly down from the window header
        geo.translate(0, -(spec.length * layer.lenScale) / 2, 0);
        const mat = new THREE.MeshBasicMaterial({
          color: this.state.beamColor.clone(),
          map: tex,
          transparent: true,
          opacity: this.state.beamOpacity * spec.weight * layer.opacityScale,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set((idx === 1 ? -0.14 : 0), 0, layer.zOff);
        mesh.rotation.y = layer.yTilt;
        mesh.renderOrder = 2;
        pivot.add(mesh);
        beams.push({
          mesh,
          pivot,
          mat,
          baseOpacity: spec.weight * layer.opacityScale,
          phase: spec.phase + idx * 1.4,
          isCore: idx === 1
        });
      });
    }
    return beams;
  }

  attachLampBulb(bulbMesh) {
    this._deskLampBulb = bulbMesh;
    this.updateLampVisuals();
  }

  setLampOn(on) {
    this.lampOn = !!on;
    this.updateLampVisuals();
  }

  toggleLamp() {
    this.setLampOn(!this.lampOn);
    return this.lampOn;
  }

  updateLampVisuals() {
    this.deskLampLight.intensity = this.lampOn ? (this.targetMood === 'rainy' ? 2.4 : 1.55) : 0;
    if (this._deskLampBulb && this._deskLampBulb.material) {
      this._deskLampBulb.material.emissiveIntensity = this.lampOn ? 1.8 : 0.0;
      this._deskLampBulb.material.color.setHex(this.lampOn ? 0xfff3d1 : 0x8b867b);
    }
  }

  setMood(moodId) {
    if (!MOOD_PRESETS[moodId]) return;
    this.targetMood = moodId;
    this.currentMood = moodId;
    this.updateLampVisuals();
    for (const fn of this._moodListeners) fn(moodId, MOOD_PRESETS[moodId]);
  }

  onMoodChange(fn) {
    this._moodListeners.push(fn);
  }

  getPreset() {
    return MOOD_PRESETS[this.targetMood];
  }

  getMoodTimeString(extraSeconds = 0) {
    const p = this.getPreset();
    const totalSec = p.baseHour * 3600 + p.baseMinute * 60 + Math.floor(extraSeconds);
    const h = Math.floor((totalSec / 3600) % 24);
    const m = Math.floor((totalSec % 3600) / 60);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  update(dt) {
    this.elapsed += dt;
    const t = MOOD_PRESETS[this.targetMood];
    const k = Math.min(dt * 2.2, 1);

    this.state.sunColor.lerp(new THREE.Color(t.sunColor), k);
    this.state.hemiSky.lerp(new THREE.Color(t.hemiSky), k);
    this.state.hemiGround.lerp(new THREE.Color(t.hemiGround), k);
    this.state.ambientColor.lerp(new THREE.Color(t.ambientColor), k);
    this.state.windowFillColor.lerp(new THREE.Color(t.windowFillColor), k);
    this.state.fogColor.lerp(new THREE.Color(t.fogColor), k);
    this.state.skyTop.lerp(new THREE.Color(t.skyTop), k);
    this.state.skyBottom.lerp(new THREE.Color(t.skyBottom), k);
    this.state.hillNear.lerp(new THREE.Color(t.hillNear), k);
    this.state.hillFar.lerp(new THREE.Color(t.hillFar), k);
    this.state.leafTint.lerp(new THREE.Color(t.leafTint), k);
    this.state.celestialColor.lerp(new THREE.Color(t.celestialColor), k);

    this.state.sunPos.lerp(t.sunPos, k);
    this.state.celestialPos.lerp(t.celestialPos, k);

    this.state.sunIntensity = THREE.MathUtils.lerp(this.state.sunIntensity, t.sunIntensity, k);
    this.state.hemiIntensity = THREE.MathUtils.lerp(this.state.hemiIntensity, t.hemiIntensity, k);
    this.state.ambientIntensity = THREE.MathUtils.lerp(this.state.ambientIntensity, t.ambientIntensity, k);
    this.state.windowFillIntensity = THREE.MathUtils.lerp(this.state.windowFillIntensity, t.windowFillIntensity, k);
    this.state.pendantIntensity = THREE.MathUtils.lerp(this.state.pendantIntensity, t.pendantIntensity, k);
    this.state.pendantEmissive = THREE.MathUtils.lerp(this.state.pendantEmissive, t.pendantEmissive, k);
    this.state.fairyEmissive = THREE.MathUtils.lerp(this.state.fairyEmissive, t.fairyEmissive, k);
    this.state.fogDensity = THREE.MathUtils.lerp(this.state.fogDensity, t.fogDensity, k);
    this.state.exposure = THREE.MathUtils.lerp(this.state.exposure, t.exposure, k);
    this.state.rainOpacity = THREE.MathUtils.lerp(this.state.rainOpacity, t.rainOpacity, k);
    this.state.starOpacity = THREE.MathUtils.lerp(this.state.starOpacity, t.starOpacity, k);
    this.state.beamColor.lerp(new THREE.Color(t.beamColor), k);
    this.state.beamOpacity = THREE.MathUtils.lerp(this.state.beamOpacity, t.beamOpacity, k);
    this.state.beamAngleX = THREE.MathUtils.lerp(this.state.beamAngleX, t.beamAngleX, k);
    this.state.celestialSize = THREE.MathUtils.lerp(this.state.celestialSize, t.celestialSize, k);

    // Smooth lamp intensity target with subtle ~3% organic breathing shimmer when on
    const lampBase = this.lampOn ? (this.targetMood === 'rainy' ? 2.4 : 1.55) : 0;
    this._lampBreath = this.lampOn
      ? 1.0 + 0.022 * Math.sin(this.elapsed * 1.9) + 0.01 * Math.sin(this.elapsed * 3.7 + 1.3)
      : 1.0;
    const targetLamp = lampBase * this._lampBreath;
    this.deskLampLight.intensity = THREE.MathUtils.lerp(this.deskLampLight.intensity, targetLamp, Math.min(dt * 8, 1));

    this.applyToScene();
  }

  applyToScene() {
    this.sunLight.color.copy(this.state.sunColor);
    this.sunLight.intensity = this.state.sunIntensity;
    this.sunLight.position.copy(this.state.sunPos);

    this.hemiLight.color.copy(this.state.hemiSky);
    this.hemiLight.groundColor.copy(this.state.hemiGround);
    this.hemiLight.intensity = this.state.hemiIntensity;

    this.ambientLight.color.copy(this.state.ambientColor);
    this.ambientLight.intensity = this.state.ambientIntensity;

    this.windowFill.color.copy(this.state.windowFillColor);
    this.windowFill.intensity = this.state.windowFillIntensity;

    this.pendantLight.intensity = this.state.pendantIntensity;
    this.renderer.toneMappingExposure = this.state.exposure;

    this.scene.fog.color.copy(this.state.fogColor);
    this.scene.fog.density = this.state.fogDensity;

    if (this.pendantBulb && this.pendantBulb.material) {
      this.pendantBulb.material.emissiveIntensity = this.state.pendantEmissive;
    }

    for (let i = 0; i < this.fairyBulbs.length; i++) {
      const b = this.fairyBulbs[i];
      const twinkle = 0.85 + 0.15 * Math.sin(this.elapsed * 2.2 + i * 1.15);
      b.material.emissiveIntensity = this.state.fairyEmissive * twinkle;
    }

    if (this._deskLampBulb && this._deskLampBulb.material && this.lampOn) {
      this._deskLampBulb.material.emissiveIntensity = 1.8 * this._lampBreath;
    }

    if (this.windowBeams) {
      for (let i = 0; i < this.windowBeams.length; i++) {
        const beam = this.windowBeams[i];
        const shimmer = 0.92 + 0.08 * Math.sin(this.elapsed * 0.65 + beam.phase);
        beam.mat.color.copy(this.state.beamColor);
        beam.mat.opacity = this.state.beamOpacity * beam.baseOpacity * shimmer;
        beam.pivot.rotation.z = this.state.beamAngleX;
        if (beam.isCore) {
          beam.mesh.rotation.z = 0.012 * Math.sin(this.elapsed * 0.4 + beam.phase);
        }
      }
    }
  }
}
