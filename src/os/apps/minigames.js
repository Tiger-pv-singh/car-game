import { getBestScore, setBestScore } from '../../core/storage.js';

function drawRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function updateAndDrawParticles(ctx, particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += (p.gravity || 0) * dt;
    const drag = p.drag ?? 1;
    p.vx *= Math.pow(drag, dt * 60);
    p.vy *= Math.pow(drag, dt * 60);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rotSpeed) p.rot = (p.rot || 0) + p.rotSpeed * dt;

    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * (p.alpha ?? 1);
    ctx.translate(p.x, p.y);
    if (p.rot) ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      const s = p.size * (0.45 + 0.55 * alpha);
      ctx.fillRect(-s * 0.65, -s * 0.45, s * 1.3, s * 0.9);
    } else if (p.shape === 'ring') {
      const grow = 1 + (1 - alpha) * (p.grow ?? 1.8);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, 2.5 * alpha);
      ctx.beginPath();
      ctx.arc(0, 0, p.size * grow, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = Math.max(0.6, p.size * (p.shrink === false ? 1 : 0.35 + 0.65 * alpha));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function updateAndDrawPopups(ctx, popups, dt) {
  for (let i = popups.length - 1; i >= 0; i--) {
    const t = popups[i];
    t.life -= dt;
    if (t.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    t.y += (t.vy ?? -34) * dt;
    const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = t.font || 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(12, 14, 22, 0.72)';
    ctx.fillText(t.text, t.x + 1, t.y + 1.5);
    ctx.fillStyle = t.color || '#fff3de';
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

function drawOverlayPanel(ctx, canvasW, canvasH, opts) {
  const {
    cardW = 248,
    cardH = 148,
    title,
    titleColor = '#fff3de',
    badge,
    stats,
    hint,
    backdrop = 'rgba(14, 18, 26, 0.66)',
    borderColor = 'rgba(240, 169, 114, 0.45)',
    customDraw
  } = opts;

  ctx.save();
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const cx = canvasW / 2;
  const cy = canvasH / 2;
  const x = cx - cardW / 2;
  const y = cy - cardH / 2;

  // Soft shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  drawRoundRect(ctx, x, y + 6, cardW, cardH, 16);
  ctx.fill();

  // Card body
  const grad = ctx.createLinearGradient(0, y, 0, y + cardH);
  grad.addColorStop(0, 'rgba(31, 35, 50, 0.96)');
  grad.addColorStop(1, 'rgba(20, 23, 34, 0.96)');
  ctx.fillStyle = grad;
  drawRoundRect(ctx, x, y, cardW, cardH, 16);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, x, y, cardW, cardH, 16);
  ctx.stroke();

  let cursorY = y + 28;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (badge) {
    ctx.font = 'bold 10px system-ui';
    const bw = ctx.measureText(badge).width + 16;
    ctx.fillStyle = 'rgba(240, 169, 114, 0.24)';
    drawRoundRect(ctx, cx - bw / 2, y - 10, bw, 20, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 169, 114, 0.72)';
    ctx.lineWidth = 1;
    drawRoundRect(ctx, cx - bw / 2, y - 10, bw, 20, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffe3c4';
    ctx.fillText(badge, cx, y + 0.5);
  }

  ctx.fillStyle = titleColor;
  ctx.font = 'bold 21px system-ui';
  ctx.fillText(title, cx, cursorY);

  if (customDraw) {
    customDraw(ctx, cx, y, cardW, cardH);
  }

  if (stats) {
    ctx.font = '600 13px system-ui';
    ctx.fillStyle = 'rgba(247, 239, 226, 0.88)';
    ctx.fillText(stats, cx, customDraw ? y + cardH - 42 : cy + 6);
  }

  if (hint) {
    ctx.font = '12px system-ui';
    ctx.fillStyle = 'rgba(247, 239, 226, 0.62)';
    ctx.fillText(hint, cx, y + cardH - 18);
  }

  ctx.restore();
}

/**
 * 1. Cozy Snake Mini-Game (arrow keys or WASD, golden bonus berries, Pause P, persistent best score)
 */
export function createSnakeApp() {
  return {
    id: 'snake',
    title: 'Snake',
    icon: '🐍',
    width: 390,
    height: 455,
    mount(container, api) {
      container.innerHTML = `
        <div class="mg-root">
          <div class="mg-bar">
            <span>Score: <b id="sn-score">0</b></span>
            <span>Lvl: <b id="sn-lvl">1</b></span>
            <span>Best: <b id="sn-best">${getBestScore('snake')}</b></span>
            <span style="display:flex;gap:5px;">
              <button class="mg-btn" id="sn-pause" title="Pause (P)">Pause</button>
              <button class="mg-btn" id="sn-restart">Restart</button>
            </span>
          </div>
          <canvas class="mg-canvas" id="sn-canvas" width="340" height="340"></canvas>
          <div class="mg-hint">Arrows / WASD · P to pause · Gold berry +3!</div>
        </div>
      `;

      const canvas = container.querySelector('#sn-canvas');
      const ctx = canvas.getContext('2d');
      const scoreEl = container.querySelector('#sn-score');
      const lvlEl = container.querySelector('#sn-lvl');
      const bestEl = container.querySelector('#sn-best');
      const pauseBtn = container.querySelector('#sn-pause');
      const restartBtn = container.querySelector('#sn-restart');

      const grid = 17;
      const cell = canvas.width / grid;
      let snake, prevSnake, dir, inputQueue, food, bonus, score, level, bestAtStart;
      let dead, paused, acc, lastTime, rafId, elapsed, eatenCount, shakeTimer, newBest;
      let particles = [];
      let popups = [];

      const getStepDuration = () => Math.max(0.072, 0.148 - (level - 1) * 0.011);

      const isOccupied = (x, y) => {
        if (snake.some((s) => s.x === x && s.y === y)) return true;
        if (food && food.x === x && food.y === y) return true;
        if (bonus && bonus.x === x && bonus.y === y) return true;
        return false;
      };

      const findFreeCell = () => {
        for (let tries = 0; tries < 220; tries++) {
          const x = Math.floor(Math.random() * grid);
          const y = Math.floor(Math.random() * grid);
          if (!isOccupied(x, y)) return { x, y };
        }
        for (let y = 0; y < grid; y++) {
          for (let x = 0; x < grid; x++) {
            if (!isOccupied(x, y)) return { x, y };
          }
        }
        return null;
      };

      const placeFood = () => {
        const pos = findFreeCell();
        if (pos) food = { x: pos.x, y: pos.y, spawnedAt: elapsed };
      };

      const trySpawnBonus = () => {
        if (bonus) return;
        const pos = findFreeCell();
        if (!pos) return;
        const maxTime = Math.max(5.2, 7.6 - (level - 1) * 0.25);
        bonus = { x: pos.x, y: pos.y, timer: maxTime, maxTime };
      };

      const spawnBurst = (cx, cy, color, accentColor, count) => {
        particles.push({
          x: cx,
          y: cy,
          vx: 0,
          vy: 0,
          size: cell * 0.32,
          grow: 2.1,
          life: 0.32,
          maxLife: 0.32,
          color: accentColor,
          shape: 'ring'
        });
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
          const spd = 48 + Math.random() * 88;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 2.6 + Math.random() * 2.6,
            life: 0.35 + Math.random() * 0.26,
            maxLife: 0.61,
            drag: 0.92,
            gravity: 65,
            color: i % 3 === 0 ? accentColor : color
          });
        }
      };

      const updateHud = () => {
        scoreEl.textContent = String(score);
        lvlEl.textContent = String(level);
        bestEl.textContent = String(setBestScore('snake', score));
        pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      };

      const reset = () => {
        snake = [
          { x: 8, y: 8 },
          { x: 7, y: 8 },
          { x: 6, y: 8 }
        ];
        prevSnake = snake.map((s) => ({ ...s }));
        dir = { x: 1, y: 0 };
        inputQueue = [];
        bonus = null;
        score = 0;
        level = 1;
        eatenCount = 0;
        bestAtStart = getBestScore('snake');
        newBest = false;
        dead = false;
        paused = false;
        acc = 0;
        elapsed = 0;
        shakeTimer = 0;
        particles = [];
        popups = [];
        placeFood();
        updateHud();
      };

      const togglePause = () => {
        if (dead) return;
        paused = !paused;
        pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      };

      const queueDir = (dx, dy) => {
        if (dead || paused) return;
        const last = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir;
        if (last.x === -dx && last.y === -dy) return;
        if (last.x === dx && last.y === dy) return;
        if (inputQueue.length < 2) {
          inputQueue.push({ x: dx, y: dy });
        }
      };

      const addScore = (pts, cx, cy, color, label) => {
        const prevLevel = level;
        score += pts;
        if (score > bestAtStart) newBest = true;
        level = 1 + Math.floor(score / 6);
        popups.push({
          x: cx,
          y: cy - 6,
          text: label,
          color,
          life: 0.78,
          maxLife: 0.78,
          vy: -36
        });
        if (level > prevLevel) {
          popups.push({
            x: canvas.width / 2,
            y: canvas.height / 2 - 20,
            text: `LEVEL ${level}!`,
            color: '#ffe3a3',
            font: 'bold 17px system-ui',
            life: 1.05,
            maxLife: 1.05,
            vy: -26
          });
        }
        updateHud();
      };

      const step = () => {
        if (dead || paused) return;
        prevSnake = snake.map((s) => ({ ...s }));
        if (inputQueue.length > 0) {
          dir = inputQueue.shift();
        }
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        const hitWall = head.x < 0 || head.x >= grid || head.y < 0 || head.y >= grid;
        const hitSelf = snake.some((s, idx) => idx < snake.length - 1 && s.x === head.x && s.y === head.y);
        if (hitWall || hitSelf) {
          dead = true;
          shakeTimer = 0.28;
          const hx = snake[0].x * cell + cell / 2;
          const hy = snake[0].y * cell + cell / 2;
          spawnBurst(hx, hy, '#a8d8a0', '#f6ecd8', 12);
          updateHud();
          return;
        }

        snake.unshift(head);
        const hx = head.x * cell + cell / 2;
        const hy = head.y * cell + cell / 2;

        if (food && head.x === food.x && head.y === food.y) {
          eatenCount++;
          spawnBurst(hx, hy, '#ee6f5d', '#ffe1a8', 12);
          addScore(1, hx, hy, '#ffd4c7', '+1');
          placeFood();
          if (eatenCount % 4 === 0 || (score >= 3 && Math.random() < 0.2)) {
            trySpawnBonus();
          }
        } else if (bonus && head.x === bonus.x && head.y === bonus.y) {
          spawnBurst(hx, hy, '#ffd166', '#fff6cc', 20);
          addScore(3, hx, hy, '#ffe066', '+3 ★');
          bonus = null;
        } else {
          snake.pop();
        }

        // Keep prevSnake aligned in length for smooth interpolation
        while (prevSnake.length < snake.length) {
          prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
        }
      };

      const drawBerry = (x, y, pulse) => {
        const cx = x * cell + cell / 2;
        const cy = y * cell + cell / 2;
        const r = cell * 0.34 * pulse;

        // Soft glow
        ctx.save();
        ctx.fillStyle = 'rgba(232, 108, 90, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.48, 0, Math.PI * 2);
        ctx.fill();

        // Stem & leaf
        ctx.strokeStyle = '#6da86b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.72);
        ctx.quadraticCurveTo(cx + 1, cy - r * 1.25, cx + 3.5, cy - r * 1.32);
        ctx.stroke();

        ctx.fillStyle = '#8ad181';
        ctx.beginPath();
        ctx.ellipse(cx + 3.2, cy - r * 0.95, 3.6, 1.9, -0.45, 0, Math.PI * 2);
        ctx.fill();

        // Berry body
        const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
        grad.addColorStop(0, '#ff9c8a');
        grad.addColorStop(0.55, '#e86655');
        grad.addColorStop(1, '#b83f35');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Highlight dot
        ctx.fillStyle = 'rgba(255, 248, 240, 0.72)';
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.32, cy - r * 0.3, r * 0.24, r * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const drawBonusBerry = (b) => {
        const cx = b.x * cell + cell / 2;
        const cy = b.y * cell + cell / 2;
        const ratio = Math.max(0, b.timer / b.maxTime);
        const pulse = 1 + Math.sin(elapsed * 8) * 0.08;
        const r = cell * 0.36 * pulse;

        ctx.save();
        // Aura
        ctx.fillStyle = `rgba(255, 212, 92, ${0.18 + Math.sin(elapsed * 7) * 0.08})`;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.54, 0, Math.PI * 2);
        ctx.fill();

        // Timer ring track
        ctx.strokeStyle = 'rgba(255, 245, 210, 0.18)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2);
        ctx.stroke();

        // Active timer arc
        ctx.strokeStyle = ratio > 0.3 ? '#ffd166' : '#ff7b54';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();

        // Golden berry
        const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
        grad.addColorStop(0, '#fff7c2');
        grad.addColorStop(0.55, '#ffd04d');
        grad.addColorStop(1, '#d98a16');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Inner sparkle star
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const draw = (t) => {
        ctx.save();
        if (shakeTimer > 0) {
          const mag = 5.5 * (shakeTimer / 0.28);
          ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
        }

        // Cozy deep moss background
        const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        bgGrad.addColorStop(0, '#212d2b');
        bgGrad.addColorStop(1, '#1a2422');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);

        // Soft checkerboard
        for (let y = 0; y < grid; y++) {
          for (let x = 0; x < grid; x++) {
            if ((x + y) % 2 === 0) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
              drawRoundRect(ctx, x * cell + 1, y * cell + 1, cell - 2, cell - 2, 4);
              ctx.fill();
            }
          }
        }

        // Berries
        if (food) {
          const pulse = 1 + Math.sin(elapsed * 4.5) * 0.05;
          drawBerry(food.x, food.y, pulse);
        }
        if (bonus) {
          drawBonusBerry(bonus);
        }

        // Interpolated snake positions
        const lerpT = dead || paused ? 1 : Math.min(1, t);
        const pts = snake.map((s, i) => {
          const p = prevSnake[i] || s;
          return {
            x: (p.x + (s.x - p.x) * lerpT) * cell + cell / 2,
            y: (p.y + (s.y - p.y) * lerpT) * cell + cell / 2
          };
        });

        // Ground shadow under snake
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(8, 14, 12, 0.34)';
        ctx.lineWidth = cell * 0.8;
        ctx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y + 2.5);
          else ctx.lineTo(p.x, p.y + 2.5);
        });
        ctx.stroke();

        // Smooth body tube (outer)
        ctx.strokeStyle = '#4e8a60';
        ctx.lineWidth = cell * 0.78;
        ctx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Inner bright body
        ctx.strokeStyle = '#73b37f';
        ctx.lineWidth = cell * 0.58;
        ctx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Soft dorsal pattern along body
        for (let i = pts.length - 1; i >= 1; i--) {
          const p = pts[i];
          const fade = 1 - i / (pts.length + 4);
          const segR = cell * (0.14 + 0.1 * fade);
          ctx.fillStyle = i % 2 === 0 ? '#97d396' : '#5e9b6b';
          ctx.beginPath();
          ctx.arc(p.x, p.y, segR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Cute head
        const head = pts[0];
        if (head) {
          ctx.save();
          ctx.translate(head.x, head.y);
          const angle = Math.atan2(dir.y, dir.x);
          ctx.rotate(angle);

          // Tiny tongue flick when near food
          const nearTarget =
            (food && Math.hypot(food.x - snake[0].x, food.y - snake[0].y) <= 2.6) ||
            (bonus && Math.hypot(bonus.x - snake[0].x, bonus.y - snake[0].y) <= 2.6);
          if (!dead && nearTarget && Math.sin(elapsed * 16) > 0.25) {
            ctx.strokeStyle = '#ee6f6e';
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cell * 0.4, 0);
            ctx.lineTo(cell * 0.66, 0);
            ctx.lineTo(cell * 0.78, -2.5);
            ctx.moveTo(cell * 0.66, 0);
            ctx.lineTo(cell * 0.78, 2.5);
            ctx.stroke();
          }

          // Head oval
          ctx.fillStyle = '#4e8a60';
          ctx.beginPath();
          ctx.ellipse(0.5, 0, cell * 0.45, cell * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#9fd897';
          ctx.beginPath();
          ctx.ellipse(0.5, 0, cell * 0.39, cell * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rosy cheeks
          ctx.fillStyle = 'rgba(240, 138, 128, 0.55)';
          ctx.beginPath();
          ctx.arc(2.5, -5.2, 2.1, 0, Math.PI * 2);
          ctx.arc(2.5, 5.2, 2.1, 0, Math.PI * 2);
          ctx.fill();

          // Cute oriented eyes
          if (!dead) {
            [-3.8, 3.8].forEach((ey) => {
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(3.8, ey, 2.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#1d2421';
              ctx.beginPath();
              ctx.arc(4.7, ey, 1.45, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(5.1, ey - 0.6, 0.55, 0, Math.PI * 2);
              ctx.fill();
            });
          } else {
            ctx.strokeStyle = '#1f2522';
            ctx.lineWidth = 1.6;
            [-3.8, 3.8].forEach((ey) => {
              ctx.beginPath();
              ctx.moveTo(2.4, ey - 1.6);
              ctx.lineTo(5.6, ey + 1.6);
              ctx.moveTo(5.6, ey - 1.6);
              ctx.lineTo(2.4, ey + 1.6);
              ctx.stroke();
            });
          }
          ctx.restore();
        }

        // Particles & popups
        updateAndDrawParticles(ctx, particles, 0);
        updateAndDrawPopups(ctx, popups, 0);

        if (paused && !dead) {
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 210,
            cardH: 108,
            title: 'Paused',
            titleColor: '#ffe8bf',
            stats: `Score ${score}  ·  Level ${level}`,
            hint: 'Press P or Resume to continue',
            backdrop: 'rgba(14, 20, 19, 0.58)',
            borderColor: 'rgba(140, 184, 155, 0.55)'
          });
        } else if (dead) {
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 242,
            cardH: 136,
            title: 'Game Over',
            titleColor: '#fff0d8',
            badge: newBest && score > 0 ? '★ NEW BEST' : undefined,
            stats: `Score: ${score}  ·  Lvl ${level}  ·  Best: ${getBestScore('snake')}`,
            hint: 'Press Space, click, or Restart',
            backdrop: 'rgba(14, 20, 19, 0.66)',
            borderColor: newBest ? 'rgba(255, 209, 102, 0.72)' : 'rgba(240, 169, 114, 0.45)'
          });
        }

        ctx.restore();
      };

      const onKeyDown = (e) => {
        if (!api.isFocused()) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === 'KeyP') {
          togglePause();
          return;
        }
        if (e.code === 'Space' && dead) {
          reset();
          return;
        }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') queueDir(0, -1);
        if (e.code === 'ArrowDown' || e.code === 'KeyS') queueDir(0, 1);
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') queueDir(-1, 0);
        if (e.code === 'ArrowRight' || e.code === 'KeyD') queueDir(1, 0);
      };

      const onCanvasClick = () => {
        if (dead) reset();
      };

      window.addEventListener('keydown', onKeyDown);
      canvas.addEventListener('mousedown', onCanvasClick);
      pauseBtn.addEventListener('click', togglePause);
      restartBtn.addEventListener('click', reset);

      reset();
      lastTime = performance.now();
      const loop = (now) => {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (!paused) {
          elapsed += dt;
          if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
          if (!dead) {
            if (bonus) {
              bonus.timer -= dt;
              if (bonus.timer <= 0) {
                const bx = bonus.x * cell + cell / 2;
                const by = bonus.y * cell + cell / 2;
                spawnBurst(bx, by, '#ffd166', 'rgba(255,245,200,0.6)', 6);
                bonus = null;
              }
            }
            const speed = getStepDuration();
            acc += dt;
            if (acc >= speed) {
              acc -= speed;
              if (acc > speed) acc = 0;
              step();
            }
          }
          // Step particle & popup simulation smoothly
          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
            else {
              p.vy += (p.gravity || 0) * dt;
              const drag = p.drag ?? 1;
              p.vx *= Math.pow(drag, dt * 60);
              p.vy *= Math.pow(drag, dt * 60);
              p.x += p.vx * dt;
              p.y += p.vy * dt;
            }
          }
          for (let i = popups.length - 1; i >= 0; i--) {
            const t = popups[i];
            t.life -= dt;
            if (t.life <= 0) popups.splice(i, 1);
            else t.y += (t.vy ?? -34) * dt;
          }
        }

        const speed = getStepDuration();
        draw(acc / speed);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);

      return {
        destroy() {
          cancelAnimationFrame(rafId);
          window.removeEventListener('keydown', onKeyDown);
          canvas.removeEventListener('mousedown', onCanvasClick);
          pauseBtn.removeEventListener('click', togglePause);
          restartBtn.removeEventListener('click', reset);
        }
      };
    }
  };
}

