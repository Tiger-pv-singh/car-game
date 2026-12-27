import { getBestScore, setBestScore } from '../../core/storage.js';

/**
 * 4 Playable Parody Retro Console Games + 4 Live Animated TV Channels
 * mounted cleanly onto the Living Room TV canvas!
 */

// === Shared Drawing Helpers ===
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function shadeHex(hex, amount) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

function drawOverlay(ctx, w, h, title, subtitle, accent = '#ffe3c4') {
  ctx.fillStyle = 'rgba(8, 10, 18, 0.76)';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `bold ${Math.max(18, Math.min(28, Math.floor(w * 0.048)))}px system-ui, sans-serif`;
  ctx.fillText(title, w / 2, h / 2 - 12);
  ctx.fillStyle = 'rgba(255, 240, 222, 0.85)';
  ctx.font = `${Math.max(12, Math.min(15, Math.floor(w * 0.026)))}px system-ui, sans-serif`;
  ctx.fillText(subtitle, w / 2, h / 2 + 18);
  ctx.restore();
}

// === 1. TETRO (Tetris parody) ===
export function startTetroGame(canvas, onScore) {
  const ctx = canvas.getContext('2d');
  const COLS = 10, ROWS = 20;
  const cw = Math.max(10, Math.floor(Math.min((canvas.width - 16) / (COLS + 8.5), (canvas.height - 16) / ROWS)));
  const boardW = COLS * cw;
  const boardH = ROWS * cw;
  const ox = Math.floor((canvas.width - boardW) / 2);
  const oy = Math.floor((canvas.height - boardH) / 2);
  const sideW = Math.max(66, Math.min(126, ox - 14));

  const SHAPES = [
    { id: 0, m: [[1, 1, 1, 1]], c: '#56cfe1' },       // I
    { id: 1, m: [[1, 1], [1, 1]], c: '#ffd166' },     // O
    { id: 2, m: [[0, 1, 0], [1, 1, 1]], c: '#b388eb' }, // T
    { id: 3, m: [[1, 0, 0], [1, 1, 1]], c: '#5e9cff' }, // J
    { id: 4, m: [[0, 0, 1], [1, 1, 1]], c: '#f4a261' }, // L
    { id: 5, m: [[0, 1, 1], [1, 1, 0]], c: '#6ecb95' }, // S
    { id: 6, m: [[1, 1, 0], [0, 1, 1]], c: '#ef6f6c' }  // Z
  ];

  let board, bag, piece, nextPiece, holdIdx, canHold;
  let score, lines, level, dead, dropAcc, lastTime, rafId;
  let clearingRows, clearTimer, particles, shakeT, dropTrail;

  const cloneMatrix = (m) => m.map((r) => [...r]);

  const refillBag = () => {
    const items = [0, 1, 2, 3, 4, 5, 6];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    bag.push(...items);
  };

  const pullShape = () => {
    if (bag.length < 3) refillBag();
    return SHAPES[bag.shift()];
  };

  const reportScore = () => {
    const best = setBestScore('tetro', score);
    if (onScore) onScore(`Score: ${score} · Lv ${level} · Lines: ${lines} · Best: ${best}`);
    return best;
  };

  const collide = (m, px, py) => {
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        const nx = px + c, ny = py + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  };

  const spawnFromShape = (s) => {
    piece = {
      id: s.id,
      m: cloneMatrix(s.m),
      c: s.c,
      x: Math.floor((COLS - s.m[0].length) / 2),
      y: 0
    };
    if (collide(piece.m, piece.x, piece.y)) {
      dead = true;
      setBestScore('tetro', score);
      reportScore();
    }
  };

  const spawnNext = () => {
    const s = nextPiece || pullShape();
    nextPiece = pullShape();
    canHold = true;
    spawnFromShape(s);
  };

  const getGhostY = () => {
    let gy = piece.y;
    while (!collide(piece.m, piece.x, gy + 1)) gy++;
    return gy;
  };

  const spawnLineParticles = (rowsList) => {
    rowsList.forEach((r) => {
      for (let c = 0; c < COLS; c++) {
        const col = board[r][c] || '#ffe3c4';
        const px = ox + c * cw + cw / 2;
        const py = oy + r * cw + cw / 2;
        for (let k = 0; k < 3; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 145;
          particles.push({
            x: px,
            y: py,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 60,
            s: 2.5 + Math.random() * 3.5,
            life: 0.45 + Math.random() * 0.35,
            maxLife: 0.8,
            c: k === 0 ? '#fff5dc' : col
          });
        }
      }
    });
  };

  const commitClear = () => {
    const count = clearingRows.length;
    const sorted = [...clearingRows].sort((a, b) => b - a);
    sorted.forEach((r) => board.splice(r, 1));
    for (let i = 0; i < count; i++) board.unshift(Array(COLS).fill(null));
    lines += count;
    level = 1 + Math.floor(lines / 6);
    score += ([0, 100, 300, 500, 800][count] || 800) * level;
    if (count >= 4) shakeT = 0.22;
    else if (count >= 2) shakeT = 0.1;
    clearingRows = [];
    clearTimer = 0;
    reportScore();
    spawnNext();
  };

  const lock = () => {
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (v && piece.y + r >= 0 && piece.y + r < ROWS) {
        board[piece.y + r][piece.x + c] = piece.c;
      }
    }));
    const full = [];
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every(Boolean)) full.push(r);
    }
    if (full.length > 0) {
      clearingRows = full;
      clearTimer = 0.18;
      spawnLineParticles(full);
    } else {
      reportScore();
      spawnNext();
    }
  };

  const rotate = (ccw = false) => {
    const m = piece.m;
    const rot = ccw
      ? m[0].map((_, i) => m.map((row) => row[m[0].length - 1 - i]))
      : m[0].map((_, i) => m.map((row) => row[i]).reverse());
    const kicks = [
      [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0],
      [0, -1], [-1, -1], [1, -1]
    ];
    for (const [kx, ky] of kicks) {
      if (!collide(rot, piece.x + kx, piece.y + ky)) {
        piece.m = rot;
        piece.x += kx;
        piece.y += ky;
        return;
      }
    }
  };

  const hold = () => {
    if (!canHold || dead || clearTimer > 0) return;
    const prev = holdIdx;
    holdIdx = piece.id;
    canHold = false;
    dropAcc = 0;
    if (prev === null) {
      const s = nextPiece;
      nextPiece = pullShape();
      spawnFromShape(s);
    } else {
      spawnFromShape(SHAPES[prev]);
    }
  };

  const drawBevelBlock = (x, y, size, color, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const pad = 1;
    const s = size - pad * 2;
    const bx = x + pad, by = y + pad;
    const bevel = Math.max(2, Math.floor(s * 0.2));

    ctx.fillStyle = color;
    ctx.fillRect(bx, by, s, s);

    // Top + left highlight bevel
    ctx.fillStyle = shadeHex(color, 52);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + s, by);
    ctx.lineTo(bx + s - bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + s - bevel);
    ctx.lineTo(bx, by + s);
    ctx.closePath();
    ctx.fill();

    // Bottom + right shadow bevel
    ctx.fillStyle = shadeHex(color, -55);
    ctx.beginPath();
    ctx.moveTo(bx + s, by);
    ctx.lineTo(bx + s, by + s);
    ctx.lineTo(bx, by + s);
    ctx.lineTo(bx + bevel, by + s - bevel);
    ctx.lineTo(bx + s - bevel, by + s - bevel);
    ctx.lineTo(bx + s - bevel, by + bevel);
    ctx.closePath();
    ctx.fill();

    // Inner glossy core
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(bx + bevel, by + bevel, Math.max(1, s - bevel * 2), Math.max(1, Math.floor((s - bevel * 2) * 0.4)));
    ctx.restore();
  };

  const drawMiniPiece = (shape, cx, cy, boxS, alpha = 1) => {
    if (!shape) return;
    const m = shape.m;
    const cols = m[0].length, rows = m.length;
    const block = Math.max(7, Math.min(13, Math.floor((boxS - 14) / Math.max(cols, rows, 3))));
    const sx = Math.floor(cx - (cols * block) / 2);
    const sy = Math.floor(cy - (rows * block) / 2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (m[r][c]) drawBevelBlock(sx + c * block, sy + r * block, block, shape.c, alpha);
      }
    }
  };

  const drawPanel = (px, py, pw, ph, label) => {
    ctx.fillStyle = 'rgba(24, 31, 49, 0.92)';
    roundRect(ctx, px, py, pw, ph, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 160, 220, 0.25)';
    ctx.lineWidth = 1.25;
    roundRect(ctx, px, py, pw, ph, 7);
    ctx.stroke();

    if (label) {
      ctx.fillStyle = 'rgba(195, 212, 245, 0.72)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, px + pw / 2, py + 14);
    }
  };

  const reset = () => {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    bag = [];
    holdIdx = null;
    canHold = true;
    score = 0;
    lines = 0;
    level = 1;
    dead = false;
    dropAcc = 0;
    clearingRows = [];
    clearTimer = 0;
    particles = [];
    dropTrail = [];
    shakeT = 0;
    nextPiece = pullShape();
    spawnNext();
    if (onScore) onScore(`Score: 0 · Lv 1 · Lines: 0 · Best: ${getBestScore('tetro')}`);
  };

  const onKey = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
    if (dead && (e.code === 'Space' || e.code === 'Enter')) { reset(); return; }
    if (dead || clearTimer > 0) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (!collide(piece.m, piece.x - 1, piece.y)) piece.x--;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (!collide(piece.m, piece.x + 1, piece.y)) piece.x++;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (!collide(piece.m, piece.x, piece.y + 1)) {
        piece.y++;
        score += 1;
        dropAcc = 0;
        reportScore();
      } else {
        lock();
      }
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') {
      rotate(false);
    } else if (e.code === 'KeyZ') {
      rotate(true);
    } else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      hold();
    } else if (e.code === 'Space') {
      const startY = piece.y;
      let dist = 0;
      while (!collide(piece.m, piece.x, piece.y + 1)) { piece.y++; dist++; }
      if (dist > 0) {
        score += dist * 2;
        piece.m.forEach((row, r) => row.forEach((v, c) => {
          if (v) {
            dropTrail.push({
              x: ox + (piece.x + c) * cw + 1,
              y: oy + (startY + r) * cw,
              h: dist * cw,
              w: cw - 2,
              c: piece.c,
              life: 0.16
            });
          }
        }));
      }
      lock();
    }
  };

  window.addEventListener('keydown', onKey);
  reset();
  lastTime = performance.now();

  const loop = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);

    if (!dead) {
      if (clearTimer > 0) {
        clearTimer -= dt;
        if (clearTimer <= 0) commitClear();
      } else {
        dropAcc += dt;
        const spd = Math.max(0.11, 0.56 - (level - 1) * 0.055);
        if (dropAcc >= spd) {
          dropAcc = 0;
          if (!collide(piece.m, piece.x, piece.y + 1)) piece.y++;
          else lock();
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
    }
    for (let i = dropTrail.length - 1; i >= 0; i--) {
      dropTrail[i].life -= dt;
      if (dropTrail[i].life <= 0) dropTrail.splice(i, 1);
    }

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, '#0f1423');
    bg.addColorStop(1, '#182036');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (shakeT > 0) {
      const mag = shakeT * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Board frame
    ctx.fillStyle = '#141a2b';
    roundRect(ctx, ox - 4, oy - 4, boardW + 8, boardH + 8, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 150, 230, 0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, ox - 4, oy - 4, boardW + 8, boardH + 8, 6);
    ctx.stroke();

    // Grid & locked blocks
    for (let r = 0; r < ROWS; r++) {
      const isClearing = clearingRows.includes(r);
      for (let c = 0; c < COLS; c++) {
        const bx = ox + c * cw;
        const by = oy + r * cw;
        if (board[r][c]) {
          drawBevelBlock(bx, by, cw, board[r][c], isClearing ? 0.5 : 1);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.015)';
          ctx.fillRect(bx + 1, by + 1, cw - 2, cw - 2);
        }
      }
      if (isClearing) {
        const flash = Math.sin((clearTimer / 0.18) * Math.PI);
        ctx.fillStyle = `rgba(255, 248, 214, ${0.4 + flash * 0.55})`;
        ctx.fillRect(ox, oy + r * cw, boardW, cw);
      }
    }

    // Hard drop trails
    dropTrail.forEach((tr) => {
      ctx.fillStyle = tr.c;
      ctx.globalAlpha = (tr.life / 0.16) * 0.22;
      ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
    });
    ctx.globalAlpha = 1;

    // Ghost piece + Active piece
    if (!dead && clearTimer <= 0) {
      const gy = getGhostY();
      if (gy > piece.y) {
        piece.m.forEach((row, r) => row.forEach((v, c) => {
          if (!v) return;
          const bx = ox + (piece.x + c) * cw + 1;
          const by = oy + (gy + r) * cw + 1;
          ctx.fillStyle = piece.c;
          ctx.globalAlpha = 0.14;
          ctx.fillRect(bx, by, cw - 2, cw - 2);
          ctx.globalAlpha = 0.65;
          ctx.strokeStyle = piece.c;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx + 0.5, by + 0.5, cw - 3, cw - 3);
        }));
        ctx.globalAlpha = 1;
      }

      piece.m.forEach((row, r) => row.forEach((v, c) => {
        if (v && piece.y + r >= 0) {
          drawBevelBlock(ox + (piece.x + c) * cw, oy + (piece.y + r) * cw, cw, piece.c);
        }
      }));
    }

    // Particles
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      ctx.restore();
    });

    // Side HUD — Left (HOLD + mini keys)
    const lx = Math.max(6, ox - sideW - 10);
    if (ox > sideW + 10) {
      drawPanel(lx, oy + 4, sideW, 74, 'HOLD');
      if (holdIdx !== null) {
        drawMiniPiece(SHAPES[holdIdx], lx + sideW / 2, oy + 46, Math.min(sideW, 66), canHold ? 1 : 0.42);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.font = '10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('C / SHIFT', lx + sideW / 2, oy + 48);
      }

      drawPanel(lx, oy + 90, sideW, 86, 'LEVEL');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`${level}`, lx + sideW / 2, oy + 126);
      ctx.fillStyle = 'rgba(195,212,245,0.68)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('LINES', lx + sideW / 2, oy + 146);
      ctx.fillStyle = '#6ecb95';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`${lines}`, lx + sideW / 2, oy + 164);
    }

    // Side HUD — Right (NEXT + SCORE + BEST)
    const rx = ox + boardW + 10;
    if (canvas.width - rx > sideW + 4) {
      drawPanel(rx, oy + 4, sideW, 74, 'NEXT');
      drawMiniPiece(nextPiece, rx + sideW / 2, oy + 46, Math.min(sideW, 66));

      const best = getBestScore('tetro');
      drawPanel(rx, oy + 90, sideW, 96, 'SCORE');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe8c2';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`${score}`, rx + sideW / 2, oy + 124);
      ctx.fillStyle = 'rgba(195,212,245,0.68)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('BEST', rx + sideW / 2, oy + 148);
      ctx.fillStyle = '#56cfe1';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`${Math.max(best, score)}`, rx + sideW / 2, oy + 168);
    }

    ctx.restore();

    if (dead) {
      drawOverlay(ctx, canvas.width, canvas.height, `TETRO OVER — ${score}`, 'Press Space / Enter to Play Again');
    }
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    hint: '← → Move · ↑ Rotate · ↓ Drop · Space Hard · C/Shift Hold',
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    }
  };
}

