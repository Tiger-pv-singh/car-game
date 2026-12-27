/**
 * ChillOS draggable, focus-stacking window manager with desktop icons,
 * taskbar tabs, mood-synced wallpaper, and live clock.
 */
export class DesktopOS {
  constructor({ lighting, audio, apps, onPhotosChanged }) {
    this.lighting = lighting;
    this.audio = audio;
    this.apps = apps; // array of { id, title, icon, width, height, mount(bodyEl, api) }
    this.onPhotosChanged = onPhotosChanged;

    this.root = document.getElementById('laptop-os');
    this.wallpaperEl = document.getElementById('os-wallpaper');
    this.iconLayer = document.getElementById('os-desktop-icons');
    this.winLayer = document.getElementById('os-window-layer');
    this.tabsEl = document.getElementById('os-taskbar-tabs');
    this.clockEl = document.getElementById('os-clock');
    this.moodLabelEl = document.getElementById('os-mood-label');
    this.muteBtn = document.getElementById('os-mute-btn');
    this.startBtn = document.getElementById('os-start-btn');
    this.exitBtn = document.getElementById('os-exit-btn');

    this.windows = new Map(); // id -> { el, tabEl, minimized, app, instance, z }
    this.topZ = 20;
    this.focusedId = null;
    this.visible = false;
    this.clockOffsetSec = 0;
    this.onExitRequest = null;

    this._startMenuEl = null;
    this._buildDesktopIcons();
    this._buildStartMenu();
    this._bindTaskbar();

    this.lighting.onMoodChange(() => this.syncMood());
    this.audio.onChange(() => this.syncAudioIcon());

    this._clockTimer = setInterval(() => {
      this.clockOffsetSec += 1;
      this.syncClock();
    }, 1000);

    this.syncMood();
    this.syncAudioIcon();
    this.syncClock();
  }

