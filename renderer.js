/**
 * renderer.js
 * 水墨画・鳥獣戯画・大和絵のスタイルパレットに応じてCanvasに描画するエンジン。
 * すべて手続き型(ルールベース)の描画で、画像生成AIは使用していない。
 *
 * 新しいスタイルを追加する場合:
 *   PALETTES に新しいキーを追加し、drawBackground / strokeColor 等の分岐を増やす。
 * 新しいモチーフを追加する場合:
 *   ELEMENT_DRAWERS にキーを追加する(rabbit, frog, bird, kasumi, reed が既存例)。
 */

const PALETTES = {
  sumie: {
    paper: '#f2ece0',
    ink: '#232320',
    inkLight: 'rgba(35,35,32,0.35)',
    accent: '#a13d2f',
    grain: 'rgba(90,80,60,0.05)'
  },
  yamatoe: {
    paper: '#f0e6cf',
    ink: '#2b2620',
    inkLight: 'rgba(43,38,32,0.4)',
    ultramarine: '#33526f',
    malachite: '#4a6b4f',
    vermillion: '#a13d2f',
    gold: '#c9a227',
    grain: 'rgba(120,95,40,0.06)'
  }
};

// ---------- 紙のテクスチャ(オフスクリーンで一度だけ生成し使い回す) ----------
function buildPaperTexture(w, h, palette) {
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const c = off.getContext('2d');
  c.fillStyle = palette.paper;
  c.fillRect(0, 0, w, h);
  const dots = Math.floor((w * h) / 900);
  for (let i = 0; i < dots; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const r = Math.random() * 1.4 + 0.2;
    c.fillStyle = palette.grain;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // 淡い繊維状の筋
  for (let i = 0; i < 60; i++) {
    c.strokeStyle = palette.grain;
    c.lineWidth = Math.random() * 0.8;
    c.beginPath();
    const x = Math.random() * w, y = Math.random() * h;
    c.moveTo(x, y);
    c.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40);
    c.stroke();
  }
  return off;
}

