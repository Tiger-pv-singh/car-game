/**
 * Cozy Elmwood House Mini-Map (live bottom-right radar) + Story Journal Overlay ([J] key).
 * Shows all 5 rooms, doorways, player position & facing arrow, Miso the cat dot,
 * landmarks, and the complete 10-milestone story checklist!
 */
export class JournalAndMap {
  constructor({ story, player, cat, getStats, audio, onClose }) {
    this.story = story;
    this.player = player;
    this.cat = cat;
    this.getStats = getStats;
    this.audio = audio;
    this.onClose = onClose;

    this.journalOpen = false;
    this.miniCanvas = document.getElementById('minimap-canvas');
    this.miniCtx = this.miniCanvas ? this.miniCanvas.getContext('2d') : null;
    this.overlay = this._createOverlay();
    document.body.appendChild(this.overlay);

    this.bigCanvas = this.overlay.querySelector('#journal-map-canvas');
    this.bigCtx = this.bigCanvas.getContext('2d');
    this.listEl = this.overlay.querySelector('#journal-checklist');
    this.statsEl = this.overlay.querySelector('#journal-stats');
  }

  _createOverlay() {
    const el = document.createElement('div');
    el.id = 'journal-overlay';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="jr-card">
        <div class="jr-head">
          <div>
            <div class="jr-eyebrow">ELMWOOD HOUSE · FIELD JOURNAL</div>
            <div class="jr-title">The Seven Notes &amp; Floorplan</div>
          </div>
          <button class="jr-close" id="jr-close-btn">Close [J / Esc]</button>
        </div>
        <div class="jr-grid">
          <div class="jr-map-col">
            <canvas id="journal-map-canvas" width="276" height="260"></canvas>
            <div class="jr-legend">
              <span><i style="background:#ffe3c4"></i> You</span>
              <span><i style="background:#f2a65a"></i> Miso</span>
              <span><i style="background:#9be2b8"></i> Clues</span>
            </div>
            <div class="jr-stats" id="journal-stats"></div>
          </div>
          <div class="jr-list-col" id="journal-checklist"></div>
        </div>
      </div>
    `;
    el.querySelector('#jr-close-btn').addEventListener('click', () => this.close());
    el.addEventListener('mousedown', (e) => { if (e.target === el) this.close(); });
    return el;
  }

  toggle() {
    if (this.journalOpen) this.close();
    else this.open();
  }

  open() {
    if (this.journalOpen) return;
    this.journalOpen = true;
    this.player.clearKeys();
    this.player.exitPointerLock();
    if (this.audio && this.audio.playJournal) this.audio.playJournal();
    else if (this.audio && this.audio.playClick) this.audio.playClick();
    this.renderJournal();
    this.overlay.classList.remove('hidden');
  }

  close() {
    if (!this.journalOpen) return;
    this.journalOpen = false;
    this.overlay.classList.add('hidden');
    if (this.onClose) this.onClose();
  }

  renderJournal() {
    const items = this.story.getChecklist();
    this.listEl.innerHTML = '';
    items.forEach((it) => {
      const row = document.createElement('div');
      row.className = `jr-item ${it.done ? 'done' : ''}`;
      row.innerHTML = `
        <span class="jr-check">${it.done ? '✓' : '○'}</span>
        <div>
          <div class="jr-it-title">${it.act} · ${it.title}</div>
          <div class="jr-it-sub">${it.where}</div>
        </div>
      `;
      this.listEl.appendChild(row);
    });

    const s = this.getStats();
    const prog = this.story.getProgress();
    this.statsEl.innerHTML = `
      <span><b>${prog.done}/${prog.total}</b> Notes</span>
      <span><b>${s.clean}%</b> Clean</span>
      <span><b>${s.photos}</b> Photos</span>
      <span><b>${s.species}</b> Species</span>
    `;
    this._drawHouseMap(this.bigCtx, this.bigCanvas.width, this.bigCanvas.height, true);
  }

  updateMiniMap() {
    if (this.miniCtx) {
      this._drawHouseMap(this.miniCtx, this.miniCanvas.width, this.miniCanvas.height, false);
    }
    if (this.journalOpen) {
      this._drawHouseMap(this.bigCtx, this.bigCanvas.width, this.bigCanvas.height, true);
    }
  }

  _drawHouseMap(ctx, w, h, detailed) {
    // World X[-3.4, 12.2] (15.6m), Z[-2.5, 17.8] (20.3m) including Backyard!
    const pad = detailed ? 14 : 7;
    const scale = Math.min((w - pad * 2) / 15.8, (h - pad * 2) / 20.5);
    const ox = (w - 15.6 * scale) / 2;
    const oy = (h - 20.3 * scale) / 2;
    const tx = (x) => ox + (x + 3.4) * scale;
    const tz = (z) => oy + (z + 2.5) * scale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = detailed ? 'rgba(16, 19, 30, 0.92)' : 'rgba(16, 19, 30, 0.68)';
    ctx.fillRect(0, 0, w, h);

    const drawRoom = (x1, z1, x2, z2, fill, label) => {
      ctx.fillStyle = fill;
      ctx.fillRect(tx(x1), tz(z1), (x2 - x1) * scale, (z2 - z1) * scale);
      ctx.strokeStyle = 'rgba(245, 232, 210, 0.48)';
      ctx.lineWidth = detailed ? 2 : 1.1;
      ctx.strokeRect(tx(x1), tz(z1), (x2 - x1) * scale, (z2 - z1) * scale);
      if (detailed) {
        ctx.fillStyle = 'rgba(248, 240, 224, 0.72)';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(label, tx((x1 + x2) / 2), tz((z1 + z2) / 2) + 3);
      }
    };

    drawRoom(-3.4, 8.8, 12.2, 17.8, 'rgba(94, 143, 87, 0.30)', 'BACKYARD');
    drawRoom(5.0, 8.8, 9.2, 12.0, 'rgba(154, 109, 72, 0.42)', 'DECK');
    drawRoom(-3.0, -2.5, 3.0, 2.5, 'rgba(168, 134, 98, 0.28)', 'BEDROOM');
    drawRoom(3.0, -2.5, 9.0, 2.5, 'rgba(140, 184, 155, 0.24)', 'LIVING');
    drawRoom(-3.0, 2.5, 9.0, 4.7, 'rgba(196, 168, 134, 0.22)', 'HALLWAY');
    drawRoom(-3.0, 4.7, 1.2, 8.8, 'rgba(130, 178, 200, 0.26)', 'BATH');
    drawRoom(1.2, 4.7, 9.0, 8.8, 'rgba(218, 164, 120, 0.25)', 'KITCHEN');

    // Door openings (clear notches)
    ctx.fillStyle = detailed ? '#2c2f3f' : '#232635';
    const gap = (x1, x2, z) => ctx.fillRect(tx(x1), tz(z) - 2, (x2 - x1) * scale, 4);
    gap(0.45, 1.75, 2.5);
    gap(4.15, 5.85, 2.5);
    gap(-1.35, -0.05, 4.7);
    gap(3.15, 5.55, 4.7);
    gap(6.1, 7.6, 8.8);

    // Firepit dot
    ctx.fillStyle = '#ff9b42';
    ctx.beginPath();
    ctx.arc(tx(2.4), tz(14.4), detailed ? 4.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Clue markers (green dots)
    const clues = [
      [-1.35, 2.86, this.story.steps.note1],
      [-2.25, -2.14, this.story.steps.closet],
      [2.44, -0.32, this.story.steps.laptop],
      [6.75, 0.22, this.story.steps.ledger],
      [4.55, 8.28, this.story.steps.kettle]
    ];
    clues.forEach(([cx, cz, done]) => {
      ctx.fillStyle = done ? 'rgba(140, 184, 155, 0.45)' : '#9be2b8';
      ctx.beginPath();
      ctx.arc(tx(cx), tz(cz), detailed ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Miso dot (ginger orange!)
    if (this.cat) {
      ctx.fillStyle = '#f2a65a';
      ctx.beginPath();
      ctx.arc(tx(this.cat.position.x), tz(this.cat.position.z), detailed ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player arrow with facing yaw
    const px = tx(this.player.position.x);
    const pz = tz(this.player.position.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle = '#ffe3c4';
    ctx.beginPath();
    ctx.moveTo(0, detailed ? -7.5 : -5);
    ctx.lineTo(detailed ? 5 : 3.5, detailed ? 5.5 : 3.5);
    ctx.lineTo(0, detailed ? 2.5 : 1.5);
    ctx.lineTo(detailed ? -5 : -3.5, detailed ? 5.5 : 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
