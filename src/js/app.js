import { PALETTES, applyPaletteTokens } from './palettes.js';
import { MOTION_PRESETS } from './motion.js';
import { FLOWER_STYLES, buildCharBotanicals, renderGardenScene } from './botanical.js';
import {
  exportCanvasPNG,
  exportGardenSVG,
  generateGardenSVG,
  exportPosterFramesZip,
  exportPosterVideoLoop
} from './exporter.js';

const state = {
  mode: 'type', // 'type' | 'poster' | 'animations'
  palette: PALETTES[0],
  flowerStyle: FLOWER_STYLES[0].id,
  motion: MOTION_PRESETS[0],
  seedBase: 4219,
  items: [],
  witheringItems: [],
  particles: [],
  pointer: { x: 0.5, y: 0.5, active: false },
  butterfly: {
    active: true,
    x: 0.25,
    y: 0.36,
    vx: 0.04,
    vy: 0.015,
    angle: 0.2,
    alpha: 1,
    shooed: false
  },
  isExporting: false,
  animCards: []
};

// DOM Elements
const typeView = document.getElementById('type-view');
const posterView = document.getElementById('poster-view');
const animationsView = document.getElementById('animations-view');

const typeCanvas = document.getElementById('type-canvas');
const posterCanvas = document.getElementById('poster-canvas');
const typeCtx = typeCanvas.getContext('2d');
const posterCtx = posterCanvas.getContext('2d');

const modeTypeBtn = document.getElementById('mode-type-btn');
const modePosterBtn = document.getElementById('mode-poster-btn');
const modeAnimationsBtn = document.getElementById('mode-animations-btn');

const copyCodeBtn = document.getElementById('copy-code-btn');
const copyHintEl = document.getElementById('copy-hint');
const seedDemoBtn = document.getElementById('seed-demo-btn');

const typeFlowerBar = document.getElementById('type-flower-bar');
const posterFlowerGrid = document.getElementById('poster-flower-grid');
const typePaletteBar = document.getElementById('type-palette-bar');
const posterPaletteGrid = document.getElementById('poster-palette-grid');
const motionList = document.getElementById('motion-list');
const posterMeta = document.getElementById('poster-meta');
const posterWordsInput = document.getElementById('poster-words-input');
const posterRegrowBtn = document.getElementById('poster-regrow-btn');

const animationsGrid = document.getElementById('animations-grid');
const animationsBackBtn = document.getElementById('animations-back-btn');

const exportPngBtn = document.getElementById('export-png-btn');
const exportSvgBtn = document.getElementById('export-svg-btn');
const exportVideoBtn = document.getElementById('export-video-btn');
const exportZipBtn = document.getElementById('export-zip-btn');
const exportProgress = document.getElementById('export-progress');
const exportProgressFill = document.getElementById('export-progress-fill');
const exportProgressText = document.getElementById('export-progress-text');

const tapToTypeBtn = document.getElementById('tap-to-type-btn');
const mobileInput = document.getElementById('mobile-type-input');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
}

function getWord() {
  return state.items.map((it) => it.char).join('');
}

function setWord(word, immediate = false) {
  const clean = (word || '').toUpperCase().slice(0, 24);
  state.items = Array.from(clean).map((ch, idx) => {
    const item = buildCharBotanicals(ch, idx, state.seedBase);
    if (immediate) item.growth = 1;
    return item;
  });
  posterWordsInput.value = clean;
}

function appendChar(ch) {
  if (state.items.length >= 24) {
    showToast('Max 24 characters');
    return;
  }
  const upper = ch.toUpperCase();
  const item = buildCharBotanicals(upper, state.items.length, state.seedBase);
  state.items.push(item);
  posterWordsInput.value = getWord();

  if (!state.butterfly.active && Math.random() > 0.65) {
    state.butterfly.active = true;
    state.butterfly.shooed = false;
    state.butterfly.alpha = 1;
    state.butterfly.x = 0.12;
    state.butterfly.y = 0.34 + Math.random() * 0.15;
  }
}