/**
 * 2. Flappy Bird Mini-Game (parallax hills & clouds, animated wing, medals, screen-shake, forgiving hitboxes)
 */
export function createFlappyApp() {
  return {
    id: 'flappy',
    title: 'Flappy Bird',
    icon: '🐤',
    width: 390,
    height: 465,
    mount(container, api) {
      container.innerHTML = `
        <div class="mg-root">
          <div class="mg-bar">
            <span>Score: <b id="fl-score">0</b></span>
            <span>Best: <b id="fl-best">${getBestScore('flappy')}</b></span>
            <button class="mg-btn" id="fl-restart">Restart</button>
          </div>
          <canvas class="mg-canvas" id="fl-canvas" width="340" height="350"></canvas>
          <div class="mg-hint">Click or Space to flap · 3/10/20 for Medals!</div>
        </div>
      `;

      const canvas = container.querySelector('#fl-canvas');
      const ctx = canvas.getContext('2d');
      const scoreEl = container.querySelector('#fl-score');
      const bestEl = container.querySelector('#fl-best');
      const restartBtn = container.querySelector('#fl-restart');

      const groundH = 28;
      const birdX = 80;
      let birdY, vel, pipes, score, bestAtStart, newBest, started, dead, spawnTimer;
      let lastTime, rafId, elapsed, scrollDist, wingPhase, shakeTimer, flashAlpha, deathLock;
      let particles = [];
      let popups = [];
      let clouds = [];

      const initClouds = () => {
        clouds = [
          { x: 40, y: 52, s: 0.9, speed: 12, layer: 0 },
          { x: 185, y: 38, s: 1.15, speed: 14, layer: 0 },
          { x: 310, y: 74, s: 0.78, speed: 10, layer: 0 },
          { x: 105, y: 98, s: 1.05, speed: 24, layer: 1 },
          { x: 265, y: 122, s: 0.85, speed: 20, layer: 1 }
        ];
      };

      const getMedal = (s) => {
        if (s >= 20) return { label: 'GOLD', outer: '#f7ca44', inner: '#ffe88a', rim: '#b87d14', ribbon: '#d9534f' };
        if (s >= 10) return { label: 'SILVER', outer: '#c9d5e2', inner: '#f4f8fc', rim: '#7b8a9b', ribbon: '#5d8ab8' };
        if (s >= 3) return { label: 'BRONZE', outer: '#d98a4a', inner: '#f2bd88', rim: '#8f4d1e', ribbon: '#6ca074' };
        return null;
      };

      const reset = () => {
        birdY = 158;
        vel = 0;
        pipes = [];
        score = 0;
        bestAtStart = getBestScore('flappy');
        newBest = false;
        started = false;
        dead = false;
        spawnTimer = 0.85;
        elapsed = 0;
        scrollDist = 0;
        wingPhase = 0;
        shakeTimer = 0;
        flashAlpha = 0;
        deathLock = 0;
        particles = [];
        popups = [];
        scoreEl.textContent = '0';
        bestEl.textContent = String(bestAtStart);
        initClouds();
      };

      const spawnFlapPuff = () => {
        for (let i = 0; i < 4; i++) {
          particles.push({
            x: birdX - 8 + (Math.random() - 0.5) * 6,
            y: birdY + 6 + (Math.random() - 0.5) * 4,
            vx: -38 - Math.random() * 34,
            vy: 28 + Math.random() * 34,
            size: 2.8 + Math.random() * 2.2,
            life: 0.34 + Math.random() * 0.16,
            maxLife: 0.5,
            drag: 0.94,
            color: i === 0 ? '#fff6dc' : '#f7e09c'
          });
        }
      };

      const triggerBonk = () => {
        if (dead) return;
        dead = true;
        deathLock = 0.28;
        shakeTimer = 0.3;
        flashAlpha = 0.45;
        vel = Math.min(vel, -110);
        bestEl.textContent = String(setBestScore('flappy', score));
        for (let i = 0; i < 14; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 115;
          particles.push({
            x: birdX,
            y: birdY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            size: 3 + Math.random() * 3,
            life: 0.55 + Math.random() * 0.28,
            maxLife: 0.83,
            gravity: 240,
            shape: 'rect',
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 10,
            color: i % 3 === 0 ? '#fff2cc' : '#f2c14e'
          });
        }
      };

      const flap = () => {
        if (dead) {
          if (deathLock <= 0) reset();
          return;
        }
        started = true;
        vel = -268;
        wingPhase = 1;
        spawnFlapPuff();
      };

      const onKeyDown = (e) => {
        if (!api.isFocused()) return;
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          flap();
        }
      };

      const onMouseDown = () => {
        flap();
      };

      window.addEventListener('keydown', onKeyDown);
      canvas.addEventListener('mousedown', onMouseDown);
      restartBtn.addEventListener('click', reset);

      const drawCloud = (c) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.s, c.s);
        ctx.fillStyle = c.layer === 0 ? 'rgba(255, 248, 236, 0.58)' : 'rgba(255, 250, 240, 0.82)';
        ctx.beginPath();
        ctx.arc(-18, 4, 12, 0, Math.PI * 2);
        ctx.arc(-2, -3, 16, 0, Math.PI * 2);
        ctx.arc(16, 3, 13, 0, Math.PI * 2);
        ctx.arc(0, 7, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const drawHills = (baseY, amp, freq, phase, color, treeColor) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);
        for (let x = 0; x <= canvas.width + 6; x += 6) {
          const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.1 + phase * 1.4) * (amp * 0.35);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(canvas.width, canvas.height);
        ctx.closePath();
        ctx.fill();

        if (treeColor) {
          ctx.fillStyle = treeColor;
          const step = 46;
          const offset = ((phase * 38) % step + step) % step;
          for (let x = -offset; x < canvas.width + step; x += step) {
            const worldX = x + offset;
            const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.1 + phase * 1.4) * (amp * 0.35);
            const r = 8 + Math.abs(Math.sin(worldX)) * 5;
            ctx.beginPath();
            ctx.arc(x, y + 3, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };

      const drawPipe = (p) => {
        const w = 44;
        const capH = 15;
        const capOver = 4;
        const topH = p.gapY - p.gap / 2;
        const botY = p.gapY + p.gap / 2;
        const botH = Math.max(0, canvas.height - groundH - botY);

        const drawBody = (x, y, h) => {
          if (h <= 0) return;
          const grad = ctx.createLinearGradient(x, 0, x + w, 0);
          grad.addColorStop(0, '#44704d');
          grad.addColorStop(0.28, '#7ab07f');
          grad.addColorStop(0.55, '#5d8f64');
          grad.addColorStop(1, '#395d41');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = 'rgba(26, 44, 30, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x, y, w, h);
        };

        const drawCap = (x, y) => {
          const cw = w + capOver * 2;
          const grad = ctx.createLinearGradient(x, 0, x + cw, 0);
          grad.addColorStop(0, '#4c7b55');
          grad.addColorStop(0.28, '#8ec38f');
          grad.addColorStop(0.62, '#64986a');
          grad.addColorStop(1, '#3b6143');
          ctx.fillStyle = grad;
          drawRoundRect(ctx, x, y, cw, capH, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(24, 42, 28, 0.65)';
          ctx.lineWidth = 1.4;
          drawRoundRect(ctx, x, y, cw, capH, 4);
          ctx.stroke();

          // Glossy lip line
          ctx.fillStyle = 'rgba(255, 255, 240, 0.28)';
          ctx.fillRect(x + 6, y + 2.5, 9, capH - 5);
        };

        drawBody(p.x, 0, topH - capH);
        drawCap(p.x - capOver, topH - capH);

        drawBody(p.x, botY + capH, botH - capH);
        drawCap(p.x - capOver, botY);
      };

      const drawGround = () => {
        const gy = canvas.height - groundH;
        // Soil base
        ctx.fillStyle = '#9c7852';
        ctx.fillRect(0, gy + 11, canvas.width, groundH - 11);

        // Soil speckles
        ctx.fillStyle = 'rgba(66, 46, 28, 0.28)';
        const speckOff = scrollDist % 36;
        for (let x = -speckOff; x < canvas.width + 36; x += 36) {
          ctx.beginPath();
          ctx.arc(x + 8, gy + 19, 2.2, 0, Math.PI * 2);
          ctx.arc(x + 24, gy + 23, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Grass band
        ctx.fillStyle = '#6f9c59';
        ctx.fillRect(0, gy, canvas.width, 12);

        // Scrolling diagonal turf stripes
        ctx.fillStyle = '#88b96a';
        const stripeW = 16;
        const off = scrollDist % (stripeW * 2);
        for (let x = -off - stripeW; x < canvas.width + stripeW * 2; x += stripeW * 2) {
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.lineTo(x + stripeW, gy);
          ctx.lineTo(x + stripeW - 6, gy + 11);
          ctx.lineTo(x - 6, gy + 11);
          ctx.closePath();
          ctx.fill();
        }

        // Bright top rim + little grass blades
        ctx.fillStyle = '#a8d67e';
        ctx.fillRect(0, gy, canvas.width, 2.5);
        ctx.strokeStyle = '#537b40';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy + 12);
        ctx.lineTo(canvas.width, gy + 12);
        ctx.stroke();

        ctx.fillStyle = '#8ec26c';
        const tuftOff = scrollDist % 28;
        for (let x = -tuftOff; x < canvas.width + 28; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.lineTo(x + 3, gy - 4.5);
          ctx.lineTo(x + 5, gy);
          ctx.closePath();
          ctx.fill();
        }
      };

      const drawBird = () => {
        ctx.save();
        ctx.translate(birdX, birdY);
        const targetRot = dead ? 1.15 : Math.max(-0.48, Math.min(0.75, vel / 400));
        ctx.rotate(targetRot);

        // Tail feathers
        ctx.fillStyle = '#d99b2e';
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.lineTo(-17, -5);
        ctx.lineTo(-15, 2);
        ctx.lineTo(-17, 5);
        ctx.closePath();
        ctx.fill();

        // Body
        const bodyGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
        bodyGrad.addColorStop(0, '#ffe37a');
        bodyGrad.addColorStop(0.68, '#f2be42');
        bodyGrad.addColorStop(1, '#d99124');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 58, 12, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Cream belly highlight
        ctx.fillStyle = 'rgba(255, 248, 220, 0.72)';
        ctx.beginPath();
        ctx.ellipse(2, 5.5, 7.5, 3.8, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Animated wing
        const flapSwing =
          wingPhase > 0
            ? Math.sin(wingPhase * Math.PI * 2.5) * 0.85
            : !started
            ? Math.sin(elapsed * 7.5) * 0.35
            : vel < 0
            ? -0.35
            : 0.25;
        ctx.save();
        ctx.translate(-3, 2);
        ctx.rotate(flapSwing);
        ctx.fillStyle = '#fff0b8';
        ctx.strokeStyle = 'rgba(130, 88, 24, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(-2, 0, 7.8, 4.6, -0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Rosy cheek
        ctx.fillStyle = 'rgba(235, 118, 92, 0.45)';
        ctx.beginPath();
        ctx.arc(4.5, 2.2, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#ea8540';
        ctx.beginPath();
        ctx.moveTo(10, -2.5);
        ctx.lineTo(18.5, 1.5);
        ctx.lineTo(10, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d16a2a';
        ctx.beginPath();
        ctx.moveTo(10, 1.5);
        ctx.lineTo(18.5, 1.5);
        ctx.lineTo(10, 5.5);
        ctx.closePath();
        ctx.fill();

        // Eye
        if (!dead) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(5.5, -3.5, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e2228';
          ctx.beginPath();
          ctx.arc(6.6, -3.2, 1.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(7.1, -4.1, 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#252328';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(3.4, -5.8);
          ctx.lineTo(8.2, -1.0);
          ctx.moveTo(8.2, -5.8);
          ctx.lineTo(3.4, -1.0);
          ctx.stroke();
        }

        ctx.restore();
      };

      const drawMedalBadge = (ctx2, cx, my, medal) => {
        ctx2.save();
        if (medal) {
          // Ribbon tails
          ctx2.fillStyle = medal.ribbon;
          ctx2.beginPath();
          ctx2.moveTo(cx - 8, my + 8);
          ctx2.lineTo(cx - 14, my + 30);
          ctx2.lineTo(cx - 7, my + 26);
          ctx2.lineTo(cx - 2, my + 31);
          ctx2.lineTo(cx - 1, my + 12);
          ctx2.closePath();
          ctx2.fill();

          ctx2.beginPath();
          ctx2.moveTo(cx + 8, my + 8);
          ctx2.lineTo(cx + 14, my + 30);
          ctx2.lineTo(cx + 7, my + 26);
          ctx2.lineTo(cx + 2, my + 31);
          ctx2.lineTo(cx + 1, my + 12);
          ctx2.closePath();
          ctx2.fill();

          // Outer glow
          ctx2.fillStyle = medal.inner;
          ctx2.globalAlpha = 0.25;
          ctx2.beginPath();
          ctx2.arc(cx, my, 24, 0, Math.PI * 2);
          ctx2.fill();
          ctx2.globalAlpha = 1;

          // Coin body
          const mGrad = ctx2.createRadialGradient(cx - 6, my - 6, 2, cx, my, 19);
          mGrad.addColorStop(0, medal.inner);
          mGrad.addColorStop(0.65, medal.outer);
          mGrad.addColorStop(1, medal.rim);
          ctx2.fillStyle = mGrad;
          ctx2.beginPath();
          ctx2.arc(cx, my, 19, 0, Math.PI * 2);
          ctx2.fill();

          ctx2.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx2.lineWidth = 1.6;
          ctx2.beginPath();
          ctx2.arc(cx, my, 14.5, 0, Math.PI * 2);
          ctx2.stroke();

          // Star inside medal
          ctx2.fillStyle = '#fff9e6';
          ctx2.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? 8.2 : 3.6;
            const a = -Math.PI / 2 + (Math.PI * i) / 5;
            const sx = cx + Math.cos(a) * r;
            const sy = my + Math.sin(a) * r;
            if (i === 0) ctx2.moveTo(sx, sy);
            else ctx2.lineTo(sx, sy);
          }
          ctx2.closePath();
          ctx2.fill();

          ctx2.font = 'bold 9.5px system-ui';
          ctx2.fillStyle = medal.inner;
          ctx2.textAlign = 'center';
          ctx2.fillText(`${medal.label} MEDAL`, cx, my + 40);
        } else {
          // Dim placeholder slot
          ctx2.strokeStyle = 'rgba(247, 239, 226, 0.25)';
          ctx2.lineWidth = 2;
          ctx2.setLineDash([4, 3]);
          ctx2.beginPath();
          ctx2.arc(cx, my, 18, 0, Math.PI * 2);
          ctx2.stroke();
          ctx2.setLineDash([]);
          ctx2.font = 'bold 12px system-ui';
          ctx2.fillStyle = 'rgba(247, 239, 226, 0.45)';
          ctx2.textAlign = 'center';
          ctx2.textBaseline = 'middle';
          ctx2.fillText('—', cx, my);
          ctx2.font = '10px system-ui';
          ctx2.fillText('Score 3 for Bronze', cx, my + 30);
        }
        ctx2.restore();
      };

      reset();
      lastTime = performance.now();
      const loop = (now) => {
        const dt = Math.min((now - lastTime) / 1000, 0.04);
        lastTime = now;
        elapsed += dt;

        if (wingPhase > 0) wingPhase = Math.max(0, wingPhase - dt * 3.8);
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.2);
        if (deathLock > 0) deathLock = Math.max(0, deathLock - dt);

        const moveSpeed = !dead ? (started ? Math.min(165, 130 + score * 1.4) : 40) : 0;
        scrollDist += moveSpeed * dt;

        clouds.forEach((c) => {
          const factor = dead ? 0.15 : started ? 1 : 0.45;
          c.x -= c.speed * factor * dt;
          if (c.x < -55) {
            c.x = canvas.width + 55;
            c.y = c.layer === 0 ? 32 + Math.random() * 52 : 90 + Math.random() * 48;
          }
        });

        if (!started && !dead) {
          birdY = 158 + Math.sin(elapsed * 3.6) * 7;
        } else if (started && !dead) {
          vel += 745 * dt;
          birdY += vel * dt;
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            spawnTimer = Math.max(1.38, 1.66 - score * 0.01);
            const gap = Math.max(102, 114 - Math.min(score, 12));
            const gapY = 78 + Math.random() * (canvas.height - groundH - 156);
            pipes.push({ x: canvas.width + 14, gapY, gap, passed: false });
          }

          const pipeW = 44;
          // Forgiving inner hitbox smaller than the drawn bird sprite
          const hitRx = 8.5;
          const hitRy = 7.5;

          for (let i = pipes.length - 1; i >= 0; i--) {
            const p = pipes[i];
            p.x -= moveSpeed * dt;
            if (!p.passed && p.x + pipeW < birdX - 4) {
              p.passed = true;
              score++;
              if (score > bestAtStart) newBest = true;
              scoreEl.textContent = String(score);
              bestEl.textContent = String(setBestScore('flappy', score));
              popups.push({
                x: birdX,
                y: birdY - 22,
                text: '+1',
                color: '#fff6c2',
                font: 'bold 14px system-ui',
                life: 0.65,
                maxLife: 0.65,
                vy: -42
              });
              particles.push({
                x: birdX,
                y: birdY,
                vx: 0,
                vy: 0,
                size: 12,
                grow: 1.8,
                life: 0.34,
                maxLife: 0.34,
                color: '#fff3b0',
                shape: 'ring'
              });
            }
            if (p.x < -64) {
              pipes.splice(i, 1);
              continue;
            }

            // Forgiving pipe collision check (2px lip inset)
            if (birdX + hitRx > p.x + 2 && birdX - hitRx < p.x + pipeW - 2) {
              if (birdY - hitRy < p.gapY - p.gap / 2 + 2 || birdY + hitRy > p.gapY + p.gap / 2 - 2) {
                triggerBonk();
              }
            }
          }

          if (birdY + 9 > canvas.height - groundH) {
            birdY = canvas.height - groundH - 9;
            triggerBonk();
          } else if (birdY < 10) {
            birdY = 10;
            vel = 20;
          }
        } else if (dead && birdY < canvas.height - groundH - 9) {
          vel += 760 * dt;
          birdY = Math.min(canvas.height - groundH - 9, birdY + vel * dt);
        }

        // Render
        ctx.save();
        if (shakeTimer > 0) {
          const mag = 6 * (shakeTimer / 0.3);
          ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
        }

        // Sky gradient
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height - groundH);
        grad.addColorStop(0, '#6aa9d9');
        grad.addColorStop(0.58, '#b6d8e6');
        grad.addColorStop(1, '#f7e0c3');
        ctx.fillStyle = grad;
        ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);

        // Soft glowing sun
        const sunX = 276;
        const sunY = 72;
        const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 64);
        halo.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
        halo.addColorStop(0.35, 'rgba(255, 232, 175, 0.36)');
        halo.addColorStop(1, 'rgba(255, 232, 175, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5cf';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
        ctx.fill();

        // Far clouds
        clouds.filter((c) => c.layer === 0).forEach(drawCloud);

        // Parallax distant hills
        drawHills(canvas.height - groundH - 72, 18, 0.014, scrollDist * 0.0032, '#8cb4b8', null);
        drawHills(canvas.height - groundH - 36, 13, 0.022, scrollDist * 0.0072, '#73a27a', '#64926c');

        // Near clouds
        clouds.filter((c) => c.layer === 1).forEach(drawCloud);

        // Pipes
        pipes.forEach(drawPipe);

        // Ground
        drawGround();

        // Bird & particles
        updateAndDrawParticles(ctx, particles, dt);
        drawBird();
        updateAndDrawPopups(ctx, popups, dt);

        if (flashAlpha > 0) {
          ctx.fillStyle = `rgba(255, 246, 224, ${flashAlpha})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Floating live score while playing
        if (started && !dead) {
          ctx.save();
          ctx.font = 'bold 28px system-ui';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(24, 34, 42, 0.35)';
          ctx.fillText(String(score), canvas.width / 2 + 1.5, 42.5);
          ctx.fillStyle = '#fff9ec';
          ctx.fillText(String(score), canvas.width / 2, 41);
          ctx.restore();
        }

        if (!started && !dead) {
          ctx.save();
          const pillW = 212;
          const pillX = canvas.width / 2 - pillW / 2;
          const pillY = 82;
          ctx.fillStyle = 'rgba(22, 30, 42, 0.56)';
          drawRoundRect(ctx, pillX, pillY, pillW, 30, 15);
          ctx.fill();
          ctx.fillStyle = '#fff6e4';
          ctx.font = 'bold 13px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Click or Press Space to Flap', canvas.width / 2, pillY + 15);
          ctx.restore();
        } else if (dead) {
          const medal = getMedal(score);
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 248,
            cardH: 196,
            title: 'Bonked!',
            titleColor: '#fff2d8',
            badge: newBest && score > 0 ? '★ NEW BEST' : undefined,
            stats: `Score: ${score}  ·  Best: ${getBestScore('flappy')}`,
            hint: deathLock <= 0 ? 'Click or Space to try again' : '...',
            backdrop: 'rgba(18, 22, 32, 0.56)',
            borderColor: medal ? medal.outer : 'rgba(240, 169, 114, 0.5)',
            customDraw: (ctx2, cx, y) => {
              drawMedalBadge(ctx2, cx, y + 74, medal);
            }
          });
        }

        ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);

      return {
        destroy() {
          cancelAnimationFrame(rafId);
          window.removeEventListener('keydown', onKeyDown);
          canvas.removeEventListener('mousedown', onMouseDown);
          restartBtn.removeEventListener('click', reset);
        }
      };
    }
  };
}

/**
 * 3. Brick Breaker Mini-Game (3 levels, motion trail, shatter bursts, power-ups, combo multiplier)
 */
export function createBrickApp() {
  return {
    id: 'brick',
    title: 'Brick Breaker',
    icon: '🧱',
    width: 410,
    height: 455,
    mount(container, api) {
      container.innerHTML = `
        <div class="mg-root">
          <div class="mg-bar">
            <span>Lvl: <b id="br-lvl">1/3</b></span>
            <span>Score: <b id="br-score">0</b></span>
            <span>Lives: <b id="br-lives">3</b></span>
            <span>Best: <b id="br-best">${getBestScore('brick')}</b></span>
            <button class="mg-btn" id="br-restart">Restart</button>
          </div>
          <canvas class="mg-canvas" id="br-canvas" width="360" height="340"></canvas>
          <div class="mg-hint">Mouse / ← → · Catch Wide &amp; Multi power-ups!</div>
        </div>
      `;

      const canvas = container.querySelector('#br-canvas');
      const ctx = canvas.getContext('2d');
      const lvlEl = container.querySelector('#br-lvl');
      const scoreEl = container.querySelector('#br-score');
      const livesEl = container.querySelector('#br-lives');
      const bestEl = container.querySelector('#br-best');
      const restartBtn = container.querySelector('#br-restart');

      // 0 = empty, 1 = normal brick, 2 = armored 2-HP brick
      const LEVELS = [
        {
          name: 'Meadow Steps',
          palette: ['#e27d60', '#e8a87c', '#85b8a0', '#6d9cc4'],
          grid: [
            [1, 1, 1, 2, 1, 1, 1],
            [1, 1, 2, 1, 2, 1, 1],
            [1, 1, 1, 1, 1, 1, 1],
            [0, 1, 1, 1, 1, 1, 0]
          ]
        },
        {
          name: 'Diamond Fortress',
          palette: ['#d96b6b', '#f2b866', '#91c48b', '#74a8d4', '#b48cd4'],
          grid: [
            [0, 0, 1, 2, 1, 0, 0],
            [0, 1, 2, 2, 2, 1, 0],
            [1, 2, 1, 1, 1, 2, 1],
            [0, 1, 1, 2, 1, 1, 0],
            [0, 0, 1, 1, 1, 0, 0]
          ]
        },
        {
          name: 'Citadel Towers',
          palette: ['#f08a5d', '#f5c26b', '#6dc4a8', '#5fa4db', '#c087e0'],
          grid: [
            [2, 2, 0, 2, 0, 2, 2],
            [1, 1, 1, 2, 1, 1, 1],
            [2, 1, 1, 1, 1, 1, 2],
            [1, 1, 0, 1, 0, 1, 1],
            [1, 2, 1, 1, 1, 2, 1]
          ]
        }
      ];

      const basePW = 68;
      const widePW = 108;
      const paddleY = canvas.height - 26;
      const keys = new Set();

      let paddleX, paddleW, wideTimer, paddleGlow, paddleSquash;
      let balls, bricks, powerUps, particles, popups;
      let score, bestAtStart, newBest, lives, levelIdx, combo;
      let state, transitionTimer, shakeTimer, serving, lastTime, rafId, elapsed;

      const updateHud = () => {
        lvlEl.textContent = `${Math.min(levelIdx + 1, LEVELS.length)}/${LEVELS.length}`;
        scoreEl.textContent = String(score);
        livesEl.textContent = String(lives);
        bestEl.textContent = String(setBestScore('brick', score));
      };

      const buildBricks = () => {
        const def = LEVELS[levelIdx];
        bricks = [];
        const cols = 7;
        const rows = def.grid.length;
        const bw = 44;
        const bh = 16;
        const gap = 5;
        const ox = (canvas.width - (cols * bw + (cols - 1) * gap)) / 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const hp = def.grid[r][c];
            if (!hp) continue;
            bricks.push({
              x: ox + c * (bw + gap),
              y: 36 + r * (bh + gap),
              w: bw,
              h: bh,
              hp,
              maxHp: hp,
              color: def.palette[r % def.palette.length],
              hitFlash: 0,
              alive: true
            });
          }
        }
      };

      const makeBall = (x, y, vx, vy) => ({
        x,
        y,
        vx,
        vy,
        r: 6,
        trail: []
      });

      const resetServeBall = () => {
        serving = true;
        combo = 0;
        const spd = 240 + levelIdx * 18;
        const dir = Math.random() > 0.5 ? 1 : -1;
        balls = [makeBall(paddleX + paddleW / 2, paddleY - 9, dir * spd * 0.55, -spd * 0.84)];
      };

      const launchBall = () => {
        if (state !== 'play' || !serving) return;
        serving = false;
        const spd = 248 + levelIdx * 18;
        const dir = Math.random() > 0.5 ? 1 : -1;
        balls[0].vx = dir * spd * 0.52;
        balls[0].vy = -spd * 0.86;
      };

      const startLevel = (idx) => {
        levelIdx = idx;
        paddleW = basePW;
        wideTimer = 0;
        paddleX = (canvas.width - paddleW) / 2;
        powerUps = [];
        buildBricks();
        resetServeBall();
        state = 'play';
        popups.push({
          x: canvas.width / 2,
          y: canvas.height / 2 + 24,
          text: `LEVEL ${levelIdx + 1}: ${LEVELS[levelIdx].name.toUpperCase()}`,
          color: '#ffe8b8',
          font: 'bold 13px system-ui',
          life: 1.35,
          maxLife: 1.35,
          vy: -16
        });
        updateHud();
      };

      const reset = () => {
        score = 0;
        lives = 3;
        bestAtStart = getBestScore('brick');
        newBest = false;
        combo = 0;
        paddleGlow = 0;
        paddleSquash = 0;
        shakeTimer = 0;
        transitionTimer = 0;
        elapsed = 0;
        particles = [];
        popups = [];
        startLevel(0);
      };

      const shatterBrick = (b, broken) => {
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const count = broken ? 12 : 6;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = (broken ? 55 : 40) + Math.random() * (broken ? 125 : 70);
          particles.push({
            x: cx + (Math.random() - 0.5) * b.w * 0.7,
            y: cy + (Math.random() - 0.5) * b.h * 0.6,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            size: broken ? 3.5 + Math.random() * 3.8 : 2.5 + Math.random() * 2,
            life: broken ? 0.42 + Math.random() * 0.28 : 0.26 + Math.random() * 0.14,
            maxLife: broken ? 0.7 : 0.4,
            gravity: 240,
            shape: broken && i % 2 === 0 ? 'rect' : 'circle',
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 12,
            color: i % 4 === 0 ? '#fff6dc' : b.color
          });
        }
        if (broken) {
          particles.push({
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            size: 10,
            grow: 1.9,
            life: 0.26,
            maxLife: 0.26,
            color: b.color,
            shape: 'ring'
          });
        }
      };

      const maybeDropPowerUp = (b) => {
        const dropChance = balls.length === 1 && wideTimer <= 0 ? 0.28 : 0.2;
        if (Math.random() > dropChance) return;
        const type = Math.random() < 0.52 ? 'wide' : 'multi';
        powerUps.push({
          x: b.x + b.w / 2,
          y: b.y + b.h / 2,
          vy: 96,
          type,
          phase: Math.random() * Math.PI * 2
        });
      };

      const applyPowerUp = (p) => {
        if (p.type === 'wide') {
          wideTimer = 10.5;
          const center = paddleX + paddleW / 2;
          paddleW = widePW;
          paddleX = Math.max(0, Math.min(canvas.width - paddleW, center - paddleW / 2));
          paddleGlow = 1;
          popups.push({
            x: p.x,
            y: paddleY - 14,
            text: 'WIDE PADDLE!',
            color: '#9cf2b3',
            font: 'bold 12px system-ui',
            life: 0.9,
            maxLife: 0.9,
            vy: -36
          });
        } else {
          // Multi-Ball: clone existing balls up to cap of 5
          const source = balls.slice();
          let added = 0;
          for (const b of source) {
            if (balls.length >= 5) break;
            const spd = Math.hypot(b.vx, b.vy) || 245;
            const baseAng = Math.atan2(b.vy, b.vx);
            [-0.36, 0.36].forEach((offset) => {
              if (balls.length >= 5) return;
              const ang = baseAng + offset;
              balls.push(makeBall(b.x, b.y, Math.cos(ang) * spd, Math.sin(ang) * spd));
              added++;
            });
          }
          serving = false;
          popups.push({
            x: p.x,
            y: paddleY - 14,
            text: added > 0 ? `MULTI-BALL +${added}!` : 'MAX BALLS!',
            color: '#9be0ff',
            font: 'bold 12px system-ui',
            life: 0.9,
            maxLife: 0.9,
            vy: -36
          });
        }

        const color = p.type === 'wide' ? '#7fd49a' : '#7cc8ff';
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10;
          particles.push({
            x: p.x,
            y: paddleY,
            vx: Math.cos(ang) * 75,
            vy: Math.sin(ang) * 65 - 25,
            size: 2.8,
            life: 0.35,
            maxLife: 0.35,
            color
          });
        }
      };

      const onKeyDown = (e) => {
        if (!api.isFocused()) return;
        if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        keys.add(e.code);
        if (e.code === 'Space') {
          if (state === 'win' || state === 'over') reset();
          else if (serving) launchBall();
        }
      };
      const onKeyUp = (e) => keys.delete(e.code);
      const onMove = (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        paddleX = Math.max(0, Math.min(canvas.width - paddleW, x - paddleW / 2));
      };
      const onMouseDown = () => {
        if (state === 'win' || state === 'over') reset();
        else if (serving) launchBall();
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousemove', onMove);
      canvas.addEventListener('mousedown', onMouseDown);
      restartBtn.addEventListener('click', reset);

      const drawBackground = () => {
        const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
        bg.addColorStop(0, '#191d2d');
        bg.addColorStop(1, '#23273a');
        ctx.fillStyle = bg;
        ctx.fillRect(-8, -8, canvas.width + 16, canvas.height + 16);

        // Soft ambient top glow
        const glow = ctx.createRadialGradient(canvas.width / 2, 40, 10, canvas.width / 2, 40, 190);
        glow.addColorStop(0, 'rgba(240, 169, 114, 0.12)');
        glow.addColorStop(1, 'rgba(240, 169, 114, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Subtle stars
        ctx.fillStyle = 'rgba(255, 248, 232, 0.16)';
        for (let i = 0; i < 18; i++) {
          const sx = (i * 67 + 23) % canvas.width;
          const sy = (i * 43 + 19) % (canvas.height - 60);
          ctx.fillRect(sx, sy, 1.6, 1.6);
        }
      };

      const drawBricks = () => {
        bricks.forEach((b) => {
          if (!b.alive) return;
          ctx.save();
          // Shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          drawRoundRect(ctx, b.x, b.y + 2, b.w, b.h, 4);
          ctx.fill();

          // Body
          ctx.fillStyle = b.hitFlash > 0 ? '#fff6dc' : b.color;
          drawRoundRect(ctx, b.x, b.y, b.w, b.h, 4);
          ctx.fill();

          // Top sheen highlight
          ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
          drawRoundRect(ctx, b.x + 2, b.y + 1.5, b.w - 4, 4.5, 2);
          ctx.fill();

          // Bottom lip shade
          ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
          ctx.fillRect(b.x + 2, b.y + b.h - 3, b.w - 4, 2);

          // Reinforced 2-HP indicator
          if (b.maxHp === 2) {
            ctx.strokeStyle = b.hp === 2 ? 'rgba(255, 248, 224, 0.72)' : 'rgba(255, 248, 224, 0.28)';
            ctx.lineWidth = 1.4;
            drawRoundRect(ctx, b.x + 0.7, b.y + 0.7, b.w - 1.4, b.h - 1.4, 3.5);
            ctx.stroke();

            if (b.hp === 1) {
              // Crack line
              ctx.strokeStyle = 'rgba(20, 18, 28, 0.58)';
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(b.x + b.w * 0.28, b.y + 1);
              ctx.lineTo(b.x + b.w * 0.45, b.y + b.h * 0.5);
              ctx.lineTo(b.x + b.w * 0.38, b.y + b.h * 0.75);
              ctx.lineTo(b.x + b.w * 0.56, b.y + b.h - 1);
              ctx.stroke();
            }
          }
          ctx.restore();
        });
      };

      const drawPowerUps = () => {
        powerUps.forEach((p) => {
          const isWide = p.type === 'wide';
          const bgCol = isWide ? '#6ecf8c' : '#6ec2ff';
          const bob = Math.sin(elapsed * 8 + p.phase) * 1.5;
          ctx.save();
          ctx.translate(p.x, p.y + bob);

          // Soft halo
          ctx.fillStyle = isWide ? 'rgba(110, 207, 140, 0.24)' : 'rgba(110, 194, 255, 0.24)';
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();

          // Capsule
          ctx.fillStyle = bgCol;
          drawRoundRect(ctx, -14, -7.5, 28, 15, 7.5);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          drawRoundRect(ctx, -14, -7.5, 28, 15, 7.5);
          ctx.stroke();

          ctx.fillStyle = '#142029';
          ctx.font = 'bold 9.5px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isWide ? 'WIDE' : '×3', 0, 0.5);
          ctx.restore();
        });
      };

      const drawPaddle = () => {
        const sq = paddleSquash * 2.5;
        const h = 11 - sq * 0.6;
        const y = paddleY + sq * 0.4;
        ctx.save();

        if (wideTimer > 0 || paddleGlow > 0) {
          ctx.shadowColor = wideTimer > 0 ? '#7fd49a' : '#f0a972';
          ctx.shadowBlur = 10;
        }

        const pGrad = ctx.createLinearGradient(0, y, 0, y + h);
        pGrad.addColorStop(0, wideTimer > 0 ? '#b7f2c7' : '#fff0d8');
        pGrad.addColorStop(1, wideTimer > 0 ? '#6db884' : '#d8bf9b');
        ctx.fillStyle = pGrad;
        drawRoundRect(ctx, paddleX, y, paddleW, h, 5.5);
        ctx.fill();
        ctx.shadowBlur = 0;

        // End caps accent
        ctx.fillStyle = '#f0a972';
        drawRoundRect(ctx, paddleX + 2, y + 2, 6, h - 4, 2);
        ctx.fill();
        drawRoundRect(ctx, paddleX + paddleW - 8, y + 2, 6, h - 4, 2);
        ctx.fill();

        // Wide timer bar along bottom of paddle
        if (wideTimer > 0) {
          const ratio = Math.min(1, wideTimer / 10.5);
          ctx.fillStyle = 'rgba(20, 42, 28, 0.55)';
          ctx.fillRect(paddleX + 10, y + h - 2.5, paddleW - 20, 2);
          ctx.fillStyle = '#fff5c2';
          ctx.fillRect(paddleX + 10, y + h - 2.5, (paddleW - 20) * ratio, 2);
        }
        ctx.restore();
      };

      const drawBalls = () => {
        const hot = combo >= 4;
        balls.forEach((b) => {
          // Glowing motion trail
          for (let i = 0; i < b.trail.length; i++) {
            const pt = b.trail[i];
            const ratio = (i + 1) / (b.trail.length + 1);
            ctx.save();
            ctx.globalAlpha = ratio * 0.42;
            ctx.fillStyle = hot ? '#ff9f68' : '#ffd166';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, b.r * (0.35 + 0.58 * ratio), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Outer soft glow
          ctx.save();
          const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r * 2.3);
          glow.addColorStop(0, hot ? 'rgba(255, 174, 112, 0.72)' : 'rgba(255, 224, 130, 0.62)');
          glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 2.3, 0, Math.PI * 2);
          ctx.fill();

          // Core ball
          ctx.fillStyle = hot ? '#ffcf8f' : '#ffe082';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();

          // Specular dot
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x - 1.8, b.y - 1.8, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      };

      reset();
      lastTime = performance.now();
      const loop = (now) => {
        const dt = Math.min((now - lastTime) / 1000, 0.04);
        lastTime = now;
        elapsed += dt;

        if (!api.isFocused()) keys.clear();
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (paddleGlow > 0) paddleGlow = Math.max(0, paddleGlow - dt * 2.4);
        if (paddleSquash > 0) paddleSquash = Math.max(0, paddleSquash - dt * 5.5);

        bricks.forEach((b) => {
          if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6);
        });

        if (state === 'play') {
          if (keys.has('ArrowLeft') || keys.has('KeyA')) paddleX -= 310 * dt;
          if (keys.has('ArrowRight') || keys.has('KeyD')) paddleX += 310 * dt;
          paddleX = Math.max(0, Math.min(canvas.width - paddleW, paddleX));

          if (wideTimer > 0) {
            wideTimer -= dt;
            if (wideTimer <= 0) {
              wideTimer = 0;
              const center = paddleX + paddleW / 2;
              paddleW = basePW;
              paddleX = Math.max(0, Math.min(canvas.width - paddleW, center - paddleW / 2));
            }
          }

          if (serving && balls[0]) {
            balls[0].x = paddleX + paddleW / 2;
            balls[0].y = paddleY - balls[0].r - 2;
            balls[0].trail = [];
          } else {
            for (let bi = balls.length - 1; bi >= 0; bi--) {
              const ball = balls[bi];
              ball.trail.push({ x: ball.x, y: ball.y });
              if (ball.trail.length > 10) ball.trail.shift();

              ball.x += ball.vx * dt;
              ball.y += ball.vy * dt;

              // Walls
              if (ball.x - ball.r < 0) {
                ball.x = ball.r;
                ball.vx = Math.abs(ball.vx);
              }
              if (ball.x + ball.r > canvas.width) {
                ball.x = canvas.width - ball.r;
                ball.vx = -Math.abs(ball.vx);
              }
              if (ball.y - ball.r < 0) {
                ball.y = ball.r;
                ball.vy = Math.abs(ball.vy);
              }

              // Paddle bounce
              if (
                ball.vy > 0 &&
                ball.y + ball.r >= paddleY &&
                ball.y - ball.r <= paddleY + 12 &&
                ball.x + ball.r >= paddleX &&
                ball.x - ball.r <= paddleX + paddleW
              ) {
                const hit = Math.max(-0.92, Math.min(0.92, (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2)));
                const speed = Math.max(242, Math.min(340, Math.hypot(ball.vx, ball.vy)));
                const angle = hit * 1.02;
                ball.vx = Math.sin(angle) * speed;
                ball.vy = -Math.max(130, Math.cos(angle) * speed);
                ball.y = paddleY - ball.r;
                paddleSquash = 1;
                paddleGlow = Math.max(paddleGlow, 0.7);
                combo = 0;
              }

              // Brick collisions (proper X/Y overlap resolution)
              for (const b of bricks) {
                if (!b.alive) continue;
                const nearestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
                const nearestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
                const dx = ball.x - nearestX;
                const dy = ball.y - nearestY;
                if (dx * dx + dy * dy <= ball.r * ball.r) {
                  const overlapLeft = ball.x + ball.r - b.x;
                  const overlapRight = b.x + b.w - (ball.x - ball.r);
                  const overlapTop = ball.y + ball.r - b.y;
                  const overlapBottom = b.y + b.h - (ball.y - ball.r);
                  const minX = Math.min(overlapLeft, overlapRight);
                  const minY = Math.min(overlapTop, overlapBottom);
                  if (minX < minY) ball.vx = -ball.vx;
                  else ball.vy = -ball.vy;

                  // Avoid near-horizontal stalls
                  if (Math.abs(ball.vy) < 90) {
                    ball.vy = ball.vy >= 0 ? 110 : -110;
                  }

                  b.hp--;
                  b.hitFlash = 1;
                  combo++;
                  const mult = 1 + Math.min(4, Math.floor((combo - 1) / 2));

                  if (b.hp <= 0) {
                    b.alive = false;
                    const pts = 10 * mult * (b.maxHp === 2 ? 2 : 1);
                    score += pts;
                    if (score > bestAtStart) newBest = true;
                    shatterBrick(b, true);
                    maybeDropPowerUp(b);
                    shakeTimer = Math.max(shakeTimer, b.maxHp === 2 ? 0.14 : 0.08);
                    popups.push({
                      x: b.x + b.w / 2,
                      y: b.y + b.h / 2,
                      text: mult > 1 ? `+${pts} ×${mult}` : `+${pts}`,
                      color: mult >= 3 ? '#ffd166' : '#fff3de',
                      font: mult >= 2 ? 'bold 12px system-ui' : 'bold 11px system-ui',
                      life: 0.65,
                      maxLife: 0.65,
                      vy: -34
                    });
                  } else {
                    score += 5;
                    if (score > bestAtStart) newBest = true;
                    shatterBrick(b, false);
                  }
                  updateHud();
                  break;
                }
              }

              // Fell off bottom
              if (ball.y - ball.r > canvas.height + 12) {
                balls.splice(bi, 1);
              }
            }

            if (balls.length === 0) {
              lives--;
              updateHud();
              shakeTimer = 0.24;
              if (lives <= 0) {
                state = 'over';
              } else {
                paddleW = basePW;
                wideTimer = 0;
                resetServeBall();
              }
            }
          }

          // Update power-ups
          for (let i = powerUps.length - 1; i >= 0; i--) {
            const p = powerUps[i];
            p.y += p.vy * dt;
            if (p.y + 8 >= paddleY && p.y - 8 <= paddleY + 12 && p.x + 12 >= paddleX && p.x - 12 <= paddleX + paddleW) {
              applyPowerUp(p);
              powerUps.splice(i, 1);
              continue;
            }
            if (p.y > canvas.height + 20) powerUps.splice(i, 1);
          }

          // Check level cleared
          if (bricks.every((b) => !b.alive)) {
            const bonusPts = 100 * (levelIdx + 1);
            score += bonusPts;
            if (score > bestAtStart) newBest = true;
            updateHud();
            powerUps = [];
            if (levelIdx + 1 < LEVELS.length) {
              state = 'next';
              transitionTimer = 1.45;
              popups.push({
                x: canvas.width / 2,
                y: canvas.height / 2 - 4,
                text: `CLEAR! +${bonusPts}`,
                color: '#ffe066',
                font: 'bold 18px system-ui',
                life: 1.35,
                maxLife: 1.35,
                vy: -20
              });
            } else {
              state = 'win';
            }
          }
        } else if (state === 'next') {
          transitionTimer -= dt;
          if (transitionTimer <= 0) {
            startLevel(levelIdx + 1);
          }
        }

        // Draw frame
        ctx.save();
        if (shakeTimer > 0) {
          const mag = 4.5 * (shakeTimer / 0.24);
          ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
        }

        drawBackground();
        drawBricks();
        drawPowerUps();
        drawPaddle();
        drawBalls();
        updateAndDrawParticles(ctx, particles, dt);
        updateAndDrawPopups(ctx, popups, dt);

        // Live combo badge inside canvas top-right
        const mult = combo >= 2 ? 1 + Math.min(4, Math.floor((combo - 1) / 2)) : 1;
        if (state === 'play' && mult > 1) {
          ctx.save();
          ctx.fillStyle = 'rgba(240, 169, 114, 0.24)';
          drawRoundRect(ctx, canvas.width - 66, 8, 56, 20, 10);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
          ctx.lineWidth = 1;
          drawRoundRect(ctx, canvas.width - 66, 8, 56, 20, 10);
          ctx.stroke();
          ctx.fillStyle = '#ffe082';
          ctx.font = 'bold 11px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`×${mult} HIT`, canvas.width - 38, 18.5);
          ctx.restore();
        }

        // Serving hint
        if (state === 'play' && serving) {
          ctx.save();
          ctx.font = '600 12px system-ui';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255, 244, 224, 0.72)';
          ctx.fillText('Click or Space to launch', canvas.width / 2, canvas.height - 62);
          ctx.restore();
        }

        if (state === 'next') {
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 280,
            cardH: 108,
            title: `Level ${levelIdx + 1} Cleared!`,
            titleColor: '#ffe8a8',
            stats: `Next: ${LEVELS[levelIdx + 1].name}`,
            hint: `Bonus +${100 * (levelIdx + 1)} pts`,
            backdrop: 'rgba(15, 18, 28, 0.42)',
            borderColor: 'rgba(255, 209, 102, 0.65)'
          });
        } else if (state === 'win') {
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 280,
            cardH: 146,
            title: 'All 3 Levels Cleared!',
            titleColor: '#fff0b8',
            badge: newBest ? '★ NEW BEST' : '🏆 VICTORY',
            stats: `Final Score: ${score}  ·  Best: ${getBestScore('brick')}`,
            hint: 'Click, Space, or Restart to play again',
            backdrop: 'rgba(15, 18, 28, 0.64)',
            borderColor: 'rgba(140, 212, 160, 0.7)'
          });
        } else if (state === 'over') {
          drawOverlayPanel(ctx, canvas.width, canvas.height, {
            cardW: 244,
            cardH: 138,
            title: 'Game Over',
            titleColor: '#fff0d8',
            badge: newBest && score > 0 ? '★ NEW BEST' : undefined,
            stats: `Score: ${score}  ·  Lvl ${levelIdx + 1}/3  ·  Best: ${getBestScore('brick')}`,
            hint: 'Click, Space, or Restart to retry',
            backdrop: 'rgba(15, 18, 28, 0.68)',
            borderColor: newBest ? 'rgba(255, 209, 102, 0.72)' : 'rgba(240, 169, 114, 0.45)'
          });
        }

        ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);

      return {
        destroy() {
          cancelAnimationFrame(rafId);
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('keyup', onKeyUp);
          canvas.removeEventListener('mousemove', onMove);
          canvas.removeEventListener('mousedown', onMouseDown);
          restartBtn.removeEventListener('click', reset);
        }
      };
    }
  };
}
