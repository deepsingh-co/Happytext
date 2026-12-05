import { PALETTES, applyPaletteTokens } from './palettes.js';
import { MOTION_PRESETS } from './motion.js';
import { FLOWER_STYLES, buildCharBotanicals, renderGardenScene } from './botanical.js';
import {
  exportCanvasPNG,
  exportGardenSVG,
  generateGardenSVG,
  exportPosterFramesZip,
  exportPosterVideoLoop,
  renderPosterFrame
} from './exporter.js';
import { AsciiPortraitEngine, DEFAULT_PORTRAIT_SETTINGS } from './asciiPortrait.js';
import {
  discoverUploadsFolder,
  loadLocalUploads,
  filesToUploadItems,
  extractDroppedImageFiles,
  deleteLocalUpload,
  clearAllLocalUploads,
  loadHtmlImage,
  saveCalibration,
  saveLocalUpload
} from './uploadStore.js';

const typePortrait = new AsciiPortraitEngine();
const posterPortrait = new AsciiPortraitEngine();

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
    y: 0.62,
    vx: 0.04,
    vy: 0.015,
    angle: 0.2,
    alpha: 1,
    shooed: false
  },
  isExporting: false,
  animCards: [],
  // Showcase & Portrait State
  folderItems: [],
  localItems: [],
  gallery: [],
  activeGalleryIndex: -1,
  portraitHidden: false,
  uploadPanelOpen: false,
  inkMode: 'auto',
  renderStyle: 'hd',
  autoCycle: false,
  autoCycleTimer: null,
  posterIncludePortrait: true,
  posterReplayStartMs: null,
  posterLoopAnchorMs: performance.now(),
  typeLayout: null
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

const typeNameInput = document.getElementById('type-name-input');
const nameClearBtn = document.getElementById('name-clear-btn');

const typeFlowerBar = document.getElementById('type-flower-bar');
const posterFlowerGrid = document.getElementById('poster-flower-grid');
const typePaletteBar = document.getElementById('type-palette-bar');
const posterPaletteGrid = document.getElementById('poster-palette-grid');
const motionList = document.getElementById('motion-list');
const posterMeta = document.getElementById('poster-meta');
const posterWordsInput = document.getElementById('poster-words-input');
const posterRegrowBtn = document.getElementById('poster-regrow-btn');
const posterPortraitBlock = document.getElementById('poster-portrait-block');
const posterPortraitToggle = document.getElementById('poster-portrait-toggle');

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

// Upload & Portrait UI Elements
const uploadToggleBtn = document.getElementById('upload-toggle-btn');
const uploadCountBadge = document.getElementById('upload-count-badge');
const uploadPanel = document.getElementById('upload-panel');
const uploadCloseBtn = document.getElementById('upload-close-btn');
const uploadFileInput = document.getElementById('upload-file-input');
const uploadFolderInput = document.getElementById('upload-folder-input');
const uploadGallery = document.getElementById('upload-gallery');
const refreshFolderBtn = document.getElementById('refresh-folder-btn');
const clearUploadsBtn = document.getElementById('clear-uploads-btn');

const portraitQuickBar = document.getElementById('portrait-quick-bar');
const portraitPrevBtn = document.getElementById('portrait-prev-btn');
const portraitActiveName = document.getElementById('portrait-active-name');
const portraitNextBtn = document.getElementById('portrait-next-btn');
const portraitCycleBtn = document.getElementById('portrait-cycle-btn');
const portraitCalibQuickBtn = document.getElementById('portrait-calib-quick-btn');
const portraitHideBtn = document.getElementById('portrait-hide-btn');

const portraitControls = document.getElementById('portrait-controls');
const calibStartBtn = document.getElementById('calib-start-btn');
const portraitReplayBtn = document.getElementById('portrait-replay-btn');
const portraitDebugBtn = document.getElementById('portrait-debug-btn');
const stylePillBtns = Array.from(document.querySelectorAll('.style-pill'));
const inkPillBtns = Array.from(document.querySelectorAll('.ink-pill'));
const slideshowToggleRow = document.getElementById('slideshow-toggle-row');
const slideshowToggleInput = document.getElementById('slideshow-toggle-input');

const calibBanner = document.getElementById('calib-banner');
const dropOverlay = document.getElementById('drop-overlay');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
}

function getWord() {
  return state.items.map((it) => it.char).join('');
}

