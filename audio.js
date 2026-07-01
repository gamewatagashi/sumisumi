/**
 * audio.js
 * Web Audio APIで音楽の周波数帯エネルギーを取得する薄いラッパー。
 * audioReactive: false の場合は常に 0 を返すダミー実装として振る舞う。
 */
class AudioAnalyzer {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.data = null;
    this.enabled = false;
    this.sourceEl = null;
  }

  async loadFile(file) {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.data = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.sourceEl) {
      this.sourceEl.pause();
      this.sourceEl = null;
    }
    const url = URL.createObjectURL(file);
    const audioEl = new Audio(url);
    audioEl.loop = true;
    const src = this.ctx.createMediaElementSource(audioEl);
    src.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.sourceEl = audioEl;
    return audioEl;
  }

  play() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.sourceEl) this.sourceEl.play();
  }

  pause() {
    if (this.sourceEl) this.sourceEl.pause();
  }

  // band: 'bass' | 'mid' | 'treble' -> 0.0〜1.0程度の正規化エネルギー
  get(band) {
    if (!this.enabled || !this.analyser) return 0;
    this.analyser.getByteFrequencyData(this.data);
    const n = this.data.length;
    let lo, hi;
    if (band === 'bass') { lo = 0; hi = Math.floor(n * 0.1); }
    else if (band === 'treble') { lo = Math.floor(n * 0.5); hi = n; }
    else { lo = Math.floor(n * 0.1); hi = Math.floor(n * 0.5); } // mid既定

    let sum = 0;
    for (let i = lo; i < hi; i++) sum += this.data[i];
    const avg = sum / (hi - lo || 1);
    return Math.min(1, avg / 180);
  }
}