// === 2. BLOC-MAN (Pac-Man parody) ===
export function startBlocManGame(canvas, onScore) {
  const ctx = canvas.getContext('2d');
  const MAP = [
    '###############',
    '#o.....#.....o#',
    '#.##.#.#.#.##.#',
    '#.............#',
    '#.##.#.#.#.##.#',
    ' ....#   #.... ',
    '###.##.#.##.###',
    '#......#......#',
    '#.##.#####.##.#',
    '#o...........o#',
    '###############'
  ];
  const TUNNEL_ROW = 5;
  const rows = MAP.length, cols = MAP[0].length;
  const hudH = 26;
  const cw = Math.max(14, Math.floor(Math.min((canvas.width - 16) / cols, (canvas.height - hudH - 8) / rows)));
  const ox = Math.floor((canvas.width - cols * cw) / 2);
  const oy = hudH + Math.floor((canvas.height - hudH - rows * cw) / 2);

  let pellets, hero, ghosts, score, lives, level, powerTimer, powerDuration;
  let dead, deathTimer, levelBannerTimer, popups, crumbs, acc, lastTime, rafId;

  const isWall = (x, y) => {
    if (y < 0 || y >= rows) return true;
    if (y === TUNNEL_ROW && (x < 0 || x >= cols)) return false;
    if (x < 0 || x >= cols) return true;
    return MAP[y][x] === '#';
  };

  const wrapX = (x, y) => {
    if (y !== TUNNEL_ROW) return x;
    if (x < 0) return cols - 1;
    if (x >= cols) return 0;
    return x;
  };

  const spawnPellets = () => {
    pellets = new Set();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (MAP[y][x] === '.' || MAP[y][x] === 'o') pellets.add(`${x},${y}:${MAP[y][x]}`);
      }
    }
  };

  const resetPositions = () => {
    hero = { x: 7, y: 9, px: 7, py: 9, dx: 0, dy: 0, ndx: 1, ndy: 0 };
    ghosts = [
      { x: 6, y: 5, px: 6, py: 5, dx: 0, dy: -1, c: '#ef6f6c', homeX: 6, homeY: 5, cooldown: 0 },
      { x: 8, y: 5, px: 8, py: 5, dx: 0, dy: -1, c: '#56cfe1', homeX: 8, homeY: 5, cooldown: 0 },
      { x: 7, y: 3, px: 7, py: 3, dx: 1, dy: 0, c: '#ff9eb5', homeX: 7, homeY: 5, cooldown: 0 }
    ];
    powerTimer = 0;
    acc = 0;
  };

  const reportScore = () => {
    const best = setBestScore('blocman', score);
    if (onScore) onScore(`Score: ${score} · Lv ${level} · Lives: ${lives} · Best: ${best}`);
    return best;
  };

  const reset = () => {
    score = 0;
    lives = 3;
    level = 1;
    dead = false;
    deathTimer = 0;
    levelBannerTimer = 0;
    powerDuration = 6.5;
    popups = [];
    crumbs = [];
    spawnPellets();
    resetPositions();
    if (onScore) onScore(`Score: 0 · Lv 1 · Lives: 3 · Best: ${getBestScore('blocman')}`);
  };

  const onKey = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
    if (dead && (e.code === 'Space' || e.code === 'Enter')) { reset(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { hero.ndx = -1; hero.ndy = 0; }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { hero.ndx = 1; hero.ndy = 0; }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { hero.ndx = 0; hero.ndy = -1; }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { hero.ndx = 0; hero.ndy = 1; }
  };
  window.addEventListener('keydown', onKey);
  reset();
  lastTime = performance.now();

  const spawnCrumbs = (gx, gy, color, count = 6) => {
    const cx = ox + gx * cw + cw / 2;
    const cy = oy + gy * cw + cw / 2;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      crumbs.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0.32, c: color });
    }
  };

  const handleCatch = () => {
    lives--;
    spawnCrumbs(hero.x, hero.y, '#ffd166', 14);
    reportScore();
    if (lives <= 0) {
      dead = true;
    } else {
      deathTimer = 0.85;
    }
  };

  const step = () => {
    if (dead || deathTimer > 0 || levelBannerTimer > 0) return;

    hero.px = hero.x;
    hero.py = hero.y;
    const prevHX = hero.x, prevHY = hero.y;

    if (!isWall(hero.x + hero.ndx, hero.y + hero.ndy)) {
      hero.dx = hero.ndx;
      hero.dy = hero.ndy;
    }
    if (!isWall(hero.x + hero.dx, hero.y + hero.dy)) {
      hero.x = wrapX(hero.x + hero.dx, hero.y + hero.dy);
      hero.y = hero.y + hero.dy;
    }

    const k1 = `${hero.x},${hero.y}:.`;
    const k2 = `${hero.x},${hero.y}:o`;
    if (pellets.has(k1)) {
      pellets.delete(k1);
      score += 10;
      spawnCrumbs(hero.x, hero.y, '#ffe8c2', 4);
      reportScore();
    }
    if (pellets.has(k2)) {
      pellets.delete(k2);
      score += 50;
      powerDuration = Math.max(3.6, 6.8 - (level - 1) * 0.5);
      powerTimer = powerDuration;
      spawnCrumbs(hero.x, hero.y, '#ffd166', 10);
      popups.push({ x: ox + hero.x * cw + cw / 2, y: oy + hero.y * cw, text: '+50', life: 0.75, c: '#ffd166' });
      reportScore();
    }

    if (pellets.size === 0) {
      score += 200;
      level++;
      levelBannerTimer = 1.4;
      popups.push({ x: canvas.width / 2, y: oy + (rows * cw) / 2 - 22, text: `CLEAR +200`, life: 1.2, c: '#6ecb95' });
      spawnPellets();
      resetPositions();
      reportScore();
      return;
    }

    for (const g of ghosts) {
      const prevGX = g.x, prevGY = g.y;
      g.px = g.x;
      g.py = g.y;
      if (g.cooldown > 0) {
        g.cooldown = Math.max(0, g.cooldown - 1);
        continue;
      }
      const allDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !isWall(g.x + dx, g.y + dy));
      if (allDirs.length) {
        const nonRev = allDirs.filter(([dx, dy]) => !(dx === -g.dx && dy === -g.dy));
        const pool = nonRev.length ? nonRev : allDirs;
        let pick = pool[Math.floor(Math.random() * pool.length)];

        if (powerTimer > 0) {
          // Scared: bias away from hero
          if (Math.random() < 0.7) {
            pool.sort((a, b) => {
              const da = Math.hypot(g.x + a[0] - hero.x, g.y + a[1] - hero.y);
              const db = Math.hypot(g.x + b[0] - hero.x, g.y + b[1] - hero.y);
              return db - da;
            });
            pick = pool[0];
          }
        } else if (Math.random() < (g.c === '#ef6f6c' ? 0.58 : 0.32)) {
          // Mild chase bias
          pool.sort((a, b) => {
            const da = Math.hypot(g.x + a[0] - hero.x, g.y + a[1] - hero.y);
            const db = Math.hypot(g.x + b[0] - hero.x, g.y + b[1] - hero.y);
            return da - db;
          });
          pick = pool[0];
        } else {
          const keep = pool.find(([dx, dy]) => dx === g.dx && dy === g.dy);
          if (keep && Math.random() < 0.65) pick = keep;
        }
        g.dx = pick[0];
        g.dy = pick[1];
        g.x = wrapX(g.x + g.dx, g.y + g.dy);
        g.y = g.y + g.dy;
      }

      const hitSame = g.x === hero.x && g.y === hero.y;
      const hitSwap = g.x === prevHX && g.y === prevHY && prevGX === hero.x && prevGY === hero.y;
      if (hitSame || hitSwap) {
        if (powerTimer > 0) {
          score += 100;
          popups.push({
            x: ox + hero.x * cw + cw / 2,
            y: oy + hero.y * cw,
            text: '+100',
            life: 0.9,
            c: '#56cfe1'
          });
          spawnCrumbs(hero.x, hero.y, '#56cfe1', 10);
          g.x = 7; g.y = 5; g.px = 7; g.py = 5; g.cooldown = 3;
          reportScore();
        } else {
          handleCatch();
          return;
        }
      }
    }
  };

  const interpPos = (entity, t) => {
    const ix = Math.abs(entity.x - entity.px) > 1 ? entity.x : lerp(entity.px, entity.x, t);
    const iy = Math.abs(entity.y - entity.py) > 1 ? entity.y : lerp(entity.py, entity.y, t);
    return [ox + ix * cw + cw / 2, oy + iy * cw + cw / 2];
  };

  const loop = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const stepInterval = Math.max(0.115, 0.21 - (level - 1) * 0.018);

    if (!dead) {
      if (deathTimer > 0) {
        deathTimer -= dt;
        if (deathTimer <= 0) resetPositions();
      } else if (levelBannerTimer > 0) {
        levelBannerTimer -= dt;
      } else {
        if (powerTimer > 0) powerTimer = Math.max(0, powerTimer - dt);
        acc += dt;
        while (acc >= stepInterval) {
          acc -= stepInterval;
          step();
          if (deathTimer > 0 || levelBannerTimer > 0) { acc = 0; break; }
        }
      }
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      popups[i].y -= 32 * dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const p = crumbs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) crumbs.splice(i, 1);
    }

    const frac = Math.min(1, acc / stepInterval);

    // Background
    ctx.fillStyle = '#090d1b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // HUD Header
    ctx.fillStyle = '#11172b';
    ctx.fillRect(0, 0, canvas.width, hudH);
    ctx.strokeStyle = 'rgba(70, 120, 220, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, hudH); ctx.lineTo(canvas.width, hudH); ctx.stroke();

    // Lives icons
    for (let i = 0; i < lives; i++) {
      const lx = 18 + i * 20;
      const ly = hudH / 2;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 6.5, 0.4, Math.PI * 2 - 0.4);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe8c2';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`LV ${level}   SCORE ${score}`, canvas.width / 2, hudH / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#56cfe1';
    ctx.fillText(`BEST ${Math.max(getBestScore('blocman'), score)}`, canvas.width - 12, hudH / 2 + 4);

    // Walls
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (MAP[y][x] === '#') {
          const wx = ox + x * cw + 1;
          const wy = oy + y * cw + 1;
          ctx.fillStyle = '#1c3a7a';
          roundRect(ctx, wx, wy, cw - 2, cw - 2, 4);
          ctx.fill();
          ctx.strokeStyle = '#4776e6';
          ctx.lineWidth = 1.2;
          roundRect(ctx, wx + 1, wy + 1, cw - 4, cw - 4, 3);
          ctx.stroke();
        }
      }
    }

    // Tunnel wrap indicator chevrons on row 5
    const ty = oy + TUNNEL_ROW * cw + cw / 2;
    const chevAlpha = 0.35 + Math.sin(now * 0.008) * 0.25;
    ctx.strokeStyle = `rgba(86, 207, 225, ${chevAlpha})`;
    ctx.lineWidth = 2;
    // Left chevron
    ctx.beginPath();
    ctx.moveTo(ox + 3, ty - 5); ctx.lineTo(ox - 5, ty); ctx.lineTo(ox + 3, ty + 5);
    ctx.stroke();
    // Right chevron
    const rxEdge = ox + cols * cw;
    ctx.beginPath();
    ctx.moveTo(rxEdge - 3, ty - 5); ctx.lineTo(rxEdge + 5, ty); ctx.lineTo(rxEdge - 3, ty + 5);
    ctx.stroke();

    // Pellets
    const pulse = 1 + Math.sin(now * 0.009) * 0.22;
    pellets.forEach((p) => {
      const [coords, kind] = p.split(':');
      const [x, y] = coords.split(',').map(Number);
      const px = ox + x * cw + cw / 2;
      const py = oy + y * cw + cw / 2;
      if (kind === 'o') {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
        ctx.beginPath(); ctx.arc(px, py, cw * 0.3 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(px, py, cw * 0.19 * pulse, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#ffe8c2';
        ctx.beginPath(); ctx.arc(px, py, Math.max(2, cw * 0.085), 0, Math.PI * 2); ctx.fill();
      }
    });

    // Crumbs
    crumbs.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / 0.32);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      ctx.restore();
    });

    // Hero
    const [hx, hy] = interpPos(hero, deathTimer > 0 ? 1 : frac);
    const moving = hero.dx !== 0 || hero.dy !== 0;
    let heroScale = 1;
    let mouth = moving ? (0.06 + (0.5 + 0.5 * Math.sin(now * 0.02)) * 0.62) : 0.24;
    if (deathTimer > 0) {
      const dp = 1 - deathTimer / 0.85;
      mouth = 0.25 + dp * 2.6;
      heroScale = Math.max(0.15, 1 - dp * 0.85);
    }
    const ang = Math.atan2(hero.dy, hero.dx);
    if (!dead) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(heroScale, heroScale);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, cw * 0.39, ang + mouth, ang + Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();
      // Subtle shine eye
      ctx.fillStyle = '#090d1b';
      const ex = Math.cos(ang - 0.9) * cw * 0.17;
      const ey = Math.sin(ang - 0.9) * cw * 0.17;
      ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.4, cw * 0.055), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Ghosts
    const scared = powerTimer > 0;
    const flashing = scared && powerTimer < 2.2 && Math.floor(now / 120) % 2 === 0;
    ghosts.forEach((g) => {
      const [gx, gy] = interpPos(g, deathTimer > 0 ? 1 : frac);
      const r = cw * 0.37;
      ctx.save();
      ctx.translate(gx, gy);
      if (g.cooldown > 0) ctx.globalAlpha = 0.55;

      // Body + wavy skirt
      ctx.fillStyle = scared ? (flashing ? '#f4f7ff' : '#3566ff') : g.c;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r, Math.PI, 0);
      ctx.lineTo(r, r * 0.85);
      const wave = Math.sin(now * 0.018 + g.homeX) * r * 0.12;
      ctx.lineTo(r * 0.5, r * 0.58 + wave);
      ctx.lineTo(0, r * 0.85 - wave);
      ctx.lineTo(-r * 0.5, r * 0.58 + wave);
      ctx.lineTo(-r, r * 0.85);
      ctx.closePath();
      ctx.fill();

      // Eyes
      if (scared) {
        ctx.fillStyle = flashing ? '#ef4444' : '#ffe8c2';
        ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.12, r * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.12, r * 0.14, 0, Math.PI * 2); ctx.fill();
        // Worried wavy mouth
        ctx.strokeStyle = flashing ? '#ef4444' : '#ffe8c2';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, r * 0.25);
        ctx.lineTo(-r * 0.22, r * 0.12);
        ctx.lineTo(0, r * 0.25);
        ctx.lineTo(r * 0.22, r * 0.12);
        ctx.lineTo(r * 0.45, r * 0.25);
        ctx.stroke();
      } else {
        const lx = g.dx * r * 0.14;
        const ly = g.dy * r * 0.14;
        [-r * 0.33, r * 0.33].forEach((ex) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(ex, -r * 0.14, r * 0.22, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#142b6f';
          ctx.beginPath(); ctx.arc(ex + lx, -r * 0.14 + ly, r * 0.11, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.restore();
    });

    // Floating score popups
    popups.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.6));
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090d1b';
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.c;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    });

    if (levelBannerTimer > 0) {
      drawOverlay(ctx, canvas.width, canvas.height, `LEVEL ${level}!`, 'Ghosts sped up — get ready!', '#6ecb95');
    } else if (dead) {
      drawOverlay(ctx, canvas.width, canvas.height, `GAME OVER — ${score}`, 'Press Space / Enter to Play Again');
    }

    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    hint: 'WASD / Arrows Move · Row 5 wraps · Big pellets scare ghosts!',
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
    }
  };
}

