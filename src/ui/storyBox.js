import { SPEAKERS } from '../core/story.js';

/**
 * Visual-novel style frosted Story & Narration Text Box with typewriter effect,
 * speaker badge, soft queue advancing, and optional Web Speech API voice narration.
 */
export class StoryBox {
  constructor(audio) {
    this.audio = audio;
    this.root = document.getElementById('story-box');
    this.iconEl = document.getElementById('story-icon');
    this.speakerEl = document.getElementById('story-speaker');
    this.textEl = document.getElementById('story-text');
    this.nextBtn = document.getElementById('story-next-btn');
    this.skipBtn = document.getElementById('story-skip-btn');
    this.voiceBtn = document.getElementById('story-voice-btn');
    this.queueCountEl = document.getElementById('story-queue-count');

    this.queue = [];
    this.current = null;
    this.fullText = '';
    this.shownChars = 0;
    this.typing = false;
    this.typeTimer = null;
    this.voiceEnabled = false;
    this.visible = false;

    this._bindEvents();
  }

  _bindEvents() {
    if (this.nextBtn) {
      this.nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.advance();
      });
    }
    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.clear();
      });
    }
    if (this.root) {
      this.root.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.advance();
      });
    }
    if (this.voiceBtn) {
      this.voiceBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleVoice();
      });
    }
  }

  toggleVoice() {
    this.voiceEnabled = !this.voiceEnabled;
    if (this.voiceBtn) {
      this.voiceBtn.textContent = this.voiceEnabled ? '🗣 Voice On' : '🗣 Voice Off';
      this.voiceBtn.classList.toggle('active', this.voiceEnabled);
    }
    if (!this.voiceEnabled) {
      this._stopSpeech();
    } else if (this.current) {
      this._speak(this.current.text);
    }
  }

  _speak(text) {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.94;
      utter.pitch = 1.02;
      utter.volume = 0.72;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore if speech synthesis is unavailable
    }
  }

  _stopSpeech() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }

  enqueue(lines) {
    const arr = Array.isArray(lines) ? lines : [lines];
    for (const line of arr) {
      if (line && line.text) this.queue.push(line);
    }
    if (!this.visible) {
      this._showNext();
    } else {
      this._updateQueueBadge();
    }
  }

  _updateQueueBadge() {
    if (!this.queueCountEl) return;
    if (this.queue.length > 0) {
      this.queueCountEl.textContent = `+${this.queue.length}`;
      this.queueCountEl.classList.remove('hidden');
    } else {
      this.queueCountEl.classList.add('hidden');
    }
  }

  _showNext() {
    if (this.queue.length === 0) {
      this.hide();
      return;
    }
    const line = this.queue.shift();
    this.current = line;
    const sp = SPEAKERS[line.speaker] || SPEAKERS.narrator;
    this.iconEl.textContent = sp.icon;
    this.speakerEl.textContent = sp.name;
    this.speakerEl.style.color = sp.tone;
    this.fullText = line.text;
    this.shownChars = 0;
    this.textEl.textContent = '';
    this.typing = true;
    this.visible = true;
    this.root.classList.remove('hidden');
    this._updateQueueBadge();
    this._speak(this.fullText);

    clearInterval(this.typeTimer);
    this.typeTimer = setInterval(() => {
      this.shownChars += 2;
      if (this.shownChars >= this.fullText.length) {
        this.shownChars = this.fullText.length;
        this.typing = false;
        clearInterval(this.typeTimer);
      }
      this.textEl.textContent = this.fullText.slice(0, this.shownChars);
      if (this.shownChars % 10 === 0 && this.audio && this.audio.playTextBlip) {
        this.audio.playTextBlip();
      }
    }, 24);
  }

  advance() {
    if (!this.visible) return false;
    if (this.typing) {
      clearInterval(this.typeTimer);
      this.typing = false;
      this.textEl.textContent = this.fullText;
      return true;
    }
    if (this.audio && this.audio.playClick) this.audio.playClick();
    this._showNext();
    return true;
  }

  hide() {
    clearInterval(this.typeTimer);
    this.typing = false;
    this.visible = false;
    this.current = null;
    this._stopSpeech();
    if (this.root) this.root.classList.add('hidden');
  }

  clear() {
    this.queue = [];
    this.hide();
  }
}