function cutGarden() {
  if (state.items.length === 0) return;
  const w = typeCanvas.clientWidth || window.innerWidth;
  const h = typeCanvas.clientHeight || window.innerHeight;

  state.items.forEach((item) => {
    item.stems.forEach((stem) => {
      stem.cutProgress = Math.max(0.45, stem.cutProgress * 0.72);
      for (let k = 0; k < 2; k++) {
        state.particles.push({
          x: (item.lastX || w / 2) + (Math.random() - 0.5) * 60,
          y: h * 0.45 + (Math.random() - 0.5) * 60,
          vx: (Math.random() - 0.5) * 90,
          vy: -30 + Math.random() * 60,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          size: 4 + Math.random() * 4,
          color: Math.random() > 0.4 ? state.palette.flower : state.palette.stem,
          life: 1
        });
      }
    });
  });

  if (state.butterfly.active) {
    state.butterfly.shooed = true;
  }
}

function witherLastChar() {
  if (state.items.length === 0) return;
  const removed = state.items.pop();
  removed.wither = 0.05;
  state.witheringItems.push(removed);
  posterWordsInput.value = getWord();

  const w = typeCanvas.clientWidth || window.innerWidth;
  const h = typeCanvas.clientHeight || window.innerHeight;
  for (let k = 0; k < 8; k++) {
    state.particles.push({
      x: (removed.lastX || w / 2) + (Math.random() - 0.5) * 40,
      y: h * 0.48 + (Math.random() - 0.5) * 50,
      vx: (Math.random() - 0.5) * 60,
      vy: 15 + Math.random() * 45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 4,
      size: 3 + Math.random() * 4,
      color: state.palette.flower,
      life: 1
    });
  }
}

function clearGarden() {
  state.items = [];
  state.witheringItems = [];
  state.particles = [];
  posterWordsInput.value = '';
}

function regrowGarden() {
  state.seedBase = Math.floor(Math.random() * 100000) + 1;
  const current = getWord() || 'BLOOM';
  setWord(current, false);
  state.butterfly.active = true;
  state.butterfly.shooed = false;
  state.butterfly.alpha = 1;
}

function selectPalette(paletteId) {
  const found = PALETTES.find((p) => p.id === paletteId);
  if (!found) return;
  state.palette = found;
  applyPaletteTokens(found);
  renderPaletteControls();
}

function selectFlowerStyle(styleId) {
  const found = FLOWER_STYLES.find((f) => f.id === styleId);
  if (!found) return;
  state.flowerStyle = found.id;
  renderFlowerControls();
  showToast(`Flower: ${found.name}`);
}

function selectMotion(motionId) {
  const found = MOTION_PRESETS.find((m) => m.id === motionId);
  if (!found) return;
  state.motion = found;
  posterMeta.textContent = `1:1 · ${found.durationSec}s loop · 30 fps`;
  renderMotionControls();
}

function switchMode(mode) {
  state.mode = mode;
  document.body.classList.remove('mode-type', 'mode-poster', 'mode-animations');
  document.body.classList.add(`mode-${mode}`);

  typeView.classList.toggle('is-hidden', mode !== 'type');
  posterView.classList.toggle('is-hidden', mode !== 'poster');
  animationsView.classList.toggle('is-hidden', mode !== 'animations');

  const tabs = [
    [modeTypeBtn, 'type'],
    [modePosterBtn, 'poster'],
    [modeAnimationsBtn, 'animations']
  ];
  tabs.forEach(([btn, key]) => {
    const active = mode === key;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if ((mode === 'poster' || mode === 'animations') && state.items.length === 0) {
    setWord('BLOOM', true);
  }
  if (mode === 'type') resizeTypeCanvas();
}

function renderFlowerControls() {
  typeFlowerBar.innerHTML = '';
  FLOWER_STYLES.forEach((fl) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `flower-pill${fl.id === state.flowerStyle ? ' is-active' : ''}`;
    btn.textContent = fl.name;
    btn.addEventListener('click', () => selectFlowerStyle(fl.id));
    typeFlowerBar.appendChild(btn);
  });

  posterFlowerGrid.innerHTML = '';
  FLOWER_STYLES.forEach((fl) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `poster-flower-chip${fl.id === state.flowerStyle ? ' is-active' : ''}`;
    btn.textContent = fl.name;
    btn.addEventListener('click', () => selectFlowerStyle(fl.id));
    posterFlowerGrid.appendChild(btn);
  });
}