  _buildDesktopIcons() {
    this.iconLayer.innerHTML = '';
    this.apps.forEach((app) => {
      const btn = document.createElement('button');
      btn.className = 'os-desktop-icon';
      btn.innerHTML = `
        <span class="os-icon-glyph">${app.icon}</span>
        <span class="os-icon-label">${app.title}</span>
      `;
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.openApp(app.id);
      });
      this.iconLayer.appendChild(btn);
    });
  }

  _buildStartMenu() {
    const menu = document.createElement('div');
    menu.className = 'os-start-menu hidden';
    const header = document.createElement('div');
    header.className = 'os-start-header';
    header.textContent = '✿ ChillOS Apps';
    menu.appendChild(header);

    this.apps.forEach((app) => {
      const item = document.createElement('button');
      item.className = 'os-start-item';
      item.innerHTML = `<span>${app.icon}</span><span>${app.title}</span>`;
      item.addEventListener('click', () => {
        this.audio.playClick();
        this.openApp(app.id);
        menu.classList.add('hidden');
      });
      menu.appendChild(item);
    });

    const sep = document.createElement('div');
    sep.className = 'os-start-sep';
    menu.appendChild(sep);

    const leave = document.createElement('button');
    leave.className = 'os-start-item os-start-leave';
    leave.innerHTML = `<span>↩</span><span>Stand Up (Back to Room)</span>`;
    leave.addEventListener('click', () => {
      menu.classList.add('hidden');
      if (this.onExitRequest) this.onExitRequest();
    });
    menu.appendChild(leave);

    this.root.appendChild(menu);
    this._startMenuEl = menu;
  }

  _bindTaskbar() {
    this.startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.playClick();
      this._startMenuEl.classList.toggle('hidden');
    });
    this.exitBtn.addEventListener('click', () => {
      this.audio.playClick();
      if (this.onExitRequest) this.onExitRequest();
    });
    this.muteBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.toggleMute();
    });
    this.root.addEventListener('mousedown', () => {
      if (this._startMenuEl && !this._startMenuEl.classList.contains('hidden')) {
        this._startMenuEl.classList.add('hidden');
      }
    });
    this._startMenuEl.addEventListener('mousedown', (e) => e.stopPropagation());
  }

  syncMood() {
    const preset = this.lighting.getPreset();
    if (this.wallpaperEl) this.wallpaperEl.style.background = preset.wallpaper;
    if (this.moodLabelEl) this.moodLabelEl.textContent = preset.label;
    this.syncClock();
  }

  syncClock() {
    if (this.clockEl) this.clockEl.textContent = this.lighting.getMoodTimeString(this.clockOffsetSec);
  }

  syncAudioIcon() {
    if (this.muteBtn) this.muteBtn.textContent = this.audio.muted ? '🔇' : '🔊';
  }

  show() {
    this.visible = true;
    this.syncMood();
    this.syncAudioIcon();
    this.syncClock();

    // Open Gallery & Sound Mixer softly the very first time so the desktop feels lively
    if (this.windows.size === 0) {
      this.openApp('lofi', { x: 140, y: 42 });
      this.openApp('gallery', { x: 260, y: 82 });
    } else {
      // Notify gallery to refresh any newly snapped photos
      const g = this.windows.get('gallery');
      if (g && g.instance && g.instance.refresh) g.instance.refresh();
    }
  }

  hide() {
    this.visible = false;
    if (this._startMenuEl) this._startMenuEl.classList.add('hidden');
    this.windows.forEach((win) => {
      if (win.instance && win.instance.onHide) win.instance.onHide();
    });
  }

  isAppFocused(appId) {
    if (!this.visible) return false;
    const win = this.windows.get(appId);
    return !!(win && !win.minimized && this.focusedId === appId);
  }

  notifyPhotosChanged() {
    const g = this.windows.get('gallery');
    if (g && g.instance && g.instance.refresh) g.instance.refresh();
  }

  openApp(appId, initPos = null) {
    const app = this.apps.find((a) => a.id === appId);
    if (!app) return;

    const existing = this.windows.get(appId);
    if (existing) {
      existing.minimized = false;
      existing.el.classList.remove('hidden');
      this.focusWindow(appId);
      if (existing.instance && existing.instance.refresh) existing.instance.refresh();
      return;
    }

    const winEl = document.createElement('div');
    winEl.className = 'os-window';
    const maxW = Math.min(app.width || 560, Math.max(320, window.innerWidth - 48));
    const maxH = Math.min(app.height || 420, Math.max(260, window.innerHeight - 96));
    winEl.style.width = `${maxW}px`;
    winEl.style.height = `${maxH}px`;

    const offset = (this.windows.size % 5) * 28;
    const left = initPos ? initPos.x : Math.min(window.innerWidth - maxW - 24, 150 + offset);
    const top = initPos ? initPos.y : Math.min(window.innerHeight - maxH - 72, 38 + offset);
    winEl.style.left = `${Math.max(16, left)}px`;
    winEl.style.top = `${Math.max(16, top)}px`;

    winEl.innerHTML = `
      <div class="os-win-titlebar">
        <span class="os-win-title"><span>${app.icon}</span> ${app.title}</span>
        <div class="os-win-controls">
          <button class="os-win-btn os-btn-min" title="Minimize">–</button>
          <button class="os-win-btn os-btn-close" title="Close">✕</button>
        </div>
      </div>
      <div class="os-win-body"></div>
    `;

    const titlebar = winEl.querySelector('.os-win-titlebar');
    const body = winEl.querySelector('.os-win-body');

    // Drag logic clamped inside viewport
    titlebar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      this.focusWindow(appId);
      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = winEl.offsetLeft;
      const origTop = winEl.offsetTop;
      titlebar.setPointerCapture(e.pointerId);

      const onMove = (mv) => {
        const nx = Math.max(0, Math.min(window.innerWidth - 120, origLeft + (mv.clientX - startX)));
        const ny = Math.max(0, Math.min(window.innerHeight - 90, origTop + (mv.clientY - startY)));
        winEl.style.left = `${nx}px`;
        winEl.style.top = `${ny}px`;
      };
      const onUp = () => {
        titlebar.removeEventListener('pointermove', onMove);
        titlebar.removeEventListener('pointerup', onUp);
      };
      titlebar.addEventListener('pointermove', onMove);
      titlebar.addEventListener('pointerup', onUp);
    });

    winEl.addEventListener('mousedown', () => this.focusWindow(appId));

    winEl.querySelector('.os-btn-min').addEventListener('click', () => {
      this.audio.playClick();
      this.minimizeWindow(appId);
    });
    winEl.querySelector('.os-btn-close').addEventListener('click', () => {
      this.audio.playClick();
      this.closeWindow(appId);
    });

    // Taskbar tab
    const tabEl = document.createElement('button');
    tabEl.className = 'os-task-tab';
    tabEl.innerHTML = `<span>${app.icon}</span><span class="os-tab-text">${app.title}</span>`;
    tabEl.addEventListener('click', () => {
      this.audio.playClick();
      const w = this.windows.get(appId);
      if (!w) return;
      if (w.minimized) {
        w.minimized = false;
        w.el.classList.remove('hidden');
        this.focusWindow(appId);
      } else if (this.focusedId === appId) {
        this.minimizeWindow(appId);
      } else {
        this.focusWindow(appId);
      }
    });
    this.tabsEl.appendChild(tabEl);
    this.winLayer.appendChild(winEl);

    const api = {
      isFocused: () => this.isAppFocused(appId),
      onPhotosChanged: () => {
        if (this.onPhotosChanged) this.onPhotosChanged();
      }
    };
    const instance = app.mount(body, api) || {};

    this.windows.set(appId, { el: winEl, tabEl, minimized: false, app, instance });
    this.focusWindow(appId);
  }

  focusWindow(appId) {
    this.topZ += 1;
    this.focusedId = appId;
    this.windows.forEach((win, id) => {
      const isTarget = id === appId;
      if (isTarget) win.el.style.zIndex = String(this.topZ);
      win.el.classList.toggle('focused', isTarget);
      win.tabEl.classList.toggle('active', isTarget && !win.minimized);
    });
  }

  minimizeWindow(appId) {
    const win = this.windows.get(appId);
    if (!win) return;
    win.minimized = true;
    win.el.classList.add('hidden');
    win.tabEl.classList.remove('active');
    if (this.focusedId === appId) this.focusedId = null;
    if (win.instance && win.instance.onHide) win.instance.onHide();
  }

  closeWindow(appId) {
    const win = this.windows.get(appId);
    if (!win) return;
    if (win.instance && win.instance.destroy) win.instance.destroy();
    win.el.remove();
    win.tabEl.remove();
    this.windows.delete(appId);
    if (this.focusedId === appId) this.focusedId = null;
  }

  dispose() {
    clearInterval(this._clockTimer);
    this.windows.forEach((win) => {
      if (win.instance && win.instance.destroy) win.instance.destroy();
    });
  }
}