// === 3. DINO-HOP (Chrome Dino parody) ===
export function startDinoGame(canvas, onScore) {
  const ctx = canvas.getContext('2d');
  const groundY = canvas.height - 52;
  let dy, vy, obs, clouds, pebbles, dust, score, speed, dead, spawnT, duck;
  let lastMilestone, milestoneTimer, milestoneLabel, runPhase, lastTime, rafId;

  const initScenery = () => {
    clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (i * canvas.width) / 4.5 + Math.random() * 60,
      y: 36 + Math.random() * Math.max(40, groundY * 0.38),
      s: 0.7 + Math.random() * 0.65
    }));
    pebbles = Array.from({ length: 24 }, (_, i) => ({
      x: (i * canvas.width) / 24 + Math.random() * 20,
      y: groundY + 6 + Math.random() * 22,
      w: 3 + Math.random() * 10,
      h: 2 + (Math.random() > 0.7 ? 1 : 0)
    }));
  };

  const reset = () => {
    dy = groundY;
    vy = 0;
    obs = [];
    dust = [];
    score = 0;
    speed = 265;
    dead = false;
    spawnT = 0.95;
    duck = false;
    lastMilestone = 0;
    milestoneTimer = 0;
    milestoneLabel = '';
    runPhase = 0;
    initScenery();
    if (onScore) onScore(`Score: 0 · Best: ${getBestScore('dinohop')}`);
  };

  const jump = () => {
    if (dead) { reset(); return; }
    if (dy >= groundY - 2) {
      vy = -530;
      for (let i = 0; i < 6; i++) {
        dust.push({
          x: 78 + Math.random() * 22,
          y: groundY - 2,
          vx: -60 - Math.random() * 70,
          vy: -20 - Math.random() * 45,
          life: 0.28 + Math.random() * 0.16,
          s: 2 + Math.random() * 3
        });
      }
    }
  };

  const onKey = (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') jump();
    if (e.code === 'ArrowDown' || e.code === 'KeyS') duck = true;
  };
  const onKeyUp = (e) => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') duck = false;
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  reset();
  lastTime = performance.now();

  const getSkyPalette = (s) => {
    // Smooth cycle: Day -> Sunset -> Night -> Dawn -> Day (every 480 pts)
    const phase = (s / 120) % 4;
    const dayTop = [243, 232, 214], dayBot = [252, 246, 235];
    const setTop = [228, 128, 96], setBot = [248, 200, 140];
    const ngtTop = [19, 26, 48], ngtBot = [40, 50, 82];
    const dwnTop = [110, 98, 152], dwnBot = [242, 180, 150];

    let top, bot, nightAmt = 0;
    if (phase < 1) {
      top = lerpRGB(dayTop, setTop, phase);
      bot = lerpRGB(dayBot, setBot, phase);
      nightAmt = phase * 0.25;
    } else if (phase < 2) {
      const p = phase - 1;
      top = lerpRGB(setTop, ngtTop, p);
      bot = lerpRGB(setBot, ngtBot, p);
      nightAmt = lerp(0.25, 1, p);
    } else if (phase < 3) {
      const p = phase - 2;
      top = lerpRGB(ngtTop, dwnTop, p);
      bot = lerpRGB(ngtBot, dwnBot, p);
      nightAmt = lerp(1, 0.35, p);
    } else {
      const p = phase - 3;
      top = lerpRGB(dwnTop, dayTop, p);
      bot = lerpRGB(dwnBot, dayBot, p);
      nightAmt = lerp(0.35, 0, p);
    }
    return { top, bot, nightAmt };
  };

  const loop = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;

    if (!dead) {
      const wasAir = dy < groundY - 2;
      const gravity = duck && wasAir ? 2500 : 1420;
      vy += gravity * dt;
      dy = Math.min(groundY, dy + vy * dt);
      if (wasAir && dy >= groundY - 1) {
        // Landing dust puff
        for (let i = 0; i < 6; i++) {
          dust.push({
            x: 78 + Math.random() * 24,
            y: groundY - 1,
            vx: -90 + (Math.random() - 0.5) * 100,
            vy: -25 - Math.random() * 35,
            life: 0.26,
            s: 2.5 + Math.random() * 2.5
          });
        }
      }

      speed = Math.min(540, speed + dt * 11);
      score += dt * 18;
      runPhase += dt * (speed / 24);

      const intScore = Math.floor(score);
      const best = setBestScore('dinohop', intScore);
      if (onScore) onScore(`Score: ${intScore} · Best: ${best}`);

      const ms = Math.floor(intScore / 100) * 100;
      if (ms > lastMilestone && ms >= 100) {
        lastMilestone = ms;
        milestoneTimer = 1.65;
        milestoneLabel = `★ ${ms} PTS ★`;
      }
      if (milestoneTimer > 0) milestoneTimer = Math.max(0, milestoneTimer - dt);

      // Running dust
      if (!wasAir && Math.random() < dt * 14) {
        dust.push({ x: 74, y: groundY - 1, vx: -speed * 0.35, vy: -12 - Math.random() * 18, life: 0.22, s: 2 });
      }

      // Clouds & pebbles
      clouds.forEach((c) => {
        c.x -= speed * 0.14 * c.s * dt;
        if (c.x < -80) {
          c.x = canvas.width + 60;
          c.y = 32 + Math.random() * Math.max(40, groundY * 0.36);
        }
      });
      pebbles.forEach((p) => {
        p.x -= speed * dt;
        if (p.x < -20) {
          p.x = canvas.width + Math.random() * 40;
          p.y = groundY + 6 + Math.random() * 22;
        }
      });

      // Spawn obstacles
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = Math.max(0.68, 1.38 - (speed - 265) * 0.0016) + Math.random() * 0.65;
        const canBird = score > 90 && Math.random() < 0.32;
        if (canBird) {
          const heights = [groundY - 10, groundY - 26, groundY - 34];
          const by = heights[Math.floor(Math.random() * heights.length)];
          obs.push({ x: canvas.width + 26, y: by, w: 38, h: 20, bird: true, phase: Math.random() * Math.PI * 2 });
        } else {
          const kind = Math.floor(Math.random() * 3); // 0 single, 1 twin, 2 tall triple
          const cw = kind === 0 ? 18 : kind === 1 ? 30 : 40;
          const ch = kind === 0 ? 36 + Math.random() * 14 : kind === 1 ? 32 + Math.random() * 12 : 42;
          obs.push({ x: canvas.width + 22, y: groundY, w: cw, h: ch, bird: false, kind });
        }
      }

      const dHitX = 76;
      const dHitW = duck ? 38 : 26;
      const dHitH = duck ? 22 : 40;
      const dTop = dy - dHitH;

      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i];
        o.x -= speed * dt;
        if (o.x < -60) { obs.splice(i, 1); continue; }
        const oTop = o.y - o.h;
        if (dHitX + dHitW - 4 > o.x + 3 && dHitX + 4 < o.x + o.w - 3 && dy - 2 > oTop + 3 && dTop + 3 < o.y - 2) {
          dead = true;
        }
      }
    }

    for (let i = dust.length - 1; i >= 0; i--) {
      dust[i].life -= dt;
      dust[i].x += dust[i].vx * dt;
      dust[i].y += dust[i].vy * dt;
      if (dust[i].life <= 0) dust.splice(i, 1);
    }

    // Sky cycle
    const sky = getSkyPalette(score);
    const gSky = ctx.createLinearGradient(0, 0, 0, groundY);
    gSky.addColorStop(0, sky.top);
    gSky.addColorStop(1, sky.bot);
    ctx.fillStyle = gSky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Stars at dusk/night
    if (sky.nightAmt > 0.15) {
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const sx = (i * 97 + 19) % canvas.width;
        const sy = (i * 43 + 12) % Math.max(40, groundY - 40);
        const tw = 0.5 + 0.5 * Math.sin(now * 0.004 + i * 2.1);
        ctx.globalAlpha = sky.nightAmt * (0.35 + tw * 0.65);
        ctx.fillStyle = '#fff5dc';
        ctx.fillRect(sx, sy, i % 4 === 0 ? 2.5 : 1.5, i % 4 === 0 ? 2.5 : 1.5);
      }
      ctx.restore();
    }

    // Sun / Moon
    const orbX = canvas.width * 0.78;
    const orbY = 58 + Math.sin((score / 120) * (Math.PI / 2)) * 22;
    if (sky.nightAmt > 0.55) {
      ctx.fillStyle = '#f5ebd1';
      ctx.beginPath(); ctx.arc(orbX, 58, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sky.top;
      ctx.beginPath(); ctx.arc(orbX + 6, 54, 13, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 226, 130, 0.25)';
      ctx.beginPath(); ctx.arc(orbX, orbY, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe082';
      ctx.beginPath(); ctx.arc(orbX, orbY, 17, 0, Math.PI * 2); ctx.fill();
    }

    // Clouds
    const cloudCol = sky.nightAmt > 0.5 ? 'rgba(130, 150, 195, 0.28)' : 'rgba(255, 255, 255, 0.72)';
    ctx.fillStyle = cloudCol;
    clouds.forEach((c) => {
      const r = 10 * c.s;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.arc(c.x + r * 1.1, c.y - r * 0.45, r * 1.15, 0, Math.PI * 2);
      ctx.arc(c.x + r * 2.2, c.y, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    // Distant hills silhouette
    ctx.fillStyle = sky.nightAmt > 0.5 ? 'rgba(46, 58, 92, 0.55)' : 'rgba(190, 168, 140, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= canvas.width + 40; x += 40) {
      const hOff = Math.sin((x + score * 2.4) * 0.014) * 14 + Math.cos((x + score * 1.4) * 0.025) * 7;
      ctx.lineTo(x, groundY - 18 + hOff);
    }
    ctx.lineTo(canvas.width, groundY);
    ctx.closePath();
    ctx.fill();

    // Ground surface & pebbles
    ctx.fillStyle = sky.nightAmt > 0.5 ? '#26304d' : '#dfd0b8';
    ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
    ctx.fillStyle = sky.nightAmt > 0.5 ? '#66769d' : '#9c8266';
    ctx.fillRect(0, groundY, canvas.width, 3);
    ctx.fillStyle = sky.nightAmt > 0.5 ? 'rgba(130, 150, 195, 0.45)' : 'rgba(130, 105, 78, 0.45)';
    pebbles.forEach((p) => ctx.fillRect(p.x, p.y, p.w, p.h));

    // Dust particles
    ctx.fillStyle = sky.nightAmt > 0.5 ? '#9cb2dc' : '#b09679';
    dust.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / 0.3);
      ctx.fillRect(p.x, p.y, p.s, p.s);
    });
    ctx.globalAlpha = 1;

    // Obstacles
    obs.forEach((o) => {
      if (o.bird) {
        const wingUp = Math.sin(now * 0.019 + o.phase) > 0;
        const bx = o.x, by = o.y - o.h;
        ctx.fillStyle = sky.nightAmt > 0.5 ? '#f08a7b' : '#b85346';
        // Body
        ctx.fillRect(bx + 8, by + 8, 22, 9);
        // Crest + Head + Beak
        ctx.fillRect(bx + 2, by + 5, 10, 7);
        ctx.beginPath();
        ctx.moveTo(bx + 2, by + 8);
        ctx.lineTo(bx - 8, by + 11);
        ctx.lineTo(bx + 2, by + 12);
        ctx.closePath();
        ctx.fill();
        // Flapping wings
        ctx.beginPath();
        if (wingUp) {
          ctx.moveTo(bx + 14, by + 9);
          ctx.lineTo(bx + 22, by - 7);
          ctx.lineTo(bx + 28, by + 9);
        } else {
          ctx.moveTo(bx + 14, by + 13);
          ctx.lineTo(bx + 22, by + 26);
          ctx.lineTo(bx + 28, by + 13);
        }
        ctx.closePath();
        ctx.fill();
        // Eye
        ctx.fillStyle = '#fff5dc';
        ctx.fillRect(bx + 5, by + 7, 2.5, 2.5);
      } else {
        // Cacti
        const base = sky.nightAmt > 0.5 ? '#5da37b' : '#4a7c59';
        const hi = sky.nightAmt > 0.5 ? '#88cfa6' : '#6ca179';
        const drawCactus = (cx, cwC, chC) => {
          ctx.fillStyle = base;
          roundRect(ctx, cx, o.y - chC, cwC, chC, 4);
          ctx.fill();
          // Arms
          ctx.fillRect(cx - 5, o.y - chC * 0.65, 6, 4);
          ctx.fillRect(cx - 5, o.y - chC * 0.85, 4, chC * 0.22);
          ctx.fillRect(cx + cwC - 1, o.y - chC * 0.52, 6, 4);
          ctx.fillRect(cx + cwC + 1, o.y - chC * 0.72, 4, chC * 0.22);
          // Highlight stripe
          ctx.fillStyle = hi;
          ctx.fillRect(cx + 2, o.y - chC + 4, 2.5, chC - 8);
        };
        if (o.kind === 0) {
          drawCactus(o.x + 3, 12, o.h);
        } else if (o.kind === 1) {
          drawCactus(o.x + 2, 11, o.h * 0.88);
          drawCactus(o.x + 17, 11, o.h);
        } else {
          drawCactus(o.x + 1, 10, o.h * 0.76);
          drawCactus(o.x + 15, 11, o.h);
          drawCactus(o.x + 29, 10, o.h * 0.84);
        }
      }
    });

    // Dino
    const dinoCol = sky.nightAmt > 0.5 ? '#9cd4ad' : '#3d4a5c';
    const eyeBg = sky.nightAmt > 0.5 ? '#131a30' : '#f3e8d6';
    const onGround = dy >= groundY - 2;
    const legFlip = Math.floor(runPhase) % 2 === 0;
    const legAOff = onGround && !dead ? (legFlip ? 0 : -4) : 0;
    const legBOff = onGround && !dead ? (legFlip ? -4 : 0) : 0;

    ctx.fillStyle = dinoCol;
    if (duck) {
      // Sleek crouching posture
      roundRect(ctx, 64, dy - 22, 40, 15, 4); ctx.fill(); // body + tail
      roundRect(ctx, 94, dy - 25, 22, 14, 3); ctx.fill(); // lowered head
      // Legs
      ctx.fillRect(76, dy - 8, 6, 8 + legAOff);
      ctx.fillRect(88, dy - 8, 6, 8 + legBOff);
      // Eye
      ctx.fillStyle = eyeBg;
      ctx.fillRect(106, dy - 21, 4, 4);
    } else {
      // Tail
      ctx.beginPath();
      ctx.moveTo(74, dy - 22);
      ctx.lineTo(60, dy - 30);
      ctx.lineTo(74, dy - 12);
      ctx.closePath();
      ctx.fill();
      // Torso
      roundRect(ctx, 72, dy - 36, 26, 26, 5); ctx.fill();
      // Neck + Head
      roundRect(ctx, 84, dy - 52, 24, 19, 4); ctx.fill();
      // Jaw cutout
      ctx.fillStyle = eyeBg;
      ctx.fillRect(96, dy - 39, 12, 3);
      // Little arm
      ctx.fillStyle = dinoCol;
      ctx.fillRect(96, dy - 27, 8, 4);
      ctx.fillRect(101, dy - 25, 3, 5);
      // Running legs
      ctx.fillRect(76, dy - 12, 6, 12 + legAOff);
      ctx.fillRect(88, dy - 12, 6, 12 + legBOff);
      // Eye
      ctx.fillStyle = eyeBg;
      if (dead) {
        ctx.fillRect(98, dy - 47, 5, 5);
        ctx.fillStyle = dinoCol;
        ctx.fillRect(100, dy - 45, 2, 2);
      } else {
        ctx.fillRect(99, dy - 47, 4, 4);
      }
    }

    // Score HUD
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillStyle = sky.nightAmt > 0.5 ? '#ffe8c2' : '#3d4a5c';
    const padScore = String(Math.floor(score)).padStart(5, '0');
    const padBest = String(Math.max(getBestScore('dinohop'), Math.floor(score))).padStart(5, '0');
    ctx.fillText(`HI ${padBest}  ${padScore}`, canvas.width - 16, 24);

    // Flashing milestone banner every 100 pts
    if (milestoneTimer > 0 && Math.floor(now / 120) % 2 === 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = sky.nightAmt > 0.5 ? '#ffd166' : '#c95c3f';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(milestoneLabel, canvas.width / 2, 42);
      ctx.restore();
    }

    if (dead) {
      drawOverlay(ctx, canvas.width, canvas.height, `TRIPPED! ${Math.floor(score)}`, 'Press Space / ↑ to Jump Again');
    }
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    hint: 'Space / ↑ Jump · ↓ Duck (fast-drop in air)',
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// === 4. STAR-WAVE (Space Invaders parody) ===
export function startStarWaveGame(canvas, onScore) {
  const ctx = canvas.getContext('2d');
  const keys = new Set();
  const hudH = 26;
  const bunkerPattern = [
    '00111111100',
    '01111111110',
    '11111111111',
    '11110001111',
    '11100000111',
    '11000000011'
  ];

  let shipX, bullets, alienBullets, aliens, bunkers, ufo, particles, popups;
  let dir, score, lives, wave, dead, invulnT, waveBannerT;
  let shootCd, enemyShootT, ufoSpawnT, stepT, animFrame, lastTime, rafId;

  const buildBunkers = () => {
    bunkers = [];
    const cell = Math.max(4, Math.min(6, Math.floor(canvas.width / 110)));
    const bw = bunkerPattern[0].length * cell;
    const by = canvas.height - 96;
    const positions = [canvas.width * 0.2, canvas.width * 0.5, canvas.width * 0.8];
    positions.forEach((cx) => {
      const blocks = [];
      for (let r = 0; r < bunkerPattern.length; r++) {
        for (let c = 0; c < bunkerPattern[r].length; c++) {
          if (bunkerPattern[r][c] === '1') {
            blocks.push({
              x: Math.floor(cx - bw / 2) + c * cell,
              y: by + r * cell,
              s: cell,
              hp: 2
            });
          }
        }
      }
      bunkers.push({ blocks });
    });
  };

  const spawnWave = () => {
    aliens = [];
    const cols = 8, rows = 4;
    const spacingX = Math.min(54, Math.floor((canvas.width - 120) / cols));
    const startX = Math.floor((canvas.width - (cols - 1) * spacingX - 30) / 2);
    const startY = Math.min(82, 46 + (wave - 1) * 8);
    const colors = ['#ff9eb5', '#ffd166', '#6ecb95', '#56cfe1'];
    const pts = [40, 30, 20, 15];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        aliens.push({
          x: startX + c * spacingX,
          y: startY + r * 32,
          w: 28,
          h: 20,
          alive: true,
          c: colors[r],
          pts: pts[r]
        });
      }
    }
    dir = 1;
    stepT = 0;
    alienBullets = [];
    buildBunkers();
  };

  const spawnBurst = (x, y, color, count = 12, speedScale = 1) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (45 + Math.random() * 140) * speedScale;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        s: 2 + Math.random() * 3.5,
        life: 0.3 + Math.random() * 0.35,
        maxLife: 0.65,
        c: i % 4 === 0 ? '#fff5dc' : color
      });
    }
  };

  const reportScore = () => {
    const best = setBestScore('starwave', score);
    if (onScore) onScore(`Score: ${score} · Wave ${wave} · Lives: ${lives} · Best: ${best}`);
    return best;
  };

  const reset = () => {
    shipX = canvas.width / 2;
    bullets = [];
    alienBullets = [];
    particles = [];
    popups = [];
    ufo = null;
    score = 0;
    lives = 3;
    wave = 1;
    dead = false;
    invulnT = 0;
    waveBannerT = 0;
    shootCd = 0;
    enemyShootT = 1.1;
    ufoSpawnT = 7 + Math.random() * 6;
    animFrame = 0;
    spawnWave();
    if (onScore) onScore(`Score: 0 · Wave 1 · Lives: 3 · Best: ${getBestScore('starwave')}`);
  };

  const onKey = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (dead && (e.code === 'Space' || e.code === 'Enter')) reset();
  };
  const onKeyUp = (e) => keys.delete(e.code);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  reset();
  lastTime = performance.now();

  const drawAlien = (a, frame) => {
    const x = a.x, y = a.y, w = a.w, h = a.h;
    ctx.fillStyle = a.c;
    // Head/shell
    roundRect(ctx, x + 4, y + 2, w - 8, h - 7, 4);
    ctx.fill();
    // Side arms
    if (frame === 0) {
      ctx.fillRect(x, y + 7, 5, 6);
      ctx.fillRect(x + w - 5, y + 7, 5, 6);
      ctx.fillRect(x + 5, y + h - 5, 5, 5);
      ctx.fillRect(x + w - 10, y + h - 5, 5, 5);
    } else {
      ctx.fillRect(x, y + 2, 5, 6);
      ctx.fillRect(x + w - 5, y + 2, 5, 6);
      ctx.fillRect(x + 2, y + h - 5, 5, 5);
      ctx.fillRect(x + w - 7, y + h - 5, 5, 5);
    }
    // Eyes
    ctx.fillStyle = '#0d1224';
    ctx.fillRect(x + 8, y + 6, 4, 4);
    ctx.fillRect(x + w - 12, y + 6, 4, 4);
  };

  const hitBunker = (bx, by, bw, bh) => {
    for (const bk of bunkers) {
      for (let i = bk.blocks.length - 1; i >= 0; i--) {
        const b = bk.blocks[i];
        if (bx + bw > b.x && bx < b.x + b.s && by + bh > b.y && by < b.y + b.s) {
          b.hp--;
          spawnBurst(b.x + b.s / 2, b.y + b.s / 2, '#6ecb95', 3, 0.45);
          if (b.hp <= 0) bk.blocks.splice(i, 1);
          return true;
        }
      }
    }
    return false;
  };

  const loop = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;

    if (!dead) {
      if (invulnT > 0) invulnT = Math.max(0, invulnT - dt);
      if (waveBannerT > 0) {
        waveBannerT -= dt;
        if (waveBannerT <= 0) spawnWave();
      } else {
        // Player move & fire
        if (keys.has('ArrowLeft') || keys.has('KeyA')) shipX -= 295 * dt;
        if (keys.has('ArrowRight') || keys.has('KeyD')) shipX += 295 * dt;
        shipX = Math.max(24, Math.min(canvas.width - 24, shipX));

        shootCd -= dt;
        if (keys.has('Space') && shootCd <= 0) {
          bullets.push({ x: shipX, y: canvas.height - 44 });
          shootCd = 0.23;
        }

        // Player bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.y -= 470 * dt;
          if (b.y < hudH) { bullets.splice(i, 1); continue; }

          if (hitBunker(b.x - 2, b.y - 8, 4, 12)) {
            bullets.splice(i, 1);
            continue;
          }

          // Hit UFO
          if (ufo && b.x > ufo.x && b.x < ufo.x + ufo.w && b.y > ufo.y && b.y < ufo.y + ufo.h) {
            score += 150;
            spawnBurst(ufo.x + ufo.w / 2, ufo.y + ufo.h / 2, '#ef5350', 22, 1.35);
            popups.push({ x: ufo.x + ufo.w / 2, y: ufo.y + 8, text: '+150', life: 1.0, c: '#ffd166' });
            ufo = null;
            bullets.splice(i, 1);
            reportScore();
            continue;
          }

          // Hit alien
          let hit = false;
          for (const a of aliens) {
            if (a.alive && b.x > a.x && b.x < a.x + a.w && b.y > a.y && b.y < a.y + a.h) {
              a.alive = false;
              score += a.pts;
              spawnBurst(a.x + a.w / 2, a.y + a.h / 2, a.c, 12, 0.9);
              reportScore();
              hit = true;
              break;
            }
          }
          if (hit) bullets.splice(i, 1);
        }

        // UFO spawn & move
        if (!ufo) {
          ufoSpawnT -= dt;
          if (ufoSpawnT <= 0) {
            const fromLeft = Math.random() > 0.5;
            ufo = { x: fromLeft ? -48 : canvas.width + 6, y: hudH + 10, w: 42, h: 18, dir: fromLeft ? 1 : -1 };
            ufoSpawnT = 11 + Math.random() * 8;
          }
        } else {
          ufo.x += ufo.dir * 115 * dt;
          if (ufo.x < -60 || ufo.x > canvas.width + 60) ufo = null;
        }

        // Alien march
        const aliveAliens = aliens.filter((a) => a.alive);
        const stepSpeed = Math.max(0.11, 0.44 - (wave - 1) * 0.045 - (32 - aliveAliens.length) * 0.0085);
        stepT += dt;
        if (stepT >= stepSpeed) {
          stepT = 0;
          animFrame = 1 - animFrame;
          let hitEdge = false;
          aliveAliens.forEach((a) => {
            a.x += dir * 16;
            if (a.x < 14 || a.x + a.w > canvas.width - 14) hitEdge = true;
          });
          if (hitEdge) {
            dir = -dir;
            aliveAliens.forEach((a) => {
              a.y += 14;
              // Erode bunkers if aliens touch them
              hitBunker(a.x, a.y, a.w, a.h);
              if (a.y + a.h >= canvas.height - 48) dead = true;
            });
          }
        }

        // Alien return laser fire
        enemyShootT -= dt;
        if (enemyShootT <= 0 && aliveAliens.length > 0) {
          enemyShootT = Math.max(0.45, 1.35 - (wave - 1) * 0.14) + Math.random() * 0.45;
          const shooter = aliveAliens[Math.floor(Math.random() * aliveAliens.length)];
          alienBullets.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h });
        }

        // Move alien lasers
        for (let i = alienBullets.length - 1; i >= 0; i--) {
          const ab = alienBullets[i];
          ab.y += (210 + wave * 18) * dt;
          if (ab.y > canvas.height) { alienBullets.splice(i, 1); continue; }
          if (hitBunker(ab.x - 2, ab.y - 4, 4, 10)) { alienBullets.splice(i, 1); continue; }
          if (invulnT <= 0 && Math.abs(ab.x - shipX) < 16 && ab.y > canvas.height - 44 && ab.y < canvas.height - 20) {
            alienBullets.splice(i, 1);
            lives--;
            spawnBurst(shipX, canvas.height - 32, '#ffd166', 20, 1.15);
            reportScore();
            if (lives <= 0) {
              dead = true;
            } else {
              invulnT = 1.8;
            }
          }
        }

        // Wave clear
        if (aliveAliens.length === 0) {
          wave++;
          score += 100;
          waveBannerT = 1.4;
          bullets = [];
          alienBullets = [];
          popups.push({ x: canvas.width / 2, y: canvas.height / 2 + 38, text: 'WAVE BONUS +100', life: 1.2, c: '#6ecb95' });
          reportScore();
        }
      }
    }

    // Particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      popups[i].y -= 28 * dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    // Render background & stars
    ctx.fillStyle = '#0c1021';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 36; i++) {
      const sx = (i * 83 + 11) % canvas.width;
      const sy = (i * 59 + now * (i % 2 === 0 ? 0.012 : 0.022)) % canvas.height;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.35 * Math.sin(now * 0.004 + i)})`;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.4, i % 3 === 0 ? 2 : 1.4);
    }

    // HUD Bar
    ctx.fillStyle = '#131932';
    ctx.fillRect(0, 0, canvas.width, hudH);
    ctx.strokeStyle = 'rgba(86, 207, 225, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, hudH); ctx.lineTo(canvas.width, hudH); ctx.stroke();

    // Mini ship life icons
    for (let i = 0; i < lives; i++) {
      const lx = 18 + i * 22;
      ctx.fillStyle = '#e8f1f5';
      ctx.beginPath();
      ctx.moveTo(lx, 7);
      ctx.lineTo(lx - 7, 19);
      ctx.lineTo(lx + 7, 19);
      ctx.closePath();
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe8c2';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`WAVE ${wave}   SCORE ${score}`, canvas.width / 2, hudH / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#56cfe1';
    ctx.fillText(`BEST ${Math.max(getBestScore('starwave'), score)}`, canvas.width - 12, hudH / 2 + 4);

    // Bonus Red Saucer UFO
    if (ufo) {
      const ux = ufo.x, uy = ufo.y;
      ctx.fillStyle = 'rgba(239, 83, 80, 0.28)';
      ctx.beginPath(); ctx.ellipse(ux + ufo.w / 2, uy + ufo.h / 2, ufo.w * 0.65, ufo.h * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      // Dome
      ctx.fillStyle = '#ff8a80';
      ctx.beginPath(); ctx.arc(ux + ufo.w / 2, uy + 8, 10, Math.PI, 0); ctx.fill();
      // Saucer hull
      ctx.fillStyle = '#e53935';
      roundRect(ctx, ux, uy + 7, ufo.w, 9, 5); ctx.fill();
      // Blinking lights
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = (Math.floor(now / 120) + i) % 2 === 0 ? '#ffd166' : '#fff5dc';
        ctx.fillRect(ux + 7 + i * 8, uy + 10, 3, 3);
      }
    }

    // Shield bunkers
    bunkers.forEach((bk) => {
      bk.blocks.forEach((b) => {
        ctx.fillStyle = b.hp === 2 ? '#6ecb95' : '#3a7a56';
        ctx.fillRect(b.x, b.y, b.s - 0.5, b.s - 0.5);
      });
    });

    // Aliens
    aliens.forEach((a) => { if (a.alive) drawAlien(a, animFrame); });

    // Player bullets
    ctx.fillStyle = '#ffd166';
    bullets.forEach((b) => {
      ctx.fillRect(b.x - 1.5, b.y - 9, 3, 12);
      ctx.fillStyle = '#fff9e6';
      ctx.fillRect(b.x - 0.5, b.y - 9, 1, 8);
      ctx.fillStyle = '#ffd166';
    });

    // Alien lasers
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2.2;
    alienBullets.forEach((ab) => {
      const z = Math.sin(now * 0.04 + ab.y * 0.3) * 3;
      ctx.beginPath();
      ctx.moveTo(ab.x - z, ab.y - 8);
      ctx.lineTo(ab.x + z, ab.y - 2);
      ctx.lineTo(ab.x - z, ab.y + 4);
      ctx.stroke();
    });

    // Player ship
    if (!dead && (invulnT <= 0 || Math.floor(now / 90) % 2 === 0)) {
      const sy = canvas.height - 20;
      // Engine thruster flicker
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(shipX - 5, sy);
      ctx.lineTo(shipX, sy + 6 + Math.random() * 5);
      ctx.lineTo(shipX + 5, sy);
      ctx.closePath();
      ctx.fill();
      // Hull
      ctx.fillStyle = '#e8f1f5';
      ctx.beginPath();
      ctx.moveTo(shipX, sy - 26);
      ctx.lineTo(shipX - 18, sy);
      ctx.lineTo(shipX - 6, sy - 4);
      ctx.lineTo(shipX + 6, sy - 4);
      ctx.lineTo(shipX + 18, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#56cfe1';
      ctx.fillRect(shipX - 2, sy - 16, 4, 8);
    }

    // Particles
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      ctx.restore();
    });

    // Popups
    popups.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.6));
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.c;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    });

    if (waveBannerT > 0) {
      drawOverlay(ctx, canvas.width, canvas.height, `WAVE ${wave}`, 'Brace for faster invaders!', '#56cfe1');
    } else if (dead) {
      drawOverlay(ctx, canvas.width, canvas.height, `OVERRUN! ${score}`, 'Press Space / Enter to Play Again');
    }

    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    hint: '← → Move · Space Fire Laser · Hit red UFO for +150!',
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

// === LIVE TV CHANNELS (animated canvas painter) ===
export function drawTVChannel(ctx, w, h, ch, t, status) {
  const safe = status || {};
  const badge = (text, x = 14, y = 12) => {
    ctx.save();
    ctx.font = 'bold 12px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.56)';
    roundRect(ctx, x, y, tw + 18, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 218, 0.18)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, tw + 18, 24, 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 245, 228, 0.92)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 9, y + 12.5);
    ctx.restore();
  };

  if (ch === 1) {
    // CH 01 — Rainy City Lo-Fi
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0f162c');
    g.addColorStop(0.62, '#283258');
    g.addColorStop(1, '#1b223b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Moon halo & moon
    const mx = w * 0.8, my = h * 0.22;
    const moonGlow = ctx.createRadialGradient(mx, my, 12, mx, my, 82);
    moonGlow.addColorStop(0, 'rgba(255, 232, 182, 0.42)');
    moonGlow.addColorStop(1, 'rgba(255, 232, 182, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(mx, my, 82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();

    // Far skyline silhouette
    ctx.fillStyle = '#151c33';
    for (let i = 0; i < 12; i++) {
      const bw = w / 11;
      const bh = h * 0.32 + ((i * 53) % Math.floor(h * 0.34));
      ctx.fillRect(i * (w / 12) - 4, h * 0.8 - bh, bw, bh);
    }

    // Water/wet street horizon line
    const waterY = Math.floor(h * 0.82);

    // Foreground skyline buildings with warm glowing windows
    const count = 10;
    const slotW = w / count;
    const litWindows = [];
    for (let i = 0; i < count; i++) {
      const bx = i * slotW;
      const bh = h * 0.28 + ((i * 37) % Math.floor(h * 0.38));
      const by = waterY - bh;
      ctx.fillStyle = i % 2 === 0 ? '#182038' : '#212a46';
      ctx.fillRect(bx, by, slotW - 2, bh);

      // Rooftop antenna beacon
      if (i % 3 === 1) {
        ctx.fillStyle = '#2d3756';
        ctx.fillRect(bx + slotW * 0.5, by - 18, 2, 18);
        const blink = Math.sin(t * 3 + i * 2) > 0.2;
        if (blink) {
          ctx.fillStyle = '#ff6b6b';
          ctx.beginPath(); ctx.arc(bx + slotW * 0.5 + 1, by - 18, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      for (let wy = by + 10; wy < waterY - 26; wy += 16) {
        for (let wxOff = 7; wxOff < slotW - 14; wxOff += 16) {
          const hash = (i * 17 + wy * 3 + wxOff) % 9;
          if (hash === 0 || hash === 2 || hash === 5) {
            const flicker = Math.floor(t * 0.45 + hash + i) % 11 === 0;
            const col = hash === 5 ? '#7dd3fc' : flicker ? '#ffae66' : '#ffe09b';
            ctx.fillStyle = col;
            ctx.globalAlpha = flicker ? 0.92 : 0.62;
            ctx.fillRect(bx + wxOff, wy, 9, 9);
            if (wy > waterY - 88) litWindows.push({ x: bx + wxOff, c: col });
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // Elevated train viaduct
    const trackY = waterY - 14;
    ctx.fillStyle = '#11172a';
    ctx.fillRect(0, trackY + 9, w, 6);
    for (let px = 20; px < w; px += 76) {
      ctx.fillRect(px, trackY + 13, 10, waterY - (trackY + 12));
    }

    // Lit passing train (4 articulated cars)
    const trainLen = 200;
    const tx = ((t * 78) % (w + trainLen + 140)) - trainLen - 40;
    // Headlight glow cone
    const headX = tx + trainLen;
    const beam = ctx.createLinearGradient(headX, trackY + 4, headX + 86, trackY + 14);
    beam.addColorStop(0, 'rgba(255, 240, 178, 0.55)');
    beam.addColorStop(1, 'rgba(255, 240, 178, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(headX, trackY + 1);
    ctx.lineTo(headX + 86, trackY - 8);
    ctx.lineTo(headX + 86, trackY + 16);
    ctx.lineTo(headX, trackY + 8);
    ctx.closePath();
    ctx.fill();

    for (let c = 0; c < 4; c++) {
      const cx = tx + c * 50;
      ctx.fillStyle = '#2b3248';
      roundRect(ctx, cx, trackY - 2, 46, 12, 2);
      ctx.fill();
      // Warm car windows
      ctx.fillStyle = '#ffd177';
      for (let ww = 0; ww < 4; ww++) {
        ctx.fillRect(cx + 5 + ww * 10, trackY + 1, 7, 5);
      }
    }
    // Tail & headlights
    ctx.fillStyle = '#ff5e5b';
    ctx.fillRect(tx - 1, trackY + 3, 2.5, 4);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(headX - 4, trackY + 2, 3, 5);

    // Glowing water/wet reflections strip at bottom
    const wg = ctx.createLinearGradient(0, waterY, 0, h);
    wg.addColorStop(0, '#141a30');
    wg.addColorStop(1, '#0d1222');
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterY, w, h - waterY);

    // Reflected windows shimmer
    litWindows.forEach((lw, idx) => {
      const sway = Math.sin(t * 3.2 + idx * 1.4) * 3;
      const ry = waterY + 6 + (idx % 3) * 8;
      ctx.fillStyle = lw.c;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(lw.x + sway, ry, 10, Math.max(4, h - ry - 6));
    });
    // Reflected passing train glow
    const refl = ctx.createLinearGradient(tx, waterY, tx + trainLen, waterY);
    refl.addColorStop(0, 'rgba(255, 200, 105, 0)');
    refl.addColorStop(0.5, 'rgba(255, 210, 120, 0.34)');
    refl.addColorStop(1, 'rgba(255, 240, 175, 0.26)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = refl;
    for (let s = 0; s < 5; s++) {
      const sy = waterY + 4 + s * ((h - waterY - 8) / 5);
      const wave = Math.sin(t * 5 + s * 1.7) * 5;
      ctx.fillRect(tx + wave, sy, trainLen, 4);
    }
    // Rain streaks
    ctx.strokeStyle = 'rgba(200, 224, 255, 0.34)';
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 60; r++) {
      const rx = (r * 73 + t * 92) % (w + 40) - 20;
      const ry = (r * 47 + t * 360) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }
    // Rain ripples on wet surface
    ctx.strokeStyle = 'rgba(210, 232, 255, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.9 + i * 0.37) % 1;
      const rx = ((i * 119 + 40) % (w - 40)) + 20;
      const ry = waterY + 12 + (i % 3) * 14;
      ctx.globalAlpha = (1 - p) * 0.5;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 4 + p * 18, 1.5 + p * 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Tiny lo-fi equalizer bars top right
    for (let b = 0; b < 5; b++) {
      const bh = 4 + Math.abs(Math.sin(t * 5.2 + b * 1.1)) * 12;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(w - 48 + b * 7, 32 - bh, 4, bh);
    }
    badge('CH 01 · RAINY CITY LO-FI');
  } else if (ch === 2) {
    // CH 02 — Cozy Fireplace with brick hearth surround
    ctx.fillStyle = '#1d1210';
    ctx.fillRect(0, 0, w, h);

    const flicker = Math.sin(t * 8.2) * 0.06 + Math.sin(t * 14.5) * 0.03;
    // Ambient room glow
    const roomGlow = ctx.createRadialGradient(w / 2, h * 0.68, 20, w / 2, h * 0.68, Math.max(w, h) * 0.65);
    roomGlow.addColorStop(0, `rgba(255, 145, 50, ${0.26 + flicker})`);
    roomGlow.addColorStop(1, 'rgba(20, 11, 10, 0)');
    ctx.fillStyle = roomGlow;
    ctx.fillRect(0, 0, w, h);

    // Brick hearth surround
    const boxW = Math.min(w * 0.62, 340);
    const boxH = h * 0.62;
    const boxX = (w - boxW) / 2;
    const boxY = h - boxH - 12;

    const brickH = 18, brickW = 38;
    for (let by = Math.max(0, boxY - 54); by < h; by += brickH) {
      const rowIdx = Math.floor(by / brickH);
      const offset = (rowIdx % 2) * (brickW / 2);
      for (let bx = boxX - 88 - offset; bx < boxX + boxW + 88; bx += brickW) {
        if (bx + brickW < boxX - 68 || bx > boxX + boxW + 68) continue;
        const shade = ((rowIdx * 13 + Math.floor(bx / brickW) * 7) % 18) - 9;
        ctx.fillStyle = `rgb(${84 + shade}, ${42 + Math.floor(shade * 0.6)}, ${34 + Math.floor(shade * 0.5)})`;
        ctx.fillRect(bx + 1, by + 1, brickW - 2, brickH - 2);
      }
    }

    // Mantelpiece shelf
    const mantelX = boxX - 78, mantelW = boxW + 156, mantelY = boxY - 18;
    ctx.fillStyle = '#3b241c';
    roundRect(ctx, mantelX, mantelY, mantelW, 18, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 175, 110, 0.16)';
    ctx.fillRect(mantelX + 4, mantelY + 1, mantelW - 8, 4);

    // Cute candle on mantel
    const candleX = mantelX + 34;
    ctx.fillStyle = '#e8dcc8';
    ctx.fillRect(candleX, mantelY - 18, 8, 18);
    ctx.fillStyle = '#ffbe4a';
    ctx.beginPath();
    ctx.ellipse(candleX + 4, mantelY - 24 + Math.sin(t * 10) * 1.2, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hearth bottom stone lip
    ctx.fillStyle = '#2d1e1a';
    roundRect(ctx, boxX - 72, h - 18, boxW + 144, 18, 3);
    ctx.fill();

    // Inner dark firebox
    ctx.fillStyle = '#120a09';
    roundRect(ctx, boxX, boxY, boxW, boxH - 6, 12);
    ctx.fill();
    // Firebox glow inside
    const innerGlow = ctx.createRadialGradient(w / 2, h - 48, 8, w / 2, h - 58, boxW * 0.6);
    innerGlow.addColorStop(0, `rgba(255, 155, 50, ${0.65 + flicker})`);
    innerGlow.addColorStop(0.55, `rgba(200, 68, 22, ${0.32 + flicker * 0.5})`);
    innerGlow.addColorStop(1, 'rgba(18, 10, 9, 0)');
    ctx.fillStyle = innerGlow;
    roundRect(ctx, boxX, boxY, boxW, boxH - 6, 12);
    ctx.fill();

    // Glowing coal bed
    for (let i = 0; i < 11; i++) {
      const cx = w / 2 - 72 + i * 14 + Math.sin(i * 3) * 3;
      const pulse = 0.55 + 0.45 * Math.sin(t * 5 + i * 1.9);
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 120, 40, ${pulse})` : `rgba(255, 196, 74, ${pulse * 0.85})`;
      ctx.beginPath(); ctx.ellipse(cx, h - 28, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Crossed charred glowing logs
    ctx.save();
    ctx.translate(w / 2, h - 40);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#3b2016';
    roundRect(ctx, -84, -10, 168, 20, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255, 108, 36, 0.55)';
    ctx.fillRect(-54, 4, 108, 4);
    ctx.restore();

    ctx.save();
    ctx.translate(w / 2, h - 40);
    ctx.rotate(0.16);
    ctx.fillStyle = '#4a291c';
    roundRect(ctx, -78, -9, 156, 18, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255, 152, 54, 0.5)';
    ctx.fillRect(-44, 3, 88, 3.5);
    ctx.restore();

    // Multi-layered dancing flames
    const drawFlame = (fx, baseY, fw, fh, color) => {
      const sway = Math.sin(t * 7.5 + fx * 0.08) * 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fx - fw, baseY);
      ctx.quadraticCurveTo(fx - fw * 0.85, baseY - fh * 0.52, fx + sway, baseY - fh);
      ctx.quadraticCurveTo(fx + fw * 0.85, baseY - fh * 0.52, fx + fw, baseY);
      ctx.closePath();
      ctx.fill();
    };
    const flameBase = h - 42;
    drawFlame(w / 2 - 42, flameBase, 28, 72 + Math.sin(t * 8.1) * 18, '#d94826');
    drawFlame(w / 2 + 42, flameBase, 28, 70 + Math.sin(t * 8.9 + 1.2) * 16, '#d94826');
    drawFlame(w / 2, flameBase, 42, 118 + Math.sin(t * 7.2 + 0.5) * 24, '#ee6c2b');
    drawFlame(w / 2 - 22, flameBase, 22, 66 + Math.sin(t * 9.8 + 2.1) * 14, '#ff9f2e');
    drawFlame(w / 2 + 20, flameBase, 20, 62 + Math.sin(t * 10.4 + 0.9) * 15, '#ff9f2e');
    drawFlame(w / 2, flameBase, 24, 78 + Math.sin(t * 9.1 + 1.6) * 16, '#ffd15c');
    drawFlame(w / 2, flameBase, 11, 44 + Math.sin(t * 11.2 + 0.3) * 10, '#fff3b8');

    // Rising ember sparks
    for (let e = 0; e < 22; e++) {
      const life = ((t * (0.28 + (e % 4) * 0.08) + e * 0.19) % 1);
      const ey = h - 48 - life * (boxH - 24);
      const ex = w / 2 + Math.sin(t * 2.4 + e * 1.7) * (18 + life * 48) + ((e % 5) - 2) * 14;
      const es = Math.max(1.5, (1 - life) * 3.8);
      ctx.globalAlpha = (1 - life) * 0.95;
      ctx.fillStyle = e % 2 === 0 ? '#ffe07a' : '#ff9944';
      ctx.fillRect(ex, ey, es, es);
    }
    ctx.globalAlpha = 1;

    badge('CH 02 · CRACKLING HEARTH');
  } else if (ch === 3) {
    // CH 03 — Elmwood Live with crisp weather badge & progress bar
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1e364f');
    g.addColorStop(0.55, '#192a3e');
    g.addColorStop(1, '#121e2d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle broadcast grid
    ctx.strokeStyle = 'rgba(130, 185, 220, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 32) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 32) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = 'rgba(10, 18, 28, 0.6)';
    ctx.fillRect(0, 0, w, 46);
    // Live dot pill
    ctx.fillStyle = '#e04f4f';
    roundRect(ctx, 18, 12, 58, 22, 11); ctx.fill();
    ctx.fillStyle = Math.sin(t * 5) > -0.2 ? '#ffffff' : '#ffb8b8';
    ctx.beginPath(); ctx.arc(30, 23, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', 38, 27);

    ctx.fillStyle = '#ffe8c8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('ELMWOOD HOUSE', 88, 28);

    // Clock top right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9dd8c8';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(safe.clock || '--:--', w - 20, 27);

    // Crisp Weather Badge
    const moodText = String(safe.mood || 'Cozy');
    const lowerMood = moodText.toLowerCase();
    const isRain = lowerMood.includes('rain') || lowerMood.includes('storm');
    const isNight = lowerMood.includes('night') || lowerMood.includes('evening') || lowerMood.includes('dusk');
    const isSun = lowerMood.includes('sun') || lowerMood.includes('bright') || lowerMood.includes('clear');
    const wxX = w - 168, wxY = 62, wxW = 148, wxH = 74;

    ctx.fillStyle = 'rgba(28, 49, 72, 0.85)';
    roundRect(ctx, wxX, wxY, wxW, wxH, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(130, 200, 220, 0.25)';
    roundRect(ctx, wxX, wxY, wxW, wxH, 10); ctx.stroke();

    // Weather icon
    const ix = wxX + 34, iy = wxY + 38;
    if (isRain) {
      ctx.fillStyle = '#b9d4ea';
      ctx.beginPath();
      ctx.arc(ix - 8, iy - 4, 10, 0, Math.PI * 2);
      ctx.arc(ix + 4, iy - 8, 12, 0, Math.PI * 2);
      ctx.arc(ix + 14, iy - 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6ec6ff';
      ctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        const drop = (t * 28 + r * 6) % 10;
        ctx.beginPath(); ctx.moveTo(ix - 8 + r * 9, iy + 8 + drop); ctx.lineTo(ix - 10 + r * 9, iy + 13 + drop); ctx.stroke();
      }
    } else if (isNight) {
      ctx.fillStyle = '#ffe59c';
      ctx.beginPath(); ctx.arc(ix + 2, iy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(28, 49, 72, 1)';
      ctx.beginPath(); ctx.arc(ix + 9, iy - 5, 12, 0, Math.PI * 2); ctx.fill();
    } else if (isSun) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.beginPath(); ctx.arc(ix + 2, iy, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(ix + 2, iy, 12, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(ix - 4, iy - 6, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dce8f2';
      ctx.beginPath();
      ctx.arc(ix - 2, iy + 3, 9, 0, Math.PI * 2);
      ctx.arc(ix + 10, iy + 1, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(180, 212, 232, 0.72)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('ATMOSPHERE', wxX + 64, wxY + 26);
    ctx.fillStyle = '#ffe8c8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(moodText.slice(0, 11), wxX + 64, wxY + 46);

    // Info cards left side
    const leftW = Math.max(150, wxX - 34);
    ctx.fillStyle = 'rgba(25, 42, 62, 0.78)';
    roundRect(ctx, 20, 62, leftW, 74, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(168, 216, 200, 0.22)';
    roundRect(ctx, 20, 62, leftW, 74, 10); ctx.stroke();

    ctx.fillStyle = 'rgba(180, 212, 232, 0.7)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('BIRD PHOTOS', 34, 84);
    ctx.fillText('STORY NOTES', 34 + Math.floor(leftW / 2), 84);
    ctx.fillStyle = '#ffe3c4';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${safe.photos ?? 0}`, 34, 116);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${safe.story ?? 0}`, 34 + Math.floor(leftW / 2), 116);

    // Crisp Bedroom Cleanliness Progress Bar
    const clean = Math.max(0, Math.min(100, Number(safe.clean ?? 0)));
    const barX = 20, barY = 152, barW = w - 40, barH = 56;
    ctx.fillStyle = 'rgba(25, 42, 62, 0.78)';
    roundRect(ctx, barX, barY, barW, barH, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(168, 216, 200, 0.2)';
    roundRect(ctx, barX, barY, barW, barH, 10); ctx.stroke();

    ctx.fillStyle = '#dcebf5';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BEDROOM CLEANLINESS', barX + 14, barY + 20);
    ctx.textAlign = 'right';
    const barColor = clean >= 75 ? '#6ecb95' : clean >= 40 ? '#ffd166' : '#ef6f6c';
    ctx.fillStyle = barColor;
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(`${clean}%`, barX + barW - 14, barY + 20);

    const trackX = barX + 14, trackY = barY + 30, trackW = barW - 28, trackH = 14;
    ctx.fillStyle = 'rgba(10, 16, 26, 0.7)';
    roundRect(ctx, trackX, trackY, trackW, trackH, 7); ctx.fill();
    if (clean > 0) {
      const fillW = Math.max(12, (trackW * clean) / 100);
      const fg = ctx.createLinearGradient(trackX, trackY, trackX + fillW, trackY);
      fg.addColorStop(0, shadeHex(barColor, -28));
      fg.addColorStop(1, barColor);
      ctx.fillStyle = fg;
      roundRect(ctx, trackX, trackY, fillW, trackH, 7); ctx.fill();
      // Subtle animated sheen
      const sheenX = trackX + ((t * 95) % (trackW + 60)) - 30;
      ctx.save();
      roundRect(ctx, trackX, trackY, fillW, trackH, 7);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(sheenX, trackY, 24, trackH);
      ctx.restore();
    }

    // Bottom ticker
    ctx.fillStyle = 'rgba(10, 16, 26, 0.78)';
    ctx.fillRect(0, h - 32, w, 32);
    ctx.fillStyle = '#f0a972';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TIP', 18, h - 12);
    ctx.fillStyle = 'rgba(230, 240, 248, 0.85)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Switch to Rainy Night [3] to invite the Night Owl!', 50, h - 12);
  } else {
    // CH 04 — Midnight Drift (Synthwave)
    const horizon = h * 0.64;
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, '#090b1d');
    g.addColorStop(0.55, '#251e4d');
    g.addColorStop(0.86, '#76366d');
    g.addColorStop(1, '#d86e6a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, horizon);

    // Twinkling stars
    for (let i = 0; i < 42; i++) {
      const sx = (i * 89 + 13) % w;
      const sy = (i * 47 + 9) % Math.max(24, horizon - 28);
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.8 + (i % 5) * 0.5) + i * 2.3));
      const sz = i % 7 === 0 ? 2.5 : 1.5;
      ctx.globalAlpha = tw;
      ctx.fillStyle = i % 5 === 0 ? '#ffd6e8' : '#fff5df';
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Shooting stars
    for (let s = 0; s < 2; s++) {
      const cycle = ((t * 0.24 + s * 0.52) % 1);
      if (cycle < 0.22) {
        const p = cycle / 0.22;
        const sx = (s === 0 ? w * 0.2 : w * 0.62) + p * 180;
        const sy = (s === 0 ? 26 : 48) + p * 68;
        const tail = ctx.createLinearGradient(sx, sy, sx - 52, sy - 20);
        tail.addColorStop(0, `rgba(255, 245, 224, ${(1 - p) * 0.95})`);
        tail.addColorStop(1, 'rgba(255, 190, 220, 0)');
        ctx.strokeStyle = tail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 52, sy - 20);
        ctx.stroke();
      }
    }

    // Sun glow & striped retro sun
    const sunY = horizon - 6;
    const sunR = Math.min(54, h * 0.21);
    const sunHalo = ctx.createRadialGradient(w / 2, sunY, sunR * 0.4, w / 2, sunY, sunR * 2.4);
    sunHalo.addColorStop(0, 'rgba(255, 145, 105, 0.55)');
    sunHalo.addColorStop(1, 'rgba(255, 90, 120, 0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath(); ctx.arc(w / 2, sunY, sunR * 2.4, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2); ctx.clip();
    const sunGrad = ctx.createLinearGradient(w / 2, sunY - sunR, w / 2, sunY + sunR);
    sunGrad.addColorStop(0, '#ffe87c');
    sunGrad.addColorStop(0.55, '#ff8e53');
    sunGrad.addColorStop(1, '#e83f6f');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(w / 2 - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // Synthwave horizontal cutouts
    ctx.fillStyle = '#33204f';
    for (let k = 0; k < 5; k++) {
      const cy = sunY - 4 + k * 10;
      ctx.fillRect(w / 2 - sunR, cy, sunR * 2, 1.8 + k * 0.9);
    }
    ctx.restore();

    // Layered Mountain Silhouettes with neon rim light
    const drawMountains = (peaks, fill, rim) => {
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      peaks.forEach(([px, py]) => ctx.lineTo(w * px, horizon - h * py));
      ctx.lineTo(w, horizon);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (rim) {
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        peaks.forEach(([px, py]) => ctx.lineTo(w * px, horizon - h * py));
        ctx.lineTo(w, horizon);
        ctx.stroke();
      }
    };
    drawMountains(
      [[0.08, 0.14], [0.18, 0.24], [0.29, 0.11], [0.38, 0.16], [0.46, 0.04], [0.56, 0.05], [0.66, 0.18], [0.76, 0.27], [0.88, 0.14], [0.95, 0.2]],
      '#1a1433',
      'rgba(255, 118, 168, 0.42)'
    );
    drawMountains(
      [[0.05, 0.08], [0.14, 0.16], [0.24, 0.06], [0.33, 0.1], [0.43, 0.02], [0.59, 0.03], [0.7, 0.11], [0.82, 0.17], [0.92, 0.09]],
      '#110d24',
      'rgba(110, 210, 255, 0.22)'
    );

    // Synthwave grid ground
    const groundGrad = ctx.createLinearGradient(0, horizon, 0, h);
    groundGrad.addColorStop(0, '#1f1038');
    groundGrad.addColorStop(1, '#0b0818');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Horizon glow line
    ctx.strokeStyle = 'rgba(255, 132, 198, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(w, horizon); ctx.stroke();

    // Perspective vertical rays
    ctx.strokeStyle = 'rgba(240, 120, 200, 0.42)';
    ctx.lineWidth = 1.4;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 16, horizon);
      ctx.lineTo(w / 2 + i * 96, h);
      ctx.stroke();
    }
    // Scrolling horizontal grid lines
    for (let j = 0; j < 8; j++) {
      const p = ((t * 0.55 + j / 8) % 1);
      const y = horizon + p * p * (h - horizon);
      ctx.strokeStyle = `rgba(255, 155, 118, ${0.18 + p * 0.58})`;
      ctx.lineWidth = 1 + p * 1.1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    badge('CH 04 · MIDNIGHT DRIFT');
  }
}
