/*
 * Animated ASCII Portrait Engine
 * Integrated with Type Garden.
 * Based on Animated ASCII Portrait (MIT License, Copyright (c) 2026 Animated ASCII Portrait contributors).
 */

const RAMP = '  .:-~=+*?!7%8@0';
const BG_RAMP = ' .,:;~-';
const SCRAMBLE = '!<>-_\\/[]{}=+*^?#%@$&01';
const FONT = "'Courier New', ui-monospace, Menlo, monospace";
const CHAR_ASPECT = 0.6;
const CHAR_SIZE = 9.5;
const REVEAL_SECONDS = 3.4;

export const DEFAULT_PORTRAIT_SETTINGS = {
  eyes: [],
  face: { x: 0.5, y: 0.42, w: 0.18, h: 0.28 },
  wind: { x: 1, y: -0.2 },
  body: [],
  hand: [],
  fingers: []
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOut(x) {
  return 1 - Math.pow(1 - clamp(x, 0, 1), 3);
}

function hash(a, b, c = 0) {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return [220, 220, 220];
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (clean.length !== 6) return [220, 220, 220];
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [220, 220, 220];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function blinkAmount(t) {
  const period = 4.2;
  const n = Math.floor(t / period);
  const local = t - n * period - hash(n, 3) * 1.5;
  const one = (x) => (x > 0 && x < 0.22 ? Math.sin((x / 0.22) * Math.PI) : 0);
  return Math.max(one(local), hash(n, 9) > 0.7 ? one(local - 0.3) : 0);
}

export class AsciiPortraitEngine {
  constructor() {
    this.image = null;
    this.imageSrc = '';
    this.settings = structuredClone(DEFAULT_PORTRAIT_SETTINGS);
    this.inkMode = 'auto'; // 'auto' | 'dark' | 'paper'
    this.theme = 'dark';
    this.debug = false;

    this.cells = [];
    this.grid = [];
    this.eyes = [];
    this.cols = 0;
    this.rows = 0;
    this.cellW = 0;
    this.cellH = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.viewport = { w: 0, h: 0, dpr: 1 };
    this.stage = { x: 0, y: 0, w: 0, h: 0 };
    this.bg = { cols: 0, rows: 0, w: 0, h: 0, skip: null };
    this.mouseRadius = 160;

    this.startTime = performance.now();
    this.mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
    this.gaze = { x: 0, y: 0 };
    this.ripples = [];
    this.dust = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.2 + Math.random() * 0.8,
      p: Math.random() * 6.28
    }));

    this.calib = null;
    this.reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.layerCanvas = document.createElement('canvas');
    this.lctx = this.layerCanvas.getContext('2d');
    this.bloomCanvas = document.createElement('canvas');
    this.bctx = this.bloomCanvas.getContext('2d');
    this.grainPattern = null;
    this.buildGrainPattern();
  }

  buildGrainPattern() {
    const gCan = document.createElement('canvas');
    gCan.width = gCan.height = 160;
    const g = gCan.getContext('2d');
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.grainPattern = this.lctx.createPattern(gCan, 'repeat');
  }

  hasImage() {
    return Boolean(this.image);
  }

  setInkMode(mode) {
    if (mode === 'auto' || mode === 'dark' || mode === 'paper') {
      this.inkMode = mode;
    }
  }

  setImage(img, src, newSettings = null, { replayReveal = true } = {}) {
    this.image = img;
    this.imageSrc = src || '';
    const merged = {
      ...structuredClone(DEFAULT_PORTRAIT_SETTINGS),
      ...(newSettings || {})
    };
    if (!merged.face) merged.face = { ...DEFAULT_PORTRAIT_SETTINGS.face };
    if (!merged.wind) merged.wind = { ...DEFAULT_PORTRAIT_SETTINGS.wind };
    if (!Array.isArray(merged.eyes)) merged.eyes = [];
    if (!Array.isArray(merged.body)) merged.body = [];
    if (!Array.isArray(merged.hand)) merged.hand = [];
    if (!Array.isArray(merged.fingers)) merged.fingers = [];

    this.settings = merged;
    this.calib = null;
    this.ripples = [];
    if (replayReveal) {
      this.startTime = performance.now();
    }
  }

  clearImage() {
    this.image = null;
    this.imageSrc = '';
    this.cells = [];
    this.grid = [];
    this.eyes = [];
    this.calib = null;
    this.ripples = [];
  }

  replay() {
    this.startTime = performance.now();
    this.ripples = [];
  }

  setPointer(x, y, active) {
    if (active) {
      if (!this.mouse.active && this.mouse.presence < 0.05) {
        this.mouse.sx = x;
        this.mouse.sy = y;
      }
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.active = true;
    } else {
      this.mouse.active = false;
    }
  }

  addRipple(x, y, nowMs = performance.now()) {
    this.setPointer(x, y, true);
    this.ripples.push({ x, y, t: (nowMs - this.startTime) / 1000 });
  }

  startCalibration() {
    if (!this.image) return false;
    this.calib = { pts: [], done: false };
    this.startTime = performance.now() - 60000;
    return true;
  }

  cancelCalibration() {
    this.calib = null;
  }

  handleCalibrationClick(x, y) {
    if (!this.calib || this.calib.done || !this.image) return null;
    const fx = (x - this.offsetX) / (this.cols * this.cellW || 1);
    const fy = (y - this.offsetY) / (this.rows * this.cellH || 1);
    this.calib.pts.push([fx, fy]);

    const n = this.calib.pts.length;
    if (n < 3) {
      return { step: n, done: false };
    }

    const [[lx, ly], [rx, ry], [, chinY]] = this.calib.pts;
    const dx = Math.max(0.04, Math.abs(rx - lx));
    const eyeY = (ly + ry) / 2;
    const aspect = this.image.width / Math.max(1, this.image.height);
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const ew = r3(dx * 0.45);
    const eh = r3(dx * 0.45 * aspect * 0.42);
    const eyesSet = [
      { x: r3(lx), y: r3(ly), w: ew, h: eh },
      { x: r3(rx), y: r3(ry), w: ew, h: eh }
    ];
    const faceSet = {
      x: r3((lx + rx) / 2),
      y: r3(eyeY + (chinY - eyeY) * 0.25),
      w: r3(dx),
      h: r3(Math.max(0.1, (chinY - eyeY) * 0.83))
    };

    this.settings = {
      ...this.settings,
      eyes: eyesSet,
      face: faceSet
    };
    this.calib = { pts: this.calib.pts, done: true };
    this.buildEyes();

    const code = JSON.stringify({ eyes: eyesSet, face: faceSet }, null, 2);
    return {
      step: 3,
      done: true,
      settings: { eyes: eyesSet, face: faceSet },
      jsonSnippet: code
    };
  }

  build(width, height, stageRect = null, dpr = 1, palette = null) {
    this.viewport = { w: width, h: height, dpr };
    const rect = stageRect || {
      x: 0,
      y: Math.min(64, height * 0.08),
      w: width,
      h: height * 0.64
    };
    this.stage = rect;

    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));
    if (this.layerCanvas.width !== pw || this.layerCanvas.height !== ph) {
      this.layerCanvas.width = pw;
      this.layerCanvas.height = ph;
    }

    if (!this.image) {
      this.cells = [];
      this.grid = [];
      this.eyes = [];
      return;
    }

    const imgAspect = this.image.width / Math.max(1, this.image.height);
    const maxH = rect.h * 1.02;
    const maxW = rect.w * 0.88;
    const portraitH = Math.min(maxH, maxW / imgAspect);
    const scaleFactor = Math.max(0.75, Math.min(1.4, rect.h / 520));
    const targetCharSize = CHAR_SIZE * scaleFactor;

    this.rows = clamp(Math.round(portraitH / targetCharSize), 38, 125);
    this.cols = Math.max(12, Math.round((this.rows * imgAspect) / CHAR_ASPECT));
    this.cellH = portraitH / this.rows;
    this.cellW = this.cellH * CHAR_ASPECT;
    this.offsetX = rect.x + (rect.w - this.cols * this.cellW) / 2;
    this.offsetY = rect.y + Math.max(0, (rect.h - this.rows * this.cellH) * 0.46);
    this.mouseRadius = Math.max(95, rect.h * 0.24);

    const { cols, rows, cellW, cellH, offsetX, offsetY } = this;

    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(this.image, 0, 0, cols, rows);
    const px = octx.getImageData(0, 0, cols, rows).data;

    const lumAt = (c, r) => {
      const j = (clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)) * 4;
      return (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
    };

    const localMean = (c, r) => {
      let sum = 0;
      let n = 0;
      for (let y = r - 2; y <= r + 2; y++) {
        for (let x = c - 4; x <= c + 4; x++) {
          sum += lumAt(x, y);
          n++;
        }
      }
      return sum / n;
    };

    const isBackdrop = (c, r) => {
      const j = (r * cols + c) * 4;
      if (px[j + 3] < 200) return true;
      const sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
      return lumAt(c, r) > 0.8 && sat < 30;
    };

    const bgMask = new Uint8Array(cols * rows);
    const stack = [];
    for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
    for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);
    while (stack.length) {
      const r = stack.pop();
      const c = stack.pop();
      if (c < 0 || r < 0 || c >= cols || r >= rows || bgMask[r * cols + c] || !isBackdrop(c, r)) {
        continue;
      }
      bgMask[r * cols + c] = 1;
      stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
    }

    const bgAt = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c]);

    const hand = this.settings.hand && this.settings.hand.length > 2 ? this.settings.hand : null;
    const fingers = (this.settings.fingers || []).map((line) => line.map(([x, y]) => [x * cols, y * rows]));

    const distToLine = (c, r, pts) => {
      let best = 1e9;
      let bestU = 0;
      let total = 0;
      let run = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      }
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1];
        const [bx, by] = pts[i];
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy;
        const len = Math.sqrt(len2);
        const k = clamp(((c - ax) * dx + (r - ay) * dy) / (len2 || 1), 0, 1);
        const d = Math.hypot((ax + dx * k - c) * CHAR_ASPECT, ay + dy * k - r);
        if (d < best) {
          best = d;
          bestU = (run + k * len) / (total || 1);
        }
        run += len;
      }
      return [best, bestU];
    };

    const face = this.settings.face || { x: 0.5, y: 0.35, w: 0.22, h: 0.28 };
    const fcx = face.x * cols;
    const fcy = face.y * rows;
    this.cells = [];
    this.grid = Array.from({ length: rows }, () => new Array(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) {
          continue;
        }
        const R = px[i];
        const G = px[i + 1];
        const B = px[i + 2];
        const base = lumAt(c, r);
        const detail = base - localMean(c, r);
        const inHand = hand && pointInPoly(c / cols, r / rows, hand);
        const lum = clamp(base + detail * 1.6, 0, 1);

        const cell = { c, r, R, G, B, lum };
        const fd = Math.hypot((c - fcx) / (face.w * cols || 1), (r - fcy) / (face.h * rows || 1));
        const onBody = (this.settings.body || []).some((poly) => pointInPoly(c / cols, r / rows, poly));
        cell.hair =
          fd > 1 && lum < 0.33 && !onBody
            ? clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - face.h * rows, rows * 0.7, r)
            : 0;
        cell.body = r / rows;
        cell.delay = 0.25 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.55;
        cell.seed = hash(r, c, 7);

        if (inHand && fingers.length) {
          let d1 = 1e9;
          let d2 = 1e9;
          let best = -1;
          let along = 0;
          fingers.forEach((line, fi) => {
            const [d, u] = distToLine(c, r, line);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              best = fi;
              along = u;
            } else if (d < d2) {
              d2 = d;
            }
          });
          if (d1 < 2.2) {
            cell.finger = best;
            cell.along = along;
            cell.crease = d2 - d1 < 0.6;
            cell.core = d1 < 0.7;
          }
        }

        if (cell.hair) {
          const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
          cell.sPhase = hash(strand, 1) * 6.283;
          cell.sSpeed = 0.6 + hash(strand, 2) * 0.8;
          cell.strand = strand;
          cell.windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
        }

        this.cells.push(cell);
        this.grid[r][c] = cell;
      }
    }

    // Fallback if flood fill stripped almost everything (e.g. bright white graphic on white background)
    if (this.cells.length < 16) {
      this.cells = [];
      this.grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          if (px[i + 3] < 40) continue;
          const lum = clamp(lumAt(c, r) + (lumAt(c, r) - localMean(c, r)) * 1.4, 0, 1);
          const cell = {
            c,
            r,
            R: px[i],
            G: px[i + 1],
            B: px[i + 2],
            lum,
            hair: 0,
            body: r / rows,
            delay: 0.2 + hash(c, r) * 0.8,
            seed: hash(r, c, 7)
          };
          this.cells.push(cell);
          this.grid[r][c] = cell;
        }
      }
    }

    // Backdrop grid covering the whole viewport
    this.bg.h = Math.max(12, cellH * 2);
    this.bg.w = this.bg.h * CHAR_ASPECT;
    this.bg.cols = Math.ceil(width / this.bg.w);
    this.bg.rows = Math.ceil(height / this.bg.h);
    this.bg.skip = new Uint8Array(this.bg.cols * this.bg.rows);
    for (let r = 0; r < this.bg.rows; r++) {
      for (let c = 0; c < this.bg.cols; c++) {
        const gc = Math.floor(((c + 0.5) * this.bg.w - offsetX) / (cellW || 1));
        const gr = Math.floor(((r + 0.5) * this.bg.h - offsetY) / (cellH || 1));
        if (this.grid[gr] && this.grid[gr][gc]) {
          this.bg.skip[r * this.bg.cols + c] = 1;
        }
      }
    }

    if (this.cells.length > 0) {
      const sorted = this.cells.map((k) => k.lum).sort((a, b) => a - b);
      const lo = sorted[Math.floor(sorted.length * 0.03)] || 0;
      const hi = sorted[Math.floor(sorted.length * 0.97)] || 1;
      for (const k of this.cells) {
        if (!k.hand) k.lum = clamp((k.lum - lo) / (hi - lo || 1), 0, 1);
      }
    }

    const FEATHER = Math.max(2, Math.round(48 / (cellH || 10)));
    const dist = new Float32Array(cols * rows).fill(FEATHER);
    const queue = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (bgMask[i]) {
          dist[i] = 0;
          queue.push(i);
        } else {
          const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
          if (edge < FEATHER) {
            dist[i] = edge;
            queue.push(i);
          }
        }
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const c = i % cols;
      const r = (i / cols) | 0;
      const d = dist[i] + 1;
      if (d >= FEATHER) continue;
      for (const j of [
        c > 0 ? i - 1 : -1,
        c < cols - 1 ? i + 1 : -1,
        r > 0 ? i - cols : -1,
        r < rows - 1 ? i + cols : -1
      ]) {
        if (j >= 0 && dist[j] > d) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }
    for (const k of this.cells) {
      const f = smooth(0, FEATHER, dist[k.r * cols + k.c]);
      k.fade = f;
      if (k.hair) {
        const loose = f < 0.9;
        const active = hash(k.strand, 4) > 0.75 || (loose && hash(k.strand, 5) > 0.4);
        k.sAmp = active ? (0.6 + hash(k.strand, 3) * 0.9) * (0.3 + 0.7 * k.windSide) : 0.08;
      }
    }

    this.addFlyaways(cols, rows);
    this.applyTheme(palette);
    this.buildEyes();
  }

  addFlyaways(cols, rows) {
    const SUB = 4;
    const w = cols * SUB;
    const h = rows * SUB;
    const hi = document.createElement('canvas');
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext('2d', { willReadFrequently: true });
    hctx.drawImage(this.image, 0, 0, w, h);
    const d = hctx.getImageData(0, 0, w, h).data;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < 0.8) {
        dark[i] = 1;
      }
    }
    const face = this.settings.face || { x: 0.5 };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (this.grid[r][c]) continue;
        let touching = false;
        for (let y = r - 1; y <= r + 1 && !touching; y++) {
          for (let x = c - 1; x <= c + 1; x++) {
            if (this.grid[y]?.[x]) {
              touching = true;
              break;
            }
          }
        }
        if (touching) continue;

        let n = 0;
        let R = 0;
        let G = 0;
        let B = 0;
        for (let y = r * SUB; y < (r + 1) * SUB; y++) {
          for (let x = c * SUB; x < (c + 1) * SUB; x++) {
            const i = y * w + x;
            if (dark[i]) {
              n++;
              R += d[i * 4];
              G += d[i * 4 + 1];
              B += d[i * 4 + 2];
            }
          }
        }
        const cover = n / (SUB * SUB);
        if (cover < 0.06 || cover > 0.55) continue;

        let m = 0;
        let sx = 0;
        let sy = 0;
        let sxx = 0;
        let syy = 0;
        let sxy = 0;
        for (let y = (r - 1) * SUB; y < (r + 2) * SUB; y++) {
          for (let x = (c - 1) * SUB; x < (c + 2) * SUB; x++) {
            if (x < 0 || y < 0 || x >= w || y >= h || !dark[y * w + x]) continue;
            const X = x * CHAR_ASPECT;
            const Y = y;
            m++;
            sx += X;
            sy += Y;
            sxx += X * X;
            syy += Y * Y;
            sxy += X * Y;
          }
        }
        if (!m) continue;
        const mx = sx / m;
        const my = sy / m;
        const cxx = sxx / m - mx * mx;
        const cyy = syy / m - my * my;
        const cxy = sxy / m - mx * my;
        const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        const spread = Math.sqrt((cxx - cyy) ** 2 + 4 * cxy * cxy) / (cxx + cyy + 1e-6);
        let ch = '~';
        if (spread > 0.35) {
          const a = ((angle % Math.PI) + Math.PI) % Math.PI;
          ch =
            a < Math.PI / 8 || a > (7 * Math.PI) / 8
              ? '-'
              : a < (3 * Math.PI) / 8
                ? '\\'
                : a < (5 * Math.PI) / 8
                  ? '|'
                  : '/';
        }
        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        this.cells.push({
          c,
          r,
          R: R / n,
          G: G / n,
          B: B / n,
          lum: 0.3,
          wisp: ch,
          fade: clamp(cover * 2.2, 0.25, 0.85),
          hair: 1,
          strand,
          body: r / rows,
          sPhase: hash(strand, 1) * 6.283,
          sSpeed: 0.6 + hash(strand, 2) * 0.8,
          sAmp: (0.7 + hash(strand, 3) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          delay: 0.25 + (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.55,
          seed: hash(r, c, 7)
        });
      }
    }
  }

  applyTheme(palette = null) {
    const resolvedTheme =
      this.inkMode === 'auto' ? (palette?.isLight ? 'paper' : 'dark') : this.inkMode;
    this.theme = resolvedTheme;

    for (const cell of this.cells) {
      const { lum, R, G, B } = cell;
      const n = clamp(((resolvedTheme === 'dark' ? lum : 1 - lum) - 0.04) / 0.92, 0, 1);
      const ink = (0.2 + 0.8 * Math.pow(n, 0.85)) * (0.45 + 0.55 * cell.fade);
      cell.ink = ink;
      cell.ch = cell.wisp || RAMP[clamp(Math.round(ink * (RAMP.length - 1)), 0, RAMP.length - 1)];

      const grey = (R + G + B) / 3;
      const sat = 1.35;
      let r = grey + (R - grey) * sat;
      let g = grey + (G - grey) * sat;
      let b = grey + (B - grey) * sat;
      const m = Math.max(r, g, b, 1);
      const value = resolvedTheme === 'dark' ? 120 + ink * 135 : 110 - ink * 100;
      r = clamp((r / m) * value, 0, 255) | 0;
      g = clamp((g / m) * value, 0, 255) | 0;
      b = clamp((b / m) * value, 0, 255) | 0;
      cell.color = `rgb(${r},${g},${b})`;
    }
  }

  buildEyes() {
    const { cols, rows, grid } = this;
    this.eyes = (this.settings.eyes || []).map((e) => {
      const cx = e.x * cols;
      const cy = e.y * rows;
      const rx = Math.max(1, (e.w * cols) / 2);
      const ry = Math.max((e.h * rows) / 2, 1.5);
      const list = [];
      for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          const cell = grid[r] && grid[r][c];
          if (!cell) continue;
          const u = (c - cx) / rx;
          const v = (r - cy) / ry;
          if (u * u + v * v <= 1) {
            cell.eye = { u, v };
            list.push(cell);
          }
        }
      }
      const lid = grid[Math.round(cy - ry - 1.5)]?.[Math.round(cx)] || list[0];
      if (lid) {
        for (const cell of list) cell.eye.lid = lid;
      }
      return { cells: list, cx, cy, rx, ry };
    });
  }

  render(targetCtx, width, height, nowMs, palette, options = {}) {
    if (!this.cells.length) return;
    const {
      fixedTimeSec = null,
      showBackdrop = true,
      showLens = true,
      introZoomScale = 0.55
    } = options;

    const dpr = this.viewport.dpr || 1;
    const t = fixedTimeSec !== null ? fixedTimeSec : (nowMs - this.startTime) / 1000;
    const motion = this.calib && !this.calib.done ? 0 : this.reduceMotion ? 0.2 : 1;
    const dark = this.theme === 'dark';

    // Keep mouse smooth
    this.mouse.sx += (this.mouse.x - this.mouse.sx) * 0.14;
    this.mouse.sy += (this.mouse.y - this.mouse.sy) * 0.14;
    this.mouse.presence += ((this.mouse.active ? 1 : 0) - this.mouse.presence) * 0.06;

    if (showBackdrop) {
      this.drawBackdrop(targetCtx, width, height, t, motion, dark, palette);
    }

    // Render portrait onto isolated high-DPI layer so bloom and bottom feather never affect the botanical name
    const lctx = this.lctx;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, this.layerCanvas.width, this.layerCanvas.height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { cols, rows, cellW, cellH, offsetX, offsetY, stage } = this;
    const face = this.settings.face || { x: 0.5, y: 0.35 };
    const eyeY = this.eyes.length ? this.eyes[0].cy / rows : face.y;
    const intro = easeOut(t / (REVEAL_SECONDS + 1.4));
    const fx = offsetX + face.x * cols * cellW;
    const fy = offsetY + (eyeY + (face.y - eyeY) * intro) * rows * cellH;
    const zoom =
      (1 + (1 - intro) * introZoomScale * motion) *
      (1 + motion * 0.04 * smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
    const driftX = Math.sin(t * 0.21) * 7 * motion;
    const driftY = Math.cos(t * 0.17) * 4.5 * motion;
    const breathe = Math.sin(t * 1.25) * motion;

    lctx.save();
    lctx.translate(fx + driftX, fy + driftY);
    lctx.scale(zoom, zoom);
    lctx.translate(-fx, -fy);

    const toWorld = (sx, sy) => [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy];
    const [mx, my] = toWorld(this.mouse.sx, this.mouse.sy);
    const R = this.mouseRadius / zoom;
    const pres = this.mouse.presence;

    if (pres > 0.01) {
      const spot = lctx.createRadialGradient(mx, my, 0, mx, my, R * 1.3);
      spot.addColorStop(0, dark ? `rgba(255,255,255,${0.11 * pres})` : `rgba(255,255,255,${0.42 * pres})`);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = spot;
      lctx.fillRect(mx - R * 1.3, my - R * 1.3, R * 2.6, R * 2.6);
    }

    const eyeMidX = offsetX + (this.eyes.length ? this.eyes.reduce((s, e) => s + e.cx, 0) / this.eyes.length : 0) * cellW;
    const eyeMidY = offsetY + (this.eyes.length ? this.eyes[0].cy : 0) * cellH;
    const wanderX = Math.sin(t * 0.4) * 0.4;
    const wanderY = Math.sin(t * 0.3) * 0.2;
    const targetX = wanderX + (clamp((mx - eyeMidX) / 300, -1, 1) - wanderX) * pres;
    const targetY = wanderY + (clamp((my - eyeMidY) / 300, -1, 1) - wanderY) * pres;
    this.gaze.x += (targetX - this.gaze.x) * 0.08;
    this.gaze.y += (targetY - this.gaze.y) * 0.08;

    const blink = blinkAmount(t);
    const wind = this.settings.wind || { x: 1, y: 0 };
    const chestX = offsetX + cols * cellW * 0.5;

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      if (t - this.ripples[i].t > 2.5) this.ripples.splice(i, 1);
    }
    const rippleWorld = this.ripples.map((rp) => {
      const [x, y] = toWorld(rp.x, rp.y);
      return { x, y, age: t - rp.t };
    });

    lctx.font = `bold ${cellH * 1.1}px ${FONT}`;
    lctx.textBaseline = 'top';
    let lastStyle = '';
    const glowing = [];

    for (const cell of this.cells) {
      const p = (t - cell.delay) / 0.7;
      if (p <= 0) continue;
      let ch = cell.ch;
      let color = cell.color;
      let alpha = cell.fade;
      if (p < 1) {
        alpha *= p;
        ch = SCRAMBLE[Math.floor(t * 30 + cell.seed * 100) % SCRAMBLE.length];
      }

      let x = offsetX + cell.c * cellW;
      let y = offsetY + cell.r * cellH;
      let glow = 0;

      const lower = smooth(0.45, 1, cell.body);
      y -= breathe * 3.0 * lower;
      x += (x - chestX) * 0.006 * breathe * lower + Math.sin(t * 0.55) * 1.5 * lower * motion;

      if (cell.hair) {
        const w = cell.hair * motion * cell.sAmp;
        const sp = cell.sSpeed;
        const ph = cell.sPhase;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph - cell.r * 0.09), 2);
        const flutter = Math.sin(t * sp * 3.1 + cell.r * 0.35 + ph * 2) * 0.25;
        x += (wind.x * gust * 2.4 + flutter) * w * cellW;
        y += wind.y * gust * 2.4 * w * cellH * 0.6;
      }

      if (cell.finger !== undefined && p >= 1) {
        if (cell.crease) {
          ch = ':';
          alpha *= 0.5;
        } else {
          if (cell.core) ch = '@';
          const wave = (t * 0.7 - cell.finger * 0.18) % 2.5;
          const glint = 1 - Math.abs(wave * 1.6 - cell.along) * 4;
          glow = Math.max(glow, cell.core ? 0.25 : 0.1, glint > 0 ? glint * 0.9 : 0);
        }
      }

      if (cell.eye && p >= 1 && cell.eye.lid) {
        const src = this.grid[cell.r - Math.round(this.gaze.y)]?.[cell.c - Math.round(this.gaze.x * 2)];
        if (src && src.eye && Math.abs(cell.eye.u) < 0.85) {
          ch = src.ch;
          color = src.color;
        }
        const lidLine = -1 + 2.2 * blink;
        if (cell.eye.v < lidLine - 0.35) {
          ch = cell.eye.lid.ch;
          color = cell.eye.lid.color;
        } else if (cell.eye.v < lidLine + 0.35 && blink > 0.05) {
          ch = '-';
          color = dark ? '#2a2a2a' : '#111';
        }
      }

      if (pres > 0.01) {
        const dx = x - mx;
        const dy = y - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = Math.pow(1 - d2 / (R * R), 2) * pres;
          const wave = Math.sin(d * 0.09 - t * 6);
          const push = wave * f * 4.5 * motion;
          x += (dx / d) * push;
          y += (dy / d) * push;
          glow = Math.max(glow, wave) * f * 0.6;
        }
      }

      for (const rp of rippleWorld) {
        const radius = rp.age * 420;
        const rdx = x - rp.x;
        const rdy = y - rp.y;
        const rd = Math.hypot(rdx, rdy);
        const band = 1 - Math.abs(rd - radius) / 50;
        if (band > 0) {
          const k = band * band * (1 - rp.age / 2.5);
          x += (rdx / (rd || 1)) * k * 10;
          y += (rdy / (rd || 1)) * k * 10;
          glow = Math.max(glow, k);
        }
      }

      if (p >= 1 && hash(cell.c, cell.r, Math.floor(t * 4)) > 0.996) {
        glow = Math.max(glow, 0.6);
      }

      if (ch === ' ') continue;
      if (color + alpha !== lastStyle) {
        lctx.fillStyle = color;
        lctx.globalAlpha = alpha;
        lastStyle = color + alpha;
      }
      lctx.fillText(ch, x, y);
      if (glow > 0.03) glowing.push(ch, x, y, glow * cell.fade);
    }

    lctx.fillStyle = dark ? '#ffffff' : '#000000';
    for (let i = 0; i < glowing.length; i += 4) {
      lctx.globalAlpha = Math.min(1, glowing[i + 3] * 0.8);
      lctx.fillText(glowing[i], glowing[i + 1], glowing[i + 2]);
    }
    lctx.globalAlpha = 1;

    if (this.debug) {
      lctx.globalAlpha = 0.42;
      lctx.drawImage(this.image, offsetX, offsetY, cols * cellW, rows * cellH);
      lctx.globalAlpha = 1;
      lctx.strokeStyle = '#4ade80';
      lctx.lineWidth = 1.5;
      const f = this.settings.face || {};
      lctx.beginPath();
      lctx.ellipse(
        offsetX + f.x * cols * cellW,
        offsetY + f.y * rows * cellH,
        f.w * cols * cellW,
        f.h * rows * cellH,
        0,
        0,
        Math.PI * 2
      );
      for (const e of this.eyes) {
        lctx.moveTo(offsetX + (e.cx + e.rx) * cellW, offsetY + e.cy * cellH);
        lctx.ellipse(offsetX + e.cx * cellW, offsetY + e.cy * cellH, e.rx * cellW, e.ry * cellH, 0, 0, Math.PI * 2);
      }
      for (const poly of this.settings.body || []) {
        poly.forEach(([hx, hy], idx) =>
          lctx[idx ? 'lineTo' : 'moveTo'](offsetX + hx * cols * cellW, offsetY + hy * rows * cellH)
        );
        lctx.closePath();
      }
      for (const line of this.settings.fingers || []) {
        line.forEach(([hx, hy], idx) =>
          lctx[idx ? 'lineTo' : 'moveTo'](offsetX + hx * cols * cellW, offsetY + hy * rows * cellH)
        );
      }
      if (this.settings.hand && this.settings.hand.length) {
        this.settings.hand.forEach(([hx, hy], idx) =>
          lctx[idx ? 'lineTo' : 'moveTo'](offsetX + hx * cols * cellW, offsetY + hy * rows * cellH)
        );
        lctx.closePath();
      }
      lctx.stroke();
    }

    lctx.restore();

    if (dark) {
      this.drawBloom(lctx, width, height);
    }

    // Softly dissolve bottom edge of portrait area so it never overlaps harshly onto the name below
    const fadeStart = stage.y + stage.h * 0.88;
    const fadeEnd = Math.min(height, stage.y + stage.h + 30);
    if (fadeEnd > fadeStart) {
      lctx.save();
      lctx.globalCompositeOperation = 'destination-out';
      const fadeGrad = lctx.createLinearGradient(0, fadeStart, 0, fadeEnd);
      fadeGrad.addColorStop(0, 'rgba(0,0,0,0)');
      fadeGrad.addColorStop(1, 'rgba(0,0,0,1)');
      lctx.fillStyle = fadeGrad;
      lctx.fillRect(0, fadeStart, width, height - fadeStart);
      lctx.restore();
    }

    targetCtx.save();
    targetCtx.globalAlpha = smooth(0, 0.9, t);
    targetCtx.drawImage(this.layerCanvas, 0, 0, width, height);
    targetCtx.restore();

    if (showLens) {
      this.drawLens(targetCtx, width, height, dark);
    }
  }

  drawBackdrop(ctx, width, height, t, motion, dark, palette) {
    const [tr, tg, tb] = hexToRgb(palette?.text || (dark ? '#d4d4d8' : '#3f3f46'));
    ctx.save();
    ctx.font = `${this.bg.h * 0.95}px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = `rgb(${tr},${tg},${tb})`;
    const tm = t * motion;
    const fade = smooth(0, 1.4, t);

    for (let r = 0; r < this.bg.rows; r++) {
      for (let c = 0; c < this.bg.cols; c++) {
        if (this.bg.skip && this.bg.skip[r * this.bg.cols + c]) continue;
        const n =
          Math.sin(c * 0.09 + tm * 0.35) +
          Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) +
          Math.sin((c + r) * 0.05 + tm * 0.2);
        const v = (n + 3) / 6;
        const u = c / (this.bg.cols || 1);
        const w = r / (this.bg.rows || 1);
        const beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
        const level = v * (0.35 + beam * 0.9);
        if (level < 0.26) continue;
        ctx.globalAlpha = fade * clamp((level - 0.26) * (dark ? 0.55 : 0.4), 0, 0.3);
        ctx.fillText(
          BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)],
          c * this.bg.w,
          r * this.bg.h
        );
      }
    }

    ctx.fillStyle = `rgba(${tr},${tg},${tb},${dark ? 0.26 : 0.16})`;
    ctx.globalAlpha = 1;
    for (const d of this.dust) {
      const x = ((d.x + t * 0.004 * d.s) % 1) * width;
      const y = ((d.y - t * 0.006 * d.s + 1) % 1) * height + Math.sin(t * 0.5 + d.p) * 8;
      ctx.fillRect(x, y, d.s * 1.8, d.s * 1.8);
    }
    ctx.restore();
  }

  drawBloom(lctx, width, height) {
    const bw = Math.max(1, Math.ceil(width / 3));
    const bh = Math.max(1, Math.ceil(height / 3));
    if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
      this.bloomCanvas.width = bw;
      this.bloomCanvas.height = bh;
    }
    this.bctx.clearRect(0, 0, bw, bh);
    this.bctx.drawImage(this.layerCanvas, 0, 0, bw, bh);

    lctx.save();
    lctx.globalCompositeOperation = 'lighter';
    lctx.globalAlpha = 0.55;
    if ('filter' in lctx) {
      lctx.filter = 'blur(5px)';
    }
    lctx.drawImage(this.bloomCanvas, 0, 0, width, height);
    lctx.restore();
  }

  drawLens(ctx, width, height, dark) {
    const cx = width / 2;
    const cy = height * 0.42;
    const vig = ctx.createRadialGradient(cx, cy, height * 0.38, cx, cy, Math.max(width, height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, dark ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.14)');
    ctx.save();
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    if (this.grainPattern) {
      ctx.globalAlpha = dark ? 0.04 : 0.045;
      ctx.globalCompositeOperation = 'overlay';
      ctx.translate(Math.random() * 160, Math.random() * 160);
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(-160, -160, width + 160, height + 160);
    }
    ctx.restore();
  }
}