// ---------- 筆致ストローク ----------
// points: [[x,y], ...] 0-1正規化座標。wobble: 揺らぎの強さ。seed: 要素固有の揺らぎ位相。
function brushStroke(ctx, points, opts) {
  const { color, width = 3, wobble = 0.004, seed = 0, time = 0, w, h, taper = true } = opts;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const jitter = (i, axis) =>
    Math.sin(time * 0.6 + seed + i * 1.7 + axis) * wobble;

  // にじみ表現: 太さの違う複数レイヤーを重ねる
  const layers = [
    { wMul: 1.6, alpha: 0.10 },
    { wMul: 1.15, alpha: 0.22 },
    { wMul: 0.75, alpha: 0.85 }
  ];

  for (const layer of layers) {
    ctx.globalAlpha = layer.alpha;
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = (p[0] + jitter(i, 0)) * w;
      const y = (p[1] + jitter(i, 10)) * h;
      const lw = width * layer.wMul * (taper ? (0.5 + 0.5 * Math.sin((i / (points.length - 1)) * Math.PI)) : 1);
      ctx.lineWidth = Math.max(0.6, lw);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function filledBlob(ctx, points, opts) {
  const { color, seed = 0, time = 0, w, h, wobble = 0.003 } = opts;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = (p[0] + Math.sin(time * 0.5 + seed + i) * wobble) * w;
    const y = (p[1] + Math.cos(time * 0.5 + seed + i) * wobble) * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------- モチーフ描画 ----------

function drawRabbit(ctx, el, t, w, h, palette, audio) {
  const speed = 2.2 * (el.audioReactive ? 1 + audio.get(el.audioReactive.band) * 1.5 : 1);
  const hop = Math.abs(Math.sin(t * speed));
  const cx = el.position.x, cy = el.position.y - hop * 0.05;
  const s = el.scale || 0.09;
  const ink = palette.ink;

  // 体
  brushStroke(ctx, [
    [cx - s, cy + s * 0.3], [cx - s * 0.6, cy - s * 0.5],
    [cx + s * 0.4, cy - s * 0.6], [cx + s, cy + s * 0.1],
    [cx + s * 0.5, cy + s * 0.6], [cx - s * 0.6, cy + s * 0.55], [cx - s, cy + s * 0.3]
  ], { color: ink, width: 3.2, seed: el._seed, time: t, w, h });

  // 耳(跳ねるたびに少し揺れる)
  const earSway = Math.sin(t * speed * 2) * 0.02;
  brushStroke(ctx, [
    [cx - s * 0.3, cy - s * 0.5], [cx - s * 0.4 + earSway, cy - s * 1.6]
  ], { color: ink, width: 2.4, seed: el._seed + 1, time: t, w, h, taper: true });
  brushStroke(ctx, [
    [cx, cy - s * 0.55], [cx - s * 0.05 + earSway, cy - s * 1.7]
  ], { color: ink, width: 2.4, seed: el._seed + 2, time: t, w, h, taper: true });

  // 後脚(跳躍のポーズ)
  const legExt = hop;
  brushStroke(ctx, [
    [cx - s * 0.6, cy + s * 0.5], [cx - s * 1.1 - legExt * s * 0.5, cy + s * 0.9]
  ], { color: ink, width: 2.6, seed: el._seed + 3, time: t, w, h });

  // 尻尾
  filledBlob(ctx, [
    [cx + s * 0.9, cy + s * 0.15], [cx + s * 1.05, cy + s * 0.05],
    [cx + s * 1.0, cy + s * 0.25]
  ], { color: ink, seed: el._seed + 4, time: t, w, h });
}

function drawFrog(ctx, el, t, w, h, palette, audio) {
  const speed = 1.6 * (el.audioReactive ? 1 + audio.get(el.audioReactive.band) * 1.5 : 1);
  const jump = Math.max(0, Math.sin(t * speed));
  const cx = el.position.x, cy = el.position.y - jump * 0.04;
  const s = el.scale || 0.075;
  const ink = palette.ink;

  brushStroke(ctx, [
    [cx - s, cy], [cx - s * 0.5, cy - s * 0.7], [cx + s * 0.5, cy - s * 0.7],
    [cx + s, cy], [cx + s * 0.5, cy + s * 0.4], [cx - s * 0.5, cy + s * 0.4], [cx - s, cy]
  ], { color: ink, width: 2.8, seed: el._seed, time: t, w, h });

  // 目
  filledBlob(ctx, [[cx - s * 0.35, cy - s * 0.7], [cx - s * 0.2, cy - s * 0.9], [cx - s * 0.1, cy - s * 0.68]],
    { color: ink, seed: el._seed + 1, time: t, w, h });
  filledBlob(ctx, [[cx + s * 0.1, cy - s * 0.68], [cx + s * 0.2, cy - s * 0.9], [cx + s * 0.35, cy - s * 0.7]],
    { color: ink, seed: el._seed + 2, time: t, w, h });

  // 脚(ジャンプで伸びる)
  const legStretch = jump * s * 0.9;
  brushStroke(ctx, [[cx - s * 0.7, cy + s * 0.3], [cx - s * 1.3 - legStretch, cy + s * 0.5]],
    { color: ink, width: 2.2, seed: el._seed + 3, time: t, w, h });
  brushStroke(ctx, [[cx + s * 0.7, cy + s * 0.3], [cx + s * 1.3 + legStretch, cy + s * 0.5]],
    { color: ink, width: 2.2, seed: el._seed + 4, time: t, w, h });
}

function drawBird(ctx, el, t, w, h, palette, audio) {
  const speed = el.speed || 0.03;
  const audioBoost = el.audioReactive ? audio.get(el.audioReactive.band) * 0.02 : 0;
  const prog = ((t * speed + (el._seed % 1)) % 1.4) - 0.2;
  const cx = prog;
  const cy = el.position.y + Math.sin(t * 2 + el._seed) * 0.015;
  const flap = Math.sin(t * 8 + el._seed) * 0.03 + audioBoost;
  const s = el.scale || 0.05;
  const color = palette.ink || palette.ink;

  brushStroke(ctx, [[cx - s, cy + flap], [cx, cy - s * 0.3], [cx + s, cy + flap]],
    { color, width: 2.2, seed: el._seed, time: t, w, h, taper: false });
  brushStroke(ctx, [[cx - s * 0.15, cy - s * 0.25], [cx + s * 0.15, cy - s * 0.1]],
    { color, width: 2, seed: el._seed + 1, time: t, w, h, taper: false });
}

function drawKasumi(ctx, el, t, w, h, palette) {
  const y = el.position.y;
  const speed = el.speed || 0.015;
  const drift = (t * speed) % 1;
  const isGold = palette.gold && (el.tone !== 'ink');
  const color = isGold ? palette.gold : palette.inkLight;

  ctx.save();
  ctx.globalAlpha = isGold ? 0.55 : 0.5;
  ctx.fillStyle = color;
  const bandH = h * (el.thickness || 0.14);
  const yy = y * h;
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, yy);
  const waves = 6;
  for (let i = 0; i <= waves; i++) {
    const x = -w * 0.2 + (w * 1.4) * (i / waves) + drift * w * 0.3;
    const wobble = Math.sin(i * 1.3 + t * 0.4) * bandH * 0.25;
    ctx.lineTo(x, yy + wobble);
  }
  for (let i = waves; i >= 0; i--) {
    const x = -w * 0.2 + (w * 1.4) * (i / waves) + drift * w * 0.3;
    const wobble = Math.sin(i * 1.3 + t * 0.4 + 1) * bandH * 0.25;
    ctx.lineTo(x, yy + bandH + wobble);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawReed(ctx, el, t, w, h, palette) {
  const cx = el.position.x, baseY = el.position.y;
  const s = el.scale || 0.18;
  const sway = Math.sin(t * 1.1 + el._seed) * 0.02;
  for (let i = 0; i < (el.count || 4); i++) {
    const ox = cx + (i - (el.count || 4) / 2) * 0.015;
    brushStroke(ctx, [
      [ox, baseY], [ox + sway * 0.5, baseY - s * 0.6], [ox + sway + (i % 2 ? 0.01 : -0.01), baseY - s]
    ], { color: palette.ink, width: 1.6, seed: el._seed + i, time: t, w, h, taper: true });
  }
}

const ELEMENT_DRAWERS = {
  rabbit: drawRabbit,
  frog: drawFrog,
  bird: drawBird,
  kasumi: drawKasumi,
  reed: drawReed
};

// ---------- 公開クラス ----------
class SumiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this._paperCache = null;
    this._paperKey = '';
  }

  drawBackground(palette) {
    const { width: w, height: h } = this.canvas;
    const key = palette.paper + w + h;
    if (this._paperKey !== key) {
      this._paperCache = buildPaperTexture(w, h, palette);
      this._paperKey = key;
    }
    this.ctx.drawImage(this._paperCache, 0, 0);
  }

  renderFrame(scene, t, audio) {
    const palette = PALETTES[scene.palette] || PALETTES.sumie;
    const { width: w, height: h } = this.canvas;
    this.drawBackground(palette);

    scene.elements.forEach((el, i) => {
      if (el._seed === undefined) el._seed = i * 3.1;
      const start = el.start || 0;
      if (t < start) return;
      const localT = t - start;
      const drawer = ELEMENT_DRAWERS[el.type];
      if (drawer) drawer(this.ctx, el, localT, w, h, palette, audio);
    });

    // 画面端に淡いビネット(掛け軸のような落ち着き)
    const g = this.ctx.createRadialGradient(w/2, h/2, h*0.3, w/2, h/2, h*0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(35,30,20,0.10)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, w, h);
  }
}
