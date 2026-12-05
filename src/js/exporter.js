/**
 * Export utilities: PNG download, true vector SVG generation,
 * Poster Video loop (MediaRecorder), and pure-JS PNG frames (.zip) builder.
 */
import { renderGardenScene } from './botanical.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportCanvasPNG(canvas, filename = 'type-garden.png') {
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}

export function generateGardenSVG(width, height, state) {
  const { items, palette, centerYRatio = 0.54, fontScale = 1 } = state;
  const count = Math.max(1, items.length);
  const maxContentWidth = width * 0.84;
  const baseFontSize = Math.min(height * 0.28, width * 0.18, maxContentWidth / Math.max(2.6, count * 0.72));
  const fontSize = Math.max(28, baseFontSize * fontScale);
  const centerY = height * centerYRatio;
  const scale = fontSize * 0.92;
  const charSteps = items.map((it) => (it.char === ' ' ? fontSize * 0.34 : fontSize * 0.68));
  const totalWidth = charSteps.reduce((a, b) => a + b, 0);
  let cursorX = width / 2 - totalWidth / 2;

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`);
  parts.push(`<rect width="100%" height="100%" fill="${palette.bg}"/>`);

  items.forEach((item, idx) => {
    const step = charSteps[idx];
    const cx = cursorX + step / 2;
    cursorX += step;
    if (item.char === ' ') return;
    const escapedChar = item.char.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    parts.push(
      `<text x="${cx.toFixed(1)}" y="${centerY.toFixed(1)}" fill="${palette.text}" font-family="'Playfair Display', Georgia, serif" font-size="${fontSize.toFixed(1)}" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapedChar}</text>`
    );

    item.stems.forEach((stem) => {
      const p0x = (cx + stem.p0.x * scale).toFixed(1);
      const p0y = (centerY + stem.p0.y * scale).toFixed(1);
      const p1x = (cx + stem.p1.x * scale).toFixed(1);
      const p1y = (centerY + stem.p1.y * scale).toFixed(1);
      const p2x = (cx + stem.p2.x * scale).toFixed(1);
      const p2y = (centerY + stem.p2.y * scale).toFixed(1);
      const p3x = (cx + stem.p3.x * scale).toFixed(1);
      const p3y = (centerY + stem.p3.y * scale).toFixed(1);
      const sw = Math.max(1.5, stem.thickness * scale).toFixed(1);

      parts.push(
        `<path d="M ${p0x} ${p0y} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${p3x} ${p3y}" fill="none" stroke="${palette.stem}" stroke-width="${sw}" stroke-linecap="round"/>`
      );

      if (stem.hasBloom) {
        const r = (stem.bloomRadius * scale).toFixed(1);
        parts.push(`<circle cx="${p3x}" cy="${p3y}" r="${r}" fill="${palette.flower}"/>`);
        let spiralD = '';
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const theta = t * Math.PI * 2 * 2.4;
          const sr = t * stem.bloomRadius * scale * 0.7;
          const sx = (parseFloat(p3x) + Math.cos(theta) * sr).toFixed(1);
          const sy = (parseFloat(p3y) + Math.sin(theta) * sr).toFixed(1);
          spiralD += s === 0 ? `M ${sx} ${sy}` : ` L ${sx} ${sy}`;
        }
        parts.push(
          `<path d="${spiralD}" fill="none" stroke="${palette.flowerDetail}" stroke-width="${Math.max(1, stem.bloomRadius * scale * 0.09).toFixed(1)}" stroke-linecap="round"/>`
        );
      }
    });
  });

  parts.push('</svg>');
  return parts.join('\n');
}

export function exportGardenSVG(width, height, state, filename = 'type-garden.svg') {
  const svg = generateGardenSVG(width, height, state);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach(({ name, data }) => {
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const size = data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  });

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

export function renderPosterFrame(ctx, items, palette, flowerStyle, motion, loopProgress, portraitEngine = null, options = {}) {
  const { replaySec = null, useItemGrowth = false } = options;
  const hasPortrait = Boolean(portraitEngine && portraitEngine.hasImage());
  if (hasPortrait) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, 1080, 1080);

    let fixedTimeSec = 5.2 + loopProgress * motion.durationSec;
    let introZoomScale = 0;
    let opacityMult = 1;

    if (replaySec !== null && replaySec !== undefined) {
      fixedTimeSec = replaySec;
      introZoomScale = 0.45;
    } else if (motion.id === 'reveal-bloom') {
      introZoomScale = 0.45;
      if (loopProgress < 0.62) {
        fixedTimeSec = (loopProgress / 0.62) * 4.4;
      } else if (loopProgress < 0.88) {
        fixedTimeSec = 4.4 + ((loopProgress - 0.62) / 0.26) * 1.4;
      } else {
        const u = Math.max(0, Math.min(1, (loopProgress - 0.88) / 0.12));
        const fade = Math.pow(1 - u, 3);
        fixedTimeSec = 5.8 + u * 0.5;
        opacityMult = fade;
      }
    } else if (motion.id === 'grow-wither') {
      introZoomScale = 0.35;
      if (loopProgress < 0.45) {
        fixedTimeSec = (loopProgress / 0.45) * 4.2;
      } else if (loopProgress < 0.65) {
        fixedTimeSec = 4.2 + ((loopProgress - 0.45) / 0.2) * 1.2;
      } else {
        const fade = 1 - (loopProgress - 0.65) / 0.35;
        fixedTimeSec = 5.4 + ((loopProgress - 0.65) / 0.35) * 0.8;
        opacityMult = Math.max(0, fade);
      }
    } else if (motion.id === 'typed') {
      introZoomScale = 0.35;
      if (loopProgress < 0.65) {
        fixedTimeSec = (loopProgress / 0.65) * 4.2;
      } else if (loopProgress < 0.82) {
        fixedTimeSec = 4.2 + ((loopProgress - 0.65) / 0.17) * 1.0;
      } else {
        const fade = 1 - (loopProgress - 0.82) / 0.18;
        fixedTimeSec = 5.2;
        opacityMult = Math.max(0, fade);
      }
    }

    portraitEngine.render(ctx, 1080, 1080, 0, palette, {
      fixedTimeSec,
      showBackdrop: true,
      showLens: true,
      introZoomScale,
      opacityMult
    });
  }

  renderGardenScene(ctx, 1080, 1080, {
    items: useItemGrowth ? items : items.map((it) => ({ ...it, growth: 1 })),
    palette,
    flowerStyle,
    time: loopProgress * motion.durationSec,
    motion: useItemGrowth && motion.id === 'reveal-bloom' ? null : motion,
    loopProgress,
    transparentBg: hasPortrait,
    centerYRatio: hasPortrait ? 0.8 : 0.54,
    fontScale: hasPortrait ? 0.56 : 1,
    maxFontSize: hasPortrait ? 92 : Infinity
  });
}

export async function exportPosterFramesZip(items, palette, flowerStyle, motion, onProgress, portraitEngine = null) {
  const fps = 30;
  const totalFrames = Math.max(15, Math.round(motion.durationSec * fps));
  const offscreen = document.createElement('canvas');
  offscreen.width = 1080;
  offscreen.height = 1080;
  const ctx = offscreen.getContext('2d');
  const files = [];

  for (let f = 0; f < totalFrames; f++) {
    const p = f / totalFrames;
    renderPosterFrame(ctx, items, palette, flowerStyle, motion, p, portraitEngine);

    const blob = await new Promise((resolve) => offscreen.toBlob(resolve, 'image/png'));
    const buf = new Uint8Array(await blob.arrayBuffer());
    const idxStr = String(f + 1).padStart(4, '0');
    files.push({ name: `frame_${idxStr}.png`, data: buf });

    if (onProgress) onProgress((f + 1) / totalFrames, `Rendering frame ${f + 1}/${totalFrames}`);
    if (f % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  const zipBlob = buildZip(files);
  triggerDownload(zipBlob, `type-garden-${motion.id}-frames.zip`);
}

export async function exportPosterVideoLoop(items, palette, flowerStyle, motion, onProgress, portraitEngine = null) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  const offscreen = document.createElement('canvas');
  offscreen.width = 1080;
  offscreen.height = 1080;
  const ctx = offscreen.getContext('2d');

  // Render initial frame before starting MediaRecorder so frame 0 is never blank
  renderPosterFrame(ctx, items, palette, flowerStyle, motion, 0, portraitEngine);

  const fps = 30;
  const totalFrames = Math.max(30, Math.round(motion.durationSec * fps));
  const frameIntervalMs = 1000 / fps;

  const stream = offscreen.captureStream(0);
  const videoTrack = stream.getVideoTracks()[0];
  const canRequestFrame = Boolean(videoTrack && typeof videoTrack.requestFrame === 'function');
  const activeStream = canRequestFrame ? stream : offscreen.captureStream(fps);

  const mimeCandidates = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm'
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(activeStream, {
    mimeType,
    videoBitsPerSecond: 8_000_000
  });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.start();

  for (let f = 0; f < totalFrames; f++) {
    const t0 = performance.now();
    const p = f / totalFrames;
    renderPosterFrame(ctx, items, palette, flowerStyle, motion, p, portraitEngine);
    if (canRequestFrame) {
      videoTrack.requestFrame();
    }
    if (onProgress) onProgress((f + 1) / totalFrames, `Recording video (${Math.round(((f + 1) / totalFrames) * 100)}%)`);
    const waitMs = Math.max(4, frameIntervalMs - (performance.now() - t0));
    await new Promise((r) => setTimeout(r, waitMs));
  }

  await new Promise((r) => setTimeout(r, 120));
  recorder.stop();

  await new Promise((resolve) => {
    recorder.onstop = resolve;
  });

  const videoBlob = new Blob(chunks, { type: mimeType });
  triggerDownload(videoBlob, `type-garden-${motion.id}.${ext}`);
  return { size: videoBlob.size, mimeType, ext };
}