function renderPaletteControls() {
  typePaletteBar.innerHTML = '';
  PALETTES.forEach((pal) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${pal.id === state.palette.id ? ' is-active' : ''}`;
    btn.title = pal.name;
    btn.setAttribute('aria-label', pal.name);
    btn.style.backgroundColor = pal.bg;
    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.backgroundColor = pal.flower;
    btn.appendChild(dot);
    btn.addEventListener('click', () => selectPalette(pal.id));
    typePaletteBar.appendChild(btn);
  });

  posterPaletteGrid.innerHTML = '';
  PALETTES.forEach((pal) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `poster-palette-chip${pal.id === state.palette.id ? ' is-active' : ''}`;

    const swatch = document.createElement('span');
    swatch.className = 'swatch-btn';
    swatch.style.width = '16px';
    swatch.style.height = '16px';
    swatch.style.backgroundColor = pal.bg;
    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.width = '6px';
    dot.style.height = '6px';
    dot.style.backgroundColor = pal.flower;
    swatch.appendChild(dot);

    const label = document.createElement('span');
    label.textContent = pal.name;

    btn.appendChild(swatch);
    btn.appendChild(label);
    btn.addEventListener('click', () => selectPalette(pal.id));
    posterPaletteGrid.appendChild(btn);
  });
}

function renderMotionControls() {
  motionList.innerHTML = '';
  MOTION_PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `motion-item${preset.id === state.motion.id ? ' is-active' : ''}`;
    btn.innerHTML = `
      <span class="motion-name">${preset.name}</span>
      <span class="motion-desc">${preset.desc} · ${preset.durationSec}s</span>
    `;
    btn.addEventListener('click', () => selectMotion(preset.id));
    motionList.appendChild(btn);
  });
}

function renderAnimationsShowcase() {
  animationsGrid.innerHTML = '';
  state.animCards = [];
  MOTION_PRESETS.forEach((preset) => {
    const card = document.createElement('article');
    card.className = 'anim-card';

    const canvas = document.createElement('canvas');
    canvas.className = 'anim-canvas';
    canvas.width = 480;
    canvas.height = 360;

    const body = document.createElement('div');
    body.className = 'anim-card-body';

    const head = document.createElement('div');
    head.className = 'anim-card-head';
    head.innerHTML = `
      <span class="anim-card-title">${preset.name}</span>
      <span class="anim-card-badge">${preset.durationSec}s loop</span>
    `;

    const desc = document.createElement('p');
    desc.className = 'anim-card-desc';
    desc.textContent = preset.desc;

    const tryBtn = document.createElement('button');
    tryBtn.type = 'button';
    tryBtn.className = 'secondary-btn';
    tryBtn.textContent = 'Open in Poster Studio';
    tryBtn.addEventListener('click', () => {
      selectMotion(preset.id);
      switchMode('poster');
    });

    body.appendChild(head);
    body.appendChild(desc);
    body.appendChild(tryBtn);
    card.appendChild(canvas);
    card.appendChild(body);
    animationsGrid.appendChild(card);

    state.animCards.push({
      preset,
      ctx: canvas.getContext('2d'),
      width: 480,
      height: 360
    });
  });
}

function resizeTypeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  typeCanvas.width = Math.floor(w * dpr);
  typeCanvas.height = Math.floor(h * dpr);
  typeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Event Listeners
window.addEventListener('resize', resizeTypeCanvas);

modeTypeBtn.addEventListener('click', () => switchMode('type'));
modePosterBtn.addEventListener('click', () => switchMode('poster'));
modeAnimationsBtn.addEventListener('click', () => switchMode('animations'));
animationsBackBtn.addEventListener('click', () => switchMode('type'));

seedDemoBtn.addEventListener('click', () => {
  regrowGarden();
  showToast('Regrown garden');
});

posterRegrowBtn.addEventListener('click', () => {
  regrowGarden();
  showToast('Regrown poster garden');
});

posterWordsInput.addEventListener('input', (e) => {
  setWord(e.target.value, true);
});

copyCodeBtn.addEventListener('click', async () => {
  const svgCode = generateGardenSVG(1080, 1080, {
    items: state.items.map((it) => ({ ...it, growth: 1 })),
    palette: state.palette
  });
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(svgCode);
      copied = true;
    }
  } catch (_) {
    // Fallback below
  }
  if (!copied) {
    const ta = document.createElement('textarea');
    ta.value = svgCode;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      copied = true;
    } catch (_) {
      copied = false;
    }
    document.body.removeChild(ta);
  }
  if (copied) {
    copyCodeBtn.querySelector('.btn-label').textContent = 'Copied';
    copyHintEl.textContent = 'SVG artwork copied to clipboard';
    showToast('Copied SVG');
    setTimeout(() => {
      copyCodeBtn.querySelector('.btn-label').textContent = 'Copy SVG';
      copyHintEl.innerHTML = '<span class="credit-line">Type Garden Studio · Interactive Botanical Type</span>';
    }, 2400);
  } else {
    showToast('Copy unavailable in this browser');
  }
});

exportPngBtn.addEventListener('click', () => {
  exportCanvasPNG(typeCanvas, 'type-garden.png');
  showToast('Saved type-garden.png');
});

exportSvgBtn.addEventListener('click', () => {
  const w = typeCanvas.clientWidth || window.innerWidth;
  const h = typeCanvas.clientHeight || window.innerHeight;
  exportGardenSVG(w, h, { items: state.items, palette: state.palette }, 'type-garden.svg');
  showToast('Saved type-garden.svg');
});

function setExportBusy(busy, progress = 0, label = '') {
  state.isExporting = busy;
  exportVideoBtn.disabled = busy;
  exportZipBtn.disabled = busy;
  exportProgress.classList.toggle('is-hidden', !busy);
  exportProgressFill.style.width = `${Math.round(progress * 100)}%`;
  exportProgressText.textContent = label;
}

exportZipBtn.addEventListener('click', async () => {
  if (state.isExporting) return;
  try {
    setExportBusy(true, 0, 'Preparing frames…');
    await exportPosterFramesZip(state.items, state.palette, state.flowerStyle, state.motion, (p, text) => {
      setExportBusy(true, p, text);
    });
    showToast('Downloaded PNG frames (.zip)');
  } catch (err) {
    showToast(err.message || 'Export failed');
  } finally {
    setExportBusy(false);
  }
});

exportVideoBtn.addEventListener('click', async () => {
  if (state.isExporting) return;
  try {
    setExportBusy(true, 0, 'Recording 1080×1080 loop…');
    await exportPosterVideoLoop(state.items, state.palette, state.flowerStyle, state.motion, (p, text) => {
      setExportBusy(true, p, text);
    });
    showToast('Downloaded video loop');
  } catch (err) {
    showToast(err.message || 'Video export failed');
  } finally {
    setExportBusy(false);
  }
});

// Keyboard Typing in Type Mode
window.addEventListener('keydown', (e) => {
  if (state.mode !== 'type') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') && e.target !== mobileInput) {
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === ' ') {
    e.preventDefault();
    cutGarden();
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    witherLastChar();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    clearGarden();
  } else if (e.key.length === 1 && /^[a-zA-Z0-9\-.,!&?]$/.test(e.key)) {
    e.preventDefault();
    appendChar(e.key);
  }
});

// Mobile / Touch Input
tapToTypeBtn.addEventListener('click', () => mobileInput.focus());
typeCanvas.addEventListener('click', () => mobileInput.focus());
mobileInput.addEventListener('input', (e) => {
  const val = e.target.value;
  if (val) {
    for (const ch of val) {
      if (ch === ' ') cutGarden();
      else if (/^[a-zA-Z0-9\-.,!&?]$/.test(ch)) appendChar(ch);
    }
    e.target.value = '';
  }
});

typeCanvas.addEventListener('pointermove', (e) => {
  state.pointer.x = e.clientX / Math.max(1, window.innerWidth);
  state.pointer.y = e.clientY / Math.max(1, window.innerHeight);
  state.pointer.active = true;
});
typeCanvas.addEventListener('pointerleave', () => {
  state.pointer.active = false;
});

// Animation Loop
let lastTs = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  const timeSec = now / 1000;

  for (const item of state.items) {
    if (item.growth < 1) {
      item.growth = Math.min(1, item.growth + dt * 1.45);
    }
  }

  for (let i = state.witheringItems.length - 1; i >= 0; i--) {
    const w = state.witheringItems[i];
    w.wither += dt * 1.3;
    if (w.wither >= 1) {
      state.witheringItems.splice(i, 1);
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    pt.rot += pt.vrot * dt;
    pt.life -= dt * 0.9;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  if (state.butterfly.active) {
    const b = state.butterfly;
    if (b.shooed) {
      b.x += 0.35 * dt;
      b.y -= 0.28 * dt;
      b.alpha = Math.max(0, b.alpha - dt * 1.6);
      if (b.alpha <= 0) b.active = false;
    } else {
      b.x += Math.cos(timeSec * 0.9) * 0.045 * dt;
      b.y += Math.sin(timeSec * 1.7) * 0.035 * dt;
      b.angle = Math.sin(timeSec * 1.5) * 0.25;
    }
  }

  if (state.mode === 'type') {
    const w = typeCanvas.clientWidth || window.innerWidth;
    const h = typeCanvas.clientHeight || window.innerHeight;
    renderGardenScene(typeCtx, w, h, {
      items: state.items,
      witheringItems: state.witheringItems,
      particles: state.particles,
      palette: state.palette,
      flowerStyle: state.flowerStyle,
      time: timeSec,
      pointer: state.pointer,
      showCursor: true,
      butterfly: state.butterfly
    });
  } else if (state.mode === 'poster') {
    const loopDuration = state.motion.durationSec;
    const loopProgress = (timeSec % loopDuration) / loopDuration;
    renderGardenScene(posterCtx, 1080, 1080, {
      items: state.items.map((it) => ({ ...it, growth: 1 })),
      palette: state.palette,
      flowerStyle: state.flowerStyle,
      time: timeSec,
      motion: state.motion,
      loopProgress
    });
  } else if (state.mode === 'animations') {
    state.animCards.forEach((card) => {
      const loopDuration = card.preset.durationSec;
      const loopProgress = (timeSec % loopDuration) / loopDuration;
      renderGardenScene(card.ctx, card.width, card.height, {
        items: state.items.map((it) => ({ ...it, growth: 1 })),
        palette: state.palette,
        flowerStyle: state.flowerStyle,
        time: timeSec,
        motion: card.preset,
        loopProgress
      });
    });
  }

  requestAnimationFrame(tick);
}

// Initialize
applyPaletteTokens(state.palette);
renderFlowerControls();
renderPaletteControls();
renderMotionControls();
renderAnimationsShowcase();
setWord('BLOOM', false);
resizeTypeCanvas();
requestAnimationFrame(tick);