function sanitizeWord(raw) {
  return (raw || '').toUpperCase().replace(/[^A-Z0-9 \-.,!&?]/g, '').slice(0, 24);
}

function syncInputValues(word) {
  if (document.activeElement !== typeNameInput) {
    typeNameInput.value = word;
  } else if (typeNameInput.value.toUpperCase() !== word) {
    typeNameInput.value = word;
  }
  if (document.activeElement !== posterWordsInput) {
    posterWordsInput.value = word;
  }
  nameClearBtn.classList.toggle('is-hidden', word.length === 0);
}

function setWord(word, immediate = false) {
  const clean = sanitizeWord(word);
  state.items = Array.from(clean).map((ch, idx) => {
    const item = buildCharBotanicals(ch, idx, state.seedBase);
    if (immediate) item.growth = 1;
    return item;
  });
  syncInputValues(clean);
}

function syncWordAnimated(rawWord) {
  const clean = sanitizeWord(rawWord);
  const chars = Array.from(clean);
  const prev = state.items;

  // Preserve matching prefix characters so existing blooms do not jump or regrow unnecessarily
  let prefix = 0;
  while (prefix < prev.length && prefix < chars.length && prev[prefix].char === chars[prefix]) {
    prefix++;
  }

  for (let i = prev.length - 1; i >= prefix; i--) {
    const removed = prev[i];
    if (removed.char !== ' ') {
      removed.wither = 0.05;
      state.witheringItems.push(removed);
    }
  }

  const nextItems = prev.slice(0, prefix);
  for (let i = prefix; i < chars.length; i++) {
    nextItems.push(buildCharBotanicals(chars[i], i, state.seedBase));
  }
  state.items = nextItems;
  syncInputValues(clean);

  if (chars.length > prev.length && !state.butterfly.active && Math.random() > 0.65) {
    state.butterfly.active = true;
    state.butterfly.shooed = false;
    state.butterfly.alpha = 1;
    state.butterfly.x = 0.12;
    state.butterfly.y = typePortrait.hasImage() ? 0.64 : 0.34 + Math.random() * 0.15;
  }
}

function appendChar(ch) {
  if (state.items.length >= 24) {
    showToast('Max 24 characters');
    return;
  }
  const upper = ch.toUpperCase();
  const item = buildCharBotanicals(upper, state.items.length, state.seedBase);
  state.items.push(item);
  syncInputValues(getWord());

  if (!state.butterfly.active && Math.random() > 0.65) {
    state.butterfly.active = true;
    state.butterfly.shooed = false;
    state.butterfly.alpha = 1;
    state.butterfly.x = 0.12;
    state.butterfly.y = typePortrait.hasImage() ? 0.64 : 0.34 + Math.random() * 0.15;
  }
}

