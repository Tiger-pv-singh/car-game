import { MOOD_PRESETS } from '../../world/lighting.js';

/**
 * Sound & Mood Mixer app: live volume sliders (rain, birdsong, lo-fi chords, master),
 * animated audio waveform visualizer, radio toggle, and time-of-day room switcher.
 */
export function createLofiApp(audio, lighting) {
  return {
    id: 'lofi',
    title: 'Sound & Mood',
    icon: '🎧',
    width: 430,
    height: 410,
    mount(container) {
      const s = audio.getState();
      container.innerHTML = `
        <div class="mix-root">
          <div class="mix-section-title">Room Atmosphere</div>
          <div class="mix-moods" id="mix-moods"></div>

          <canvas class="mix-viz" id="mix-viz" width="380" height="58"></canvas>

          <div class="mix-section-title">Sound Mixer</div>
          <div class="mix-sliders">
            ${sliderRow('lofi', '🎹 Lo-Fi Chords', s.volumes.lofi)}
            ${sliderRow('rain', '🌧 Rain', s.volumes.rain)}
            ${sliderRow('birds', '🐦 Birdsong', s.volumes.birds)}
            ${sliderRow('master', '🔊 Master', s.volumes.master)}
          </div>

          <div class="mix-actions">
            <button class="mix-btn" id="mix-radio-btn">${s.radioOn ? '⏸ Pause Radio' : '▶ Play Radio'}</button>
            <button class="mix-btn" id="mix-mute-btn">${s.muted ? '🔇 Unmute All' : '🔊 Mute All'}</button>
          </div>
        </div>
      `;

      const moodsEl = container.querySelector('#mix-moods');
      const radioBtn = container.querySelector('#mix-radio-btn');
      const muteBtn = container.querySelector('#mix-mute-btn');
      const vizCanvas = container.querySelector('#mix-viz');
      const vizCtx = vizCanvas.getContext('2d');

      const renderMoods = () => {
        moodsEl.innerHTML = '';
        Object.values(MOOD_PRESETS).forEach((p) => {
          const btn = document.createElement('button');
          btn.className = `mix-mood-btn ${lighting.targetMood === p.id ? 'active' : ''}`;
          const icon = p.id === 'morning' ? '🌅' : p.id === 'golden' ? '🌇' : '🌧';
          btn.innerHTML = `<span>${icon}</span><span>${p.label}</span>`;
          btn.addEventListener('click', () => {
            audio.unlock();
            audio.playSwitch();
            lighting.setMood(p.id);
            audio.applyMoodMix(p.defaultRainVol, p.defaultBirdVol);
            renderMoods();
            syncFromAudio();
          });
          moodsEl.appendChild(btn);
        });
      };

      const syncFromAudio = () => {
        const cur = audio.getState();
        ['lofi', 'rain', 'birds', 'master'].forEach((ch) => {
          const input = container.querySelector(`#sl-${ch}`);
          const val = container.querySelector(`#val-${ch}`);
          if (input) input.value = String(Math.round(cur.volumes[ch] * 100));
          if (val) val.textContent = `${Math.round(cur.volumes[ch] * 100)}%`;
        });
        radioBtn.textContent = cur.radioOn ? '⏸ Pause Radio' : '▶ Play Radio';
        muteBtn.textContent = cur.muted ? '🔇 Unmute All' : '🔊 Mute All';
      };

      ['lofi', 'rain', 'birds', 'master'].forEach((ch) => {
        const input = container.querySelector(`#sl-${ch}`);
        input.addEventListener('input', () => {
          audio.unlock();
          audio.setVolume(ch, Number(input.value) / 100);
          syncFromAudio();
        });
      });

      radioBtn.addEventListener('click', () => {
        audio.unlock();
        audio.toggleRadio();
        audio.playSwitch();
        syncFromAudio();
      });

      muteBtn.addEventListener('click', () => {
        audio.unlock();
        audio.toggleMute();
        syncFromAudio();
      });

      renderMoods();

      // Gentle animated equalizer bars
      let rafId = null;
      let t = 0;
      const drawViz = () => {
        t += 0.05;
        const w = vizCanvas.width;
        const h = vizCanvas.height;
        vizCtx.clearRect(0, 0, w, h);
        vizCtx.fillStyle = 'rgba(20, 24, 38, 0.35)';
        vizCtx.fillRect(0, 0, w, h);

        const data = audio.getVisualizerData();
        const bars = 24;
        const bw = w / bars;
        for (let i = 0; i < bars; i++) {
          let level = 0;
          if (data && !audio.muted && audio.unlocked) {
            level = (data[i % data.length] || 0) / 255;
          }
          // Subtle living shimmer when lo-fi or rain plays
          if (level < 0.06 && !audio.muted && (audio.radioOn || audio.volumes.rain > 0.05)) {
            level = 0.08 + 0.07 * Math.sin(t * 1.9 + i * 0.55);
          }
          const bh = Math.max(4, level * (h - 14));
          vizCtx.fillStyle = i % 3 === 0 ? '#f0a972' : i % 3 === 1 ? '#8cb8a2' : '#94b5df';
          vizCtx.fillRect(i * bw + 3, h - bh - 5, bw - 6, bh);
        }
        rafId = requestAnimationFrame(drawViz);
      };
      drawViz();

      return {
        refresh() {
          renderMoods();
          syncFromAudio();
        },
        destroy() {
          if (rafId) cancelAnimationFrame(rafId);
        }
      };
    }
  };
}

function sliderRow(id, label, value) {
  const pct = Math.round(value * 100);
  return `
    <label class="mix-slider-row">
      <span class="mix-slider-label">${label}</span>
      <input type="range" id="sl-${id}" min="0" max="100" value="${pct}" />
      <span class="mix-slider-val" id="val-${id}">${pct}%</span>
    </label>
  `;
}