function cutGarden() {
  if (state.items.length === 0) return;
  const w = typeCanvas.clientWidth || window.innerWidth;
  const h = typeCanvas.clientHeight || window.innerHeight;
  const hasPortrait = typePortrait.hasImage();
  const baseY = h * (hasPortrait ? 0.72 : 0.45);

  state.items.forEach((item) => {
    item.stems.forEach((stem) => {
      stem.cutProgress = Math.max(0.45, stem.cutProgress * 0.72);
      for (let k = 0; k < 2; k++) {
        state.particles.push({
          x: (item.lastX || w / 2) + (Math.random() - 0.5) * 60,
          y: baseY + (Math.random() - 0.5) * 50,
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
  if (removed.char !== ' ') {
    removed.wither = 0.05;
    state.witheringItems.push(removed);
  }
  syncInputValues(getWord());

  const w = typeCanvas.clientWidth || window.innerWidth;
  const h = typeCanvas.clientHeight || window.innerHeight;
  const hasPortrait = typePortrait.hasImage();
  const baseY = h * (hasPortrait ? 0.74 : 0.48);

  if (removed.char !== ' ') {
    for (let k = 0; k < 8; k++) {
      state.particles.push({
        x: (removed.lastX || w / 2) + (Math.random() - 0.5) * 40,
        y: baseY + (Math.random() - 0.5) * 45,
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
}

function clearGarden() {
  state.items = [];
  state.witheringItems = [];
  state.particles = [];
  syncInputValues('');
}

function regrowGarden() {
  state.seedBase = Math.floor(Math.random() * 100000) + 1;
  const current = getWord();
  if (current) {
    setWord(current, false);
  } else if (state.mode !== 'type') {
    setWord('BLOOM', false);
  }
  state.butterfly.active = true;
  state.butterfly.shooed = false;
  state.butterfly.alpha = 1;
  const now = performance.now();
  state.posterReplayStartMs = now;
  state.posterLoopAnchorMs = now;
  if (typePortrait.hasImage()) {
    typePortrait.replay();
  }
  if (posterPortrait.hasImage()) {
    posterPortrait.replay();
  }
}

// ---------- Portrait & Upload Showcase Logic ----------

function computeTypeSafeLayout(w, h) {
  const topLeftEl = document.querySelector('.top-left');
  const topRightRowEl = document.querySelector('.top-right-row');
  const bottomDockEl = document.querySelector('.bottom-dock');

  const tlRect = topLeftEl ? topLeftEl.getBoundingClientRect() : null;
  const trRect = topRightRowEl ? topRightRowEl.getBoundingClientRect() : null;
  const bdRect = bottomDockEl ? bottomDockEl.getBoundingClientRect() : null;

  const pqRect = w <= 900 && !portraitQuickBar.classList.contains('is-hidden')
    ? portraitQuickBar.getBoundingClientRect()
    : null;
  const topBarBottom = Math.max(
    tlRect && tlRect.height > 0 ? tlRect.bottom : 0,
    trRect && trRect.height > 0 ? trRect.bottom : 0,
    pqRect && pqRect.height > 0 ? pqRect.bottom : 0
  );
  const safeTop =
    topBarBottom > 0 ? Math.min(h * 0.34, topBarBottom + 10) : Math.min(64, Math.max(48, h * 0.08));
  const safeBottom =
    bdRect && bdRect.height > 0
      ? Math.max(safeTop + 180, bdRect.top - 10)
      : Math.max(safeTop + 180, h - 112);

  const availH = Math.max(180, safeBottom - safeTop);
  const nameZoneH = Math.max(76, Math.min(168, availH * 0.25));
  const sidePad = Math.round(Math.max(12, Math.min(44, w * 0.03)));
  const stageH = Math.max(150, availH - nameZoneH * 0.72);
  const centerY = safeBottom - Math.max(36, nameZoneH * 0.42);
  const pureCenterY = (safeTop + safeBottom) / 2;

  return {
    stage: { x: sidePad, y: safeTop, w: Math.max(120, w - sidePad * 2), h: stageH },
    centerYRatio: centerY / Math.max(1, h),
    maxFontSize: Math.max(24, nameZoneH * 0.62),
    pureCenterYRatio: pureCenterY / Math.max(1, h),
    pureMaxFontSize: Math.max(34, availH * 0.34)
  };
}

function getTypePortraitStage(w, h) {
  state.typeLayout = computeTypeSafeLayout(w, h);
  return state.typeLayout.stage;
}

function buildTypePortrait() {
  if (!typePortrait.hasImage()) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  typePortrait.build(w, h, getTypePortraitStage(w, h), dpr, state.palette);
}

function buildPosterPortrait() {
  if (!posterPortrait.hasImage()) return;
  posterPortrait.build(1080, 1080, { x: 40, y: 28, w: 1000, h: 705 }, 1, state.palette);
}

function getActiveGalleryItem() {
  if (state.activeGalleryIndex < 0 || state.activeGalleryIndex >= state.gallery.length) {
    return null;
  }
  return state.gallery[state.activeGalleryIndex];
}

function updateUploadUI() {
  const count = state.gallery.length;
  uploadCountBadge.textContent = String(count);
  uploadCountBadge.classList.toggle('is-hidden', count === 0);
  clearUploadsBtn.classList.toggle('is-hidden', state.localItems.length === 0);

  const activeItem = getActiveGalleryItem();
  const portraitActive = Boolean(activeItem && !state.portraitHidden && typePortrait.hasImage());

  portraitControls.classList.toggle('is-hidden', !portraitActive);
  portraitQuickBar.classList.toggle('is-hidden', !portraitActive || state.mode !== 'type');
  posterPortraitBlock.classList.toggle('is-hidden', !portraitActive);

  if (portraitActive) {
    portraitActiveName.textContent = activeItem.label;
    const multi = count > 1;
    portraitPrevBtn.classList.toggle('is-hidden', !multi);
    portraitNextBtn.classList.toggle('is-hidden', !multi);
    portraitCycleBtn.classList.toggle('is-hidden', !multi);
    slideshowToggleRow.classList.toggle('is-hidden', !multi);
    portraitCycleBtn.classList.toggle('is-active', state.autoCycle);
    slideshowToggleInput.checked = state.autoCycle;
    portraitDebugBtn.classList.toggle('is-active', typePortrait.debug);
  }

  renderUploadGallery();
}

function renderUploadGallery() {
  uploadGallery.innerHTML = '';
  if (state.gallery.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'upload-empty';
    empty.innerHTML =
      'No images yet.<br />Click <b>Upload Image</b> / <b>Upload Folder</b>, drop files anywhere, or add photos to <code>uploads/</code>.';
    uploadGallery.appendChild(empty);
    return;
  }

  state.gallery.forEach((item, idx) => {
    const isActive = idx === state.activeGalleryIndex && !state.portraitHidden;
    const card = document.createElement('div');
    card.className = `gallery-card${isActive ? ' is-active' : ''}`;
    card.setAttribute('role', 'button');
    card.tabIndex = 0;

    const img = document.createElement('img');
    img.className = 'gallery-thumb';
    img.src = item.src;
    img.alt = item.label;
    img.loading = 'lazy';

    const meta = document.createElement('div');
    meta.className = 'gallery-meta';

    const label = document.createElement('span');
    label.className = 'gallery-label';
    label.textContent = item.label;

    const srcBadge = document.createElement('span');
    srcBadge.className = 'gallery-source';
    srcBadge.textContent = item.source === 'folder' ? 'uploads/' : 'local';

    meta.appendChild(label);
    meta.appendChild(srcBadge);
    card.appendChild(img);
    card.appendChild(meta);

    if (item.source === 'upload') {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'gallery-delete-btn';
      delBtn.title = 'Remove uploaded photo';
      delBtn.setAttribute('aria-label', `Remove ${item.label}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await removeLocalItem(item.id);
      });
      card.appendChild(delBtn);
    }

    const onSelect = () => {
      state.portraitHidden = false;
      selectGalleryItem(idx);
    };
    card.addEventListener('click', onSelect);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect();
      }
    });

    uploadGallery.appendChild(card);
  });
}

function rebuildGallery(keepActiveId = null) {
  state.gallery = [...state.folderItems, ...state.localItems];
  if (state.gallery.length === 0) {
    state.activeGalleryIndex = -1;
    typePortrait.clearImage();
    posterPortrait.clearImage();
    stopAutoCycle();
    updateUploadUI();
    return;
  }

  if (keepActiveId) {
    const foundIdx = state.gallery.findIndex((it) => it.id === keepActiveId);
    if (foundIdx >= 0) {
      state.activeGalleryIndex = foundIdx;
      updateUploadUI();
      return;
    }
  }

  if (state.activeGalleryIndex >= state.gallery.length) {
    state.activeGalleryIndex = 0;
  }
  updateUploadUI();
}

async function selectGalleryItem(index, { replayReveal = true, silent = false } = {}) {
  if (index < 0 || index >= state.gallery.length) return;
  const item = state.gallery[index];
  state.activeGalleryIndex = index;
  state.portraitHidden = false;
  cancelCalib();

  try {
    const img = await loadHtmlImage(item.src);
    const settings = item.settings || DEFAULT_PORTRAIT_SETTINGS;
    typePortrait.setImage(img, item.src, settings, { replayReveal });
    posterPortrait.setImage(img, item.src, settings, { replayReveal: false });
    buildTypePortrait();
    buildPosterPortrait();
    updateUploadUI();

    if (!silent) {
      const hasEyes = Array.isArray(settings.eyes) && settings.eyes.length > 0;
      showToast(
        hasEyes
          ? `Showcasing: ${item.label}`
          : `Showcasing: ${item.label} · Click "Eyes" to enable blinking`
      );
    }
  } catch {
    showToast(`Could not load ${item.label}`);
  }
}

async function removeLocalItem(id) {
  const activeBefore = getActiveGalleryItem()?.id;
  await deleteLocalUpload(id);
  state.localItems = state.localItems.filter((it) => it.id !== id);
  rebuildGallery(activeBefore === id ? null : activeBefore);
  if (activeBefore === id) {
    if (state.gallery.length > 0) {
      await selectGalleryItem(0, { silent: true });
    } else {
      typePortrait.clearImage();
      posterPortrait.clearImage();
      updateUploadUI();
    }
  }
}

function hidePortrait() {
  state.portraitHidden = true;
  cancelCalib();
  stopAutoCycle();
  typePortrait.clearImage();
  posterPortrait.clearImage();
  updateUploadUI();
}

function prevGalleryItem() {
  if (state.gallery.length < 2) return;
  const nextIdx = (state.activeGalleryIndex - 1 + state.gallery.length) % state.gallery.length;
  selectGalleryItem(nextIdx, { silent: true });
}

function nextGalleryItem() {
  if (state.gallery.length < 2) return;
  const nextIdx = (state.activeGalleryIndex + 1) % state.gallery.length;
  selectGalleryItem(nextIdx, { silent: true });
}

function startAutoCycle() {
  stopAutoCycle();
  if (state.gallery.length < 2) return;
  state.autoCycle = true;
  state.autoCycleTimer = setInterval(() => {
    if (state.mode === 'type' && !typePortrait.calib && !state.portraitHidden) {
      nextGalleryItem();
    }
  }, 8000);
  updateUploadUI();
}

function stopAutoCycle() {
  state.autoCycle = false;
  if (state.autoCycleTimer) {
    clearInterval(state.autoCycleTimer);
    state.autoCycleTimer = null;
  }
  updateUploadUI();
}

function toggleAutoCycle() {
  if (state.autoCycle) stopAutoCycle();
  else startAutoCycle();
}

function toggleUploadPanel(forceOpen = null) {
  const next = forceOpen === null ? !state.uploadPanelOpen : Boolean(forceOpen);
  state.uploadPanelOpen = next;
  uploadPanel.classList.toggle('is-hidden', !next);
  uploadToggleBtn.classList.toggle('is-open', next);
  uploadToggleBtn.setAttribute('aria-expanded', String(next));
}

async function handleIncomingFiles(fileList, sourceLabel = 'upload') {
  const newItems = await filesToUploadItems(fileList);
  if (newItems.length === 0) {
    showToast('No image files found');
    return;
  }
  state.localItems.push(...newItems);
  rebuildGallery();
  const firstNewIdx = state.gallery.findIndex((it) => it.id === newItems[0].id);
  if (firstNewIdx >= 0) {
    if (state.mode !== 'type') switchMode('type');
    await selectGalleryItem(firstNewIdx, { silent: true });
  }
  toggleUploadPanel(false);
  if (newItems.length === 1) {
    showToast(`Loaded ${newItems[0].label} · Click "Eyes" to calibrate blinking`);
  } else {
    showToast(`Loaded ${newItems.length} images from ${sourceLabel}`);
  }
}

async function initUploads(preserveActive = false) {
  const prevId = preserveActive ? getActiveGalleryItem()?.id : null;
  const [folderItems, localItems] = await Promise.all([
    discoverUploadsFolder(),
    loadLocalUploads()
  ]);
  state.folderItems = folderItems;
  state.localItems = localItems;
  rebuildGallery(prevId);

  if (!preserveActive && state.gallery.length > 0 && !state.portraitHidden) {
    await selectGalleryItem(0, { silent: true });
  }
}

// ---------- Eye & Chin Calibration UI ----------

const CALIB_STEPS = [
  'Step 1/3: Click the centre of the eye on the <b>LEFT</b> of the portrait.',
  'Step 2/3: Click the centre of the eye on the <b>RIGHT</b> of the portrait.',
  'Step 3/3: Click the <b>bottom of the chin</b>.'
];

function updateCalibBanner(htmlContent, actions = []) {
  calibBanner.innerHTML = '';
  const msg = document.createElement('div');
  msg.innerHTML = htmlContent;
  calibBanner.appendChild(msg);

  if (actions.length > 0) {
    const row = document.createElement('div');
    row.className = 'calib-banner-actions';
    actions.forEach(({ label, onClick, primary }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = primary ? 'pill-btn pill-btn--accent' : 'pill-btn';
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      row.appendChild(btn);
    });
    calibBanner.appendChild(row);
  }
  calibBanner.classList.remove('is-hidden');
}

function startCalib() {
  if (!typePortrait.hasImage()) return;
  if (state.mode !== 'type') switchMode('type');
  toggleUploadPanel(false);
  if (typePortrait.startCalibration()) {
    updateCalibBanner(CALIB_STEPS[0], [
      { label: 'Cancel (Esc)', onClick: () => cancelCalib() }
    ]);
  }
}

function cancelCalib() {
  typePortrait.cancelCalibration();
  calibBanner.classList.add('is-hidden');
  calibBanner.innerHTML = '';
}

async function processCalibClick(x, y) {
  const res = typePortrait.handleCalibrationClick(x, y);
  if (!res) return;

  if (!res.done) {
    updateCalibBanner(CALIB_STEPS[res.step], [
      { label: 'Cancel (Esc)', onClick: () => cancelCalib() }
    ]);
    return;
  }

  // Persist calibration for active gallery item
  const activeItem = getActiveGalleryItem();
  if (activeItem) {
    const updatedSettings = {
      ...(activeItem.settings || DEFAULT_PORTRAIT_SETTINGS),
      ...res.settings
    };
    activeItem.settings = updatedSettings;
    saveCalibration(activeItem.id, updatedSettings);
    if (activeItem.source === 'upload') {
      await saveLocalUpload(activeItem);
    }
    posterPortrait.setImage(typePortrait.image, typePortrait.imageSrc, updatedSettings, {
      replayReveal: false
    });
    buildPosterPortrait();
  }

  updateCalibBanner(
    `<b>Blinking &amp; eye-tracking enabled!</b> Saved locally. Optional <code>uploads/manifest.json</code> snippet:<pre>${res.jsonSnippet}</pre>`,
    [
      {
        label: 'Copy JSON',
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(res.jsonSnippet);
            showToast('Calibration JSON copied');
          } catch {
            showToast('Copy unavailable');
          }
        }
      },
      {
        label: 'Done',
        primary: true,
        onClick: () => cancelCalib()
      }
    ]
  );
}

// ---------- Existing Controls ----------

function selectPalette(paletteId) {
  const found = PALETTES.find((p) => p.id === paletteId);
  if (!found) return;
  state.palette = found;
  applyPaletteTokens(found);
  typePortrait.applyTheme(found);
  posterPortrait.applyTheme(found);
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
  state.posterReplayStartMs = null;
  state.posterLoopAnchorMs = performance.now();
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

  if (mode !== 'type') {
    cancelCalib();
    toggleUploadPanel(false);
  }
  if ((mode === 'poster' || mode === 'animations') && state.items.length === 0) {
    setWord('BLOOM', true);
  }
  if (mode === 'poster') {
    state.posterLoopAnchorMs = performance.now();
  }
  if (mode === 'type') resizeTypeCanvas();
  updateUploadUI();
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

let portraitResizeTimer = null;
function resizeTypeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  typeCanvas.width = Math.floor(w * dpr);
  typeCanvas.height = Math.floor(h * dpr);
  typeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.typeLayout = computeTypeSafeLayout(w, h);

  if (typePortrait.hasImage()) {
    clearTimeout(portraitResizeTimer);
    portraitResizeTimer = setTimeout(() => buildTypePortrait(), 120);
  }
}

// ---------- Event Listeners ----------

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

typeNameInput.addEventListener('input', (e) => {
  syncWordAnimated(e.target.value);
});

typeNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    typeNameInput.blur();
  }
});

nameClearBtn.addEventListener('click', () => {
  clearGarden();
  typeNameInput.focus();
});

posterWordsInput.addEventListener('input', (e) => {
  syncWordAnimated(e.target.value);
});

posterPortraitToggle.addEventListener('change', (e) => {
  state.posterIncludePortrait = e.target.checked;
});

// Upload & Corner Panel Listeners
uploadToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleUploadPanel();
});

uploadCloseBtn.addEventListener('click', () => toggleUploadPanel(false));

document.addEventListener('click', (e) => {
  if (!state.uploadPanelOpen) return;
  if (uploadPanel.contains(e.target) || uploadToggleBtn.contains(e.target)) return;
  toggleUploadPanel(false);
});

uploadFileInput.addEventListener('change', async () => {
  if (uploadFileInput.files?.length) {
    await handleIncomingFiles(uploadFileInput.files, 'picker');
    uploadFileInput.value = '';
  }
});

uploadFolderInput.addEventListener('change', async () => {
  if (uploadFolderInput.files?.length) {
    await handleIncomingFiles(uploadFolderInput.files, 'folder');
    uploadFolderInput.value = '';
  }
});

refreshFolderBtn.addEventListener('click', async () => {
  await initUploads(true);
  showToast(`Found ${state.folderItems.length} image(s) in uploads/`);
});

clearUploadsBtn.addEventListener('click', async () => {
  const activeWasLocal = getActiveGalleryItem()?.source === 'upload';
  await clearAllLocalUploads();
  state.localItems = [];
  rebuildGallery();
  if (activeWasLocal) {
    if (state.gallery.length > 0) {
      await selectGalleryItem(0, { silent: true });
    } else {
      typePortrait.clearImage();
      posterPortrait.clearImage();
      updateUploadUI();
    }
  }
  showToast('Cleared browser-uploaded images');
});

portraitPrevBtn.addEventListener('click', prevGalleryItem);
portraitNextBtn.addEventListener('click', nextGalleryItem);
portraitCycleBtn.addEventListener('click', toggleAutoCycle);
portraitCalibQuickBtn.addEventListener('click', startCalib);
portraitHideBtn.addEventListener('click', hidePortrait);

calibStartBtn.addEventListener('click', startCalib);
portraitReplayBtn.addEventListener('click', () => {
  typePortrait.replay();
  toggleUploadPanel(false);
});
portraitDebugBtn.addEventListener('click', () => {
  typePortrait.debug = !typePortrait.debug;
  updateUploadUI();
});

stylePillBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const style = btn.dataset.style;
    state.renderStyle = style;
    stylePillBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.style === style));
    typePortrait.setRenderStyle(style);
    posterPortrait.setRenderStyle(style);
    buildTypePortrait();
    buildPosterPortrait();
  });
});

inkPillBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.ink;
    state.inkMode = mode;
    inkPillBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.ink === mode));
    typePortrait.setInkMode(mode);
    posterPortrait.setInkMode(mode);
    typePortrait.applyTheme(state.palette);
    posterPortrait.applyTheme(state.palette);
  });
});

slideshowToggleInput.addEventListener('change', (e) => {
  if (e.target.checked) startAutoCycle();
  else stopAutoCycle();
});

// Drag & drop files or folders anywhere
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropOverlay.classList.remove('is-hidden');
});
window.addEventListener('dragover', (e) => {
  e.preventDefault();
});
window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay.classList.add('is-hidden');
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropOverlay.classList.add('is-hidden');
  const files = await extractDroppedImageFiles(e.dataTransfer);
  if (files.length > 0) {
    await handleIncomingFiles(files, 'drop');
  }
});

// Exports
copyCodeBtn.addEventListener('click', async () => {
  const hasPortrait = typePortrait.hasImage();
  const svgCode = generateGardenSVG(1080, 1080, {
    items: state.items.map((it) => ({ ...it, growth: 1 })),
    palette: state.palette,
    centerYRatio: hasPortrait ? 0.78 : 0.54,
    fontScale: hasPortrait ? 0.6 : 1
  });
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(svgCode);
      copied = true;
    }
  } catch {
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
    } catch {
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
      copyHintEl.innerHTML =
        '<span class="credit-line">Type Garden Studio · Botanical Type &amp; ASCII Portrait</span>';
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
  const hasPortrait = typePortrait.hasImage();
  exportGardenSVG(
    w,
    h,
    {
      items: state.items,
      palette: state.palette,
      centerYRatio: hasPortrait ? 0.745 : 0.54,
      fontScale: hasPortrait ? 0.50 : 1
    },
    'type-garden.svg'
  );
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
    const portraitForExport =
      state.posterIncludePortrait && !state.portraitHidden && posterPortrait.hasImage()
        ? posterPortrait
        : null;
    await exportPosterFramesZip(
      state.items,
      state.palette,
      state.flowerStyle,
      state.motion,
      (p, text) => setExportBusy(true, p, text),
      portraitForExport
    );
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
    const portraitForExport =
      state.posterIncludePortrait && !state.portraitHidden && posterPortrait.hasImage()
        ? posterPortrait
        : null;
    await exportPosterVideoLoop(
      state.items,
      state.palette,
      state.flowerStyle,
      state.motion,
      (p, text) => setExportBusy(true, p, text),
      portraitForExport
    );
    showToast('Downloaded video loop');
  } catch (err) {
    showToast(err.message || 'Video export failed');
  } finally {
    setExportBusy(false);
  }
});

// Keyboard Typing in Type Mode
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (typePortrait.calib) {
      cancelCalib();
      return;
    }
    if (state.uploadPanelOpen) {
      toggleUploadPanel(false);
      return;
    }
  }

  // Alt+shortcuts for ASCII portrait actions (safe while typing letters in names)
  if (e.altKey && !e.ctrlKey && !e.metaKey && typePortrait.hasImage()) {
    const k = e.key.toLowerCase();
    if (k === 'c') {
      e.preventDefault();
      startCalib();
      return;
    }
    if (k === 'r') {
      e.preventDefault();
      typePortrait.replay();
      return;
    }
    if (k === 'd') {
      e.preventDefault();
      typePortrait.debug = !typePortrait.debug;
      updateUploadUI();
      return;
    }
  }

  if (state.mode !== 'type') return;
  if (
    e.target &&
    (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') &&
    e.target !== mobileInput
  ) {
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
tapToTypeBtn.addEventListener('click', () => typeNameInput.focus());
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

// Canvas Pointer & Calibration Interactions
typeCanvas.addEventListener('pointermove', (e) => {
  const rect = typeCanvas.getBoundingClientRect();
  const lx = e.clientX - rect.left;
  const ly = e.clientY - rect.top;
  state.pointer.x = lx / Math.max(1, rect.width);
  state.pointer.y = ly / Math.max(1, rect.height);
  state.pointer.active = true;
  typePortrait.setPointer(lx, ly, true);
});

typeCanvas.addEventListener('pointerleave', () => {
  state.pointer.active = false;
  typePortrait.setPointer(0, 0, false);
});

typeCanvas.addEventListener('pointerdown', (e) => {
  const rect = typeCanvas.getBoundingClientRect();
  const lx = e.clientX - rect.left;
  const ly = e.clientY - rect.top;

  if (typePortrait.calib && typePortrait.calib.done) {
    cancelCalib();
    return;
  }
  if (typePortrait.calib) {
    processCalibClick(lx, ly);
    return;
  }
  if (typePortrait.hasImage()) {
    typePortrait.addRipple(lx, ly, performance.now());
  }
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
    const hasPortrait = !state.portraitHidden && typePortrait.hasImage();

    typeCtx.fillStyle = state.palette.bg;
    typeCtx.fillRect(0, 0, w, h);

    if (hasPortrait) {
      typePortrait.render(typeCtx, w, h, now, state.palette, {
        showBackdrop: true,
        showLens: true,
        introZoomScale: 0.24
      });
    }

    const layout = state.typeLayout || computeTypeSafeLayout(w, h);
    renderGardenScene(typeCtx, w, h, {
      items: state.items,
      witheringItems: state.witheringItems,
      particles: state.particles,
      palette: state.palette,
      flowerStyle: state.flowerStyle,
      time: timeSec,
      pointer: state.pointer,
      showCursor: true,
      butterfly: state.butterfly,
      transparentBg: hasPortrait,
      centerYRatio: hasPortrait ? layout.centerYRatio : layout.pureCenterYRatio,
      fontScale: hasPortrait ? 0.56 : 1,
      maxFontSize: hasPortrait ? layout.maxFontSize : layout.pureMaxFontSize,
      placeholderText: 'Write a name…'
    });
  } else if (state.mode === 'poster') {
    if (!state.isExporting) {
      const loopDuration = state.motion.durationSec;
      const elapsedSec = Math.max(0, (now - state.posterLoopAnchorMs) / 1000);
      const loopProgress = (elapsedSec % loopDuration) / loopDuration;
      const portraitForPoster =
        state.posterIncludePortrait && !state.portraitHidden && posterPortrait.hasImage()
          ? posterPortrait
          : null;

      let posterOpts = {};
      if (state.posterReplayStartMs !== null) {
        const replayAge = (now - state.posterReplayStartMs) / 1000;
        if (replayAge < 4.6) {
          posterOpts =
            state.motion.id === 'reveal-bloom'
              ? { useItemGrowth: true }
              : { replaySec: replayAge, useItemGrowth: true };
        } else {
          state.posterReplayStartMs = null;
        }
      }

      renderPosterFrame(
        posterCtx,
        state.items,
        state.palette,
        state.flowerStyle,
        state.motion,
        loopProgress,
        portraitForPoster,
        posterOpts
      );
    }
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
selectMotion(MOTION_PRESETS[0].id);
renderAnimationsShowcase();
syncInputValues('');
resizeTypeCanvas();
initUploads();
requestAnimationFrame(tick);
