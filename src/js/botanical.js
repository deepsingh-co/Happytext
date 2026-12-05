/**
 * Procedural botanical engine for Type Garden.
 * Supports 5 flower styles (Rose, Daisy, Lotus, Wildflower, Mixed),
 * Bezier stems, paired leaves, curling tendrils, butterfly visitor,
 * fireflies, rain, and cut/wither particle physics.
 */

export const FLOWER_STYLES = [
  { id: 'rose', name: 'Rose' },
  { id: 'daisy', name: 'Daisy' },
  { id: 'lotus', name: 'Lotus' },
  { id: 'wildflower', name: 'Wildflower' },
  { id: 'mixed', name: 'Mixed' }
];

const CONCRETE_FLOWERS = ['rose', 'daisy', 'lotus', 'wildflower'];

export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

function cubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
  };
}

/**
 * Generates botanical structures anchored around a single character slot.
 */
export function buildCharBotanicals(char, index, seedBase) {
  if (char === ' ') {
    return {
      char,
      index,
      seed: seedBase + index * 7919,
      stems: [],
      growth: 1,
      wither: 0,
      createdAt: performance.now()
    };
  }
  const rng = createRng(seedBase + index * 7919 + char.charCodeAt(0) * 131);
  const stems = [];
  const stemCount = 2 + Math.floor(rng() * 2);

  for (let i = 0; i < stemCount; i++) {
    const dir = rng() > 0.5 ? 1 : -1;
    const anchorX = (rng() - 0.5) * 0.55;
    const anchorY = (rng() - 0.5) * 0.65;
    const length = 0.65 + rng() * 0.75;
    const angle = -Math.PI / 2 + dir * (0.22 + rng() * 0.75) + (rng() - 0.5) * 0.35;

    const endX = anchorX + Math.cos(angle) * length;
    const endY = anchorY + Math.sin(angle) * length;

    const cp1x = anchorX + Math.cos(angle - dir * 0.45) * length * 0.38;
    const cp1y = anchorY + Math.sin(angle - dir * 0.45) * length * 0.38;
    const cp2x = anchorX + Math.cos(angle + dir * 0.35) * length * 0.72;
    const cp2y = anchorY + Math.sin(angle + dir * 0.35) * length * 0.72;

    const leaves = [];
    const leafCount = 2 + Math.floor(rng() * 3);
    for (let l = 0; l < leafCount; l++) {
      leaves.push({
        t: 0.25 + (l / leafCount) * 0.52 + rng() * 0.08,
        side: l % 2 === 0 ? 1 : -1,
        size: 0.14 + rng() * 0.1,
        tilt: 0.45 + rng() * 0.35
      });
    }

    const tendrils = [];
    if (rng() > 0.3) {
      tendrils.push({
        t: 0.35 + rng() * 0.4,
        side: -dir,
        radius: 0.09 + rng() * 0.07,
        turns: 1.3 + rng() * 0.7
      });
    }

    stems.push({
      p0: { x: anchorX, y: anchorY },
      p1: { x: cp1x, y: cp1y },
      p2: { x: cp2x, y: cp2y },
      p3: { x: endX, y: endY },
      thickness: 0.022 + rng() * 0.012,
      phase: rng() * Math.PI * 2,
      delay: i * 0.08 + rng() * 0.08,
      bloomRadius: 0.17 + rng() * 0.11,
      bloomPetals: 6 + Math.floor(rng() * 3),
      bloomRotation: rng() * Math.PI * 2,
      mixedVariant: CONCRETE_FLOWERS[Math.floor(rng() * CONCRETE_FLOWERS.length)],
      hasBloom: i === 0 || rng() > 0.25,
      leaves,
      tendrils,
      cutProgress: 1
    });
  }

  return {
    char,
    index,
    seed: seedBase + index * 7919,
    stems,
    growth: 0,
    wither: 0,
    createdAt: performance.now()
  };
}

function parseHex(hex) {
  if (!hex || typeof hex !== 'string') return [255, 80, 60];
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  if (Number.isNaN(num) || clean.length !== 6) return [255, 80, 60];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbaStr(r, g, b, a = 1) {
  return `rgba(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)},${clamp(a, 0, 1)})`;
}

function mixHex(hexA, hexB, t, alpha = 1) {
  const [ar, ag, ab] = parseHex(hexA);
  const [br, bg, bb] = parseHex(hexB);
  const k = clamp(t, 0, 1);
  return rgbaStr(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k, alpha);
}

function shadeHex(hex, factor, alpha = 1) {
  const [r, g, b] = parseHex(hex);
  if (factor <= 1) {
    return rgbaStr(r * factor, g * factor, b * factor, alpha);
  }
  const t = clamp(factor - 1, 0, 1);
  return rgbaStr(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t, alpha);
}

/**
 * Draws a realistic multi-layered botanical bloom (rose, daisy, lotus, wildflower).
 */
function drawBloom(ctx, x, y, radius, petals, rotation, palette, style = 'rose', alpha = 1) {
  if (radius <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;

  if (radius < 3.2) {
    ctx.fillStyle = palette.flower;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const fl = palette.flower;
  const det = palette.flowerDetail;
  const stm = palette.stem;

  if (style === 'daisy') {
    const count = Math.max(12, petals + 6);
    // Back ring of slightly shaded petals
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate(((i + 0.5) / count) * Math.PI * 2);
      const grad = ctx.createLinearGradient(0, 0, radius * 1.12, 0);
      grad.addColorStop(0, shadeHex(fl, 0.72));
      grad.addColorStop(0.65, shadeHex(fl, 0.92));
      grad.addColorStop(1, mixHex(fl, det, 0.28));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(radius * 0.16, 0);
      ctx.bezierCurveTo(radius * 0.45, -radius * 0.16, radius * 1.05, -radius * 0.14, radius * 1.1, 0);
      ctx.bezierCurveTo(radius * 1.05, radius * 0.14, radius * 0.45, radius * 0.16, radius * 0.16, 0);
      ctx.fill();
      ctx.restore();
    }

    // Front luminous ray petals with subtle vein crease
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate((i / count) * Math.PI * 2);
      const grad = ctx.createLinearGradient(radius * 0.15, 0, radius * 1.18, 0);
      grad.addColorStop(0, mixHex(fl, det, 0.25));
      grad.addColorStop(0.45, fl);
      grad.addColorStop(1, mixHex(fl, '#ffffff', 0.28));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(radius * 0.18, 0);
      ctx.bezierCurveTo(radius * 0.48, -radius * 0.18, radius * 1.12, -radius * 0.16, radius * 1.18, 0);
      ctx.bezierCurveTo(radius * 1.12, radius * 0.16, radius * 0.48, radius * 0.18, radius * 0.18, 0);
      ctx.fill();

      ctx.strokeStyle = shadeHex(fl, 0.65, 0.22);
      ctx.lineWidth = Math.max(0.6, radius * 0.03);
      ctx.beginPath();
      ctx.moveTo(radius * 0.26, 0);
      ctx.lineTo(radius * 0.96, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Center shadow + domed Fibonacci floret disc
    const discR = radius * 0.34;
    ctx.fillStyle = shadeHex(stm, 0.55, 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, discR * 1.12, 0, Math.PI * 2);
    ctx.fill();

    const discGrad = ctx.createRadialGradient(-discR * 0.25, -discR * 0.25, discR * 0.08, 0, 0, discR);
    discGrad.addColorStop(0, mixHex(det, '#ffffff', 0.35));
    discGrad.addColorStop(0.55, det);
    discGrad.addColorStop(1, shadeHex(det, 0.55));
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(0, 0, discR, 0, Math.PI * 2);
    ctx.fill();

    const seeds = 18;
    const goldenAngle = 2.3999632;
    ctx.fillStyle = shadeHex(stm, 0.65, 0.68);
    for (let s = 0; s < seeds; s++) {
      const sr = discR * 0.84 * Math.sqrt((s + 0.5) / seeds);
      const sa = s * goldenAngle;
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, Math.max(0.7, discR * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'lotus') {
    const outerCount = 7;
    // Outer sepals & back petals
    for (let i = 0; i < outerCount; i++) {
      ctx.save();
      ctx.rotate((i / outerCount) * Math.PI * 2);
      const grad = ctx.createLinearGradient(0, 0, radius * 1.2, 0);
      grad.addColorStop(0, shadeHex(fl, 0.55));
      grad.addColorStop(0.55, fl);
      grad.addColorStop(1, mixHex(fl, det, 0.45));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(radius * 0.36, -radius * 0.44, radius * 0.88, -radius * 0.34, radius * 1.22, 0);
      ctx.bezierCurveTo(radius * 0.88, radius * 0.34, radius * 0.36, radius * 0.44, 0, 0);
      ctx.fill();

      ctx.strokeStyle = mixHex(fl, det, 0.6, 0.45);
      ctx.lineWidth = Math.max(0.6, radius * 0.035);
      ctx.beginPath();
      ctx.moveTo(radius * 0.14, 0);
      ctx.lineTo(radius * 1.06, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Inner cupped petals
    for (let i = 0; i < outerCount; i++) {
      ctx.save();
      ctx.rotate(((i + 0.5) / outerCount) * Math.PI * 2);
      const grad = ctx.createLinearGradient(0, 0, radius * 0.86, 0);
      grad.addColorStop(0, shadeHex(fl, 0.65));
      grad.addColorStop(0.5, det);
      grad.addColorStop(1, mixHex(det, '#ffffff', 0.35));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(radius * 0.25, -radius * 0.28, radius * 0.62, -radius * 0.22, radius * 0.84, 0);
      ctx.bezierCurveTo(radius * 0.62, radius * 0.22, radius * 0.25, radius * 0.28, 0, 0);
      ctx.fill();

      ctx.strokeStyle = shadeHex(fl, 0.5, 0.3);
      ctx.lineWidth = Math.max(0.6, radius * 0.028);
      ctx.stroke();
      ctx.restore();
    }

    // Stamen crown & seed pod
    ctx.strokeStyle = mixHex(det, '#ffffff', 0.4, 0.85);
    ctx.lineWidth = Math.max(0.7, radius * 0.04);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.1, Math.sin(a) * radius * 0.1);
      ctx.lineTo(Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
      ctx.stroke();
      ctx.fillStyle = det;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34, Math.max(0.8, radius * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = shadeHex(stm, 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'wildflower') {
    const count = 5;
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate((i / count) * Math.PI * 2);
      const grad = ctx.createRadialGradient(radius * 0.15, 0, radius * 0.05, radius * 0.55, 0, radius * 0.95);
      grad.addColorStop(0, shadeHex(fl, 0.48));
      grad.addColorStop(0.55, fl);
      grad.addColorStop(1, mixHex(fl, det, 0.45));
      ctx.fillStyle = grad;

      // Heart-notched ruffled wildflower petal
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(radius * 0.32, -radius * 0.58, radius * 1.04, -radius * 0.54, radius * 1.08, -radius * 0.12);
      ctx.quadraticCurveTo(radius * 0.94, 0, radius * 1.08, radius * 0.12);
      ctx.bezierCurveTo(radius * 1.04, radius * 0.54, radius * 0.32, radius * 0.58, 0, 0);
      ctx.fill();

      // Delicate translucent petal veins
      ctx.strokeStyle = shadeHex(fl, 0.42, 0.32);
      ctx.lineWidth = Math.max(0.6, radius * 0.028);
      for (const vy of [-0.18, 0, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(radius * 0.14, 0);
        ctx.quadraticCurveTo(radius * 0.55, radius * vy * 0.7, radius * 0.88, radius * vy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Center pistil & radiating pollen stamens
    ctx.fillStyle = shadeHex(stm, 0.65);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = mixHex(det, '#ffffff', 0.35, 0.9);
    ctx.lineWidth = Math.max(0.8, radius * 0.045);
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const tipX = Math.cos(a) * radius * 0.44;
      const tipY = Math.sin(a) * radius * 0.44;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a + 0.2) * radius * 0.25, Math.sin(a + 0.2) * radius * 0.25, tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = det;
      ctx.beginPath();
      ctx.arc(tipX, tipY, Math.max(1, radius * 0.068), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Realistic Multi-Layered Botanical Rose
    // 1) Calyx green sepal tips peeking behind outer petals
    ctx.fillStyle = shadeHex(stm, 0.88, 0.9);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i / 5) * Math.PI * 2 + 0.32);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(radius * 0.6, -radius * 0.18, radius * 1.14, 0);
      ctx.quadraticCurveTo(radius * 0.6, radius * 0.18, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    // 2) Layered overlapping cupped petal rings (outer -> middle -> inner)
    const rings = [
      { count: Math.max(5, petals - 1), rScale: 1.06, width: 0.72, rot: 0, baseShade: 0.56, rimMix: 0.28 },
      { count: 5, rScale: 0.78, width: 0.68, rot: 0.42, baseShade: 0.46, rimMix: 0.42 },
      { count: 4, rScale: 0.52, width: 0.64, rot: 0.85, baseShade: 0.36, rimMix: 0.58 }
    ];

    for (const ring of rings) {
      const rr = radius * ring.rScale;
      // Soft inner cup shadow underneath each successive ring
      const cupShadow = ctx.createRadialGradient(0, 0, rr * 0.15, 0, 0, rr * 0.85);
      cupShadow.addColorStop(0, shadeHex(fl, 0.25, 0.45));
      cupShadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cupShadow;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.85, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < ring.count; i++) {
        ctx.save();
        ctx.rotate(ring.rot + (i / ring.count) * Math.PI * 2);
        const w = rr * ring.width;
        const grad = ctx.createRadialGradient(rr * 0.1, 0, rr * 0.08, rr * 0.45, 0, rr * 1.05);
        grad.addColorStop(0, shadeHex(fl, ring.baseShade));
        grad.addColorStop(0.62, fl);
        grad.addColorStop(1, mixHex(fl, det, ring.rimMix));

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(rr * 0.28, -w * 0.95, rr * 0.98, -w * 0.82, rr * 1.02, 0);
        ctx.bezierCurveTo(rr * 0.98, w * 0.82, rr * 0.28, w * 0.95, 0, 0);
        ctx.fill();

        // Delicate rim highlight + subtle crease shadow for folded-petal depth
        ctx.strokeStyle = mixHex(fl, det, Math.min(0.85, ring.rimMix + 0.25), 0.55);
        ctx.lineWidth = Math.max(0.6, radius * 0.032);
        ctx.beginPath();
        ctx.moveTo(rr * 0.62, -w * 0.58);
        ctx.quadraticCurveTo(rr * 1.06, 0, rr * 0.62, w * 0.58);
        ctx.stroke();

        ctx.strokeStyle = shadeHex(fl, 0.35, 0.35);
        ctx.lineWidth = Math.max(0.6, radius * 0.025);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(rr * 0.28, w * 0.95, rr * 0.98, w * 0.82, rr * 1.02, 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3) Tight inner rosebud center folds
    const coreGrad = ctx.createRadialGradient(-radius * 0.04, -radius * 0.04, 0, 0, 0, radius * 0.28);
    coreGrad.addColorStop(0, shadeHex(fl, 0.28));
    coreGrad.addColorStop(0.7, shadeHex(fl, 0.48));
    coreGrad.addColorStop(1, fl);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = mixHex(fl, det, 0.78, 0.85);
    ctx.lineWidth = Math.max(0.8, radius * 0.048);
    ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      const a0 = s * 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.09 + s * 0.055), a0, a0 + 2.2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawLeaf(ctx, x, y, angle, size, palette, alpha = 1) {
  if (size <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const stm = palette.stem;
  // Upper sunlit half of leaf blade
  const upperGrad = ctx.createLinearGradient(0, -size * 0.4, size, 0);
  upperGrad.addColorStop(0, shadeHex(stm, 0.85));
  upperGrad.addColorStop(0.6, mixHex(stm, '#ffffff', 0.16));
  upperGrad.addColorStop(1, mixHex(stm, palette.flowerDetail, 0.14));
  ctx.fillStyle = upperGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(size * 0.32, -size * 0.44, size * 0.72, -size * 0.3, size, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.04, 0, 0);
  ctx.fill();

  // Lower shaded half of leaf blade for folded 3D depth
  ctx.fillStyle = shadeHex(stm, 0.74);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.04, size, 0);
  ctx.bezierCurveTo(size * 0.72, size * 0.32, size * 0.32, size * 0.42, 0, 0);
  ctx.fill();

  // Curved midrib + delicate lateral veins
  ctx.strokeStyle = mixHex(stm, palette.bg, 0.38, 0.48);
  ctx.lineWidth = Math.max(0.7, size * 0.048);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.06, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.04, size * 0.88, 0);
  ctx.stroke();

  if (size > 8) {
    ctx.lineWidth = Math.max(0.5, size * 0.028);
    for (const vt of [0.28, 0.48, 0.68]) {
      const vx = size * vt;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + size * 0.14, -size * 0.18 * (1 - vt * 0.4));
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + size * 0.14, size * 0.18 * (1 - vt * 0.4));
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawTendril(ctx, x, y, baseAngle, side, radius, turns, growT, palette, alpha = 1) {
  if (growT <= 0.05 || alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(baseAngle + side * 0.7);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = Math.max(1, radius * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = Math.floor(24 * growT);
  for (let i = 0; i <= steps; i++) {
    const t = i / 24;
    const theta = side * t * Math.PI * 2 * turns;
    const r = radius * (1 - t * 0.65);
    const tx = t * radius * 2.1 + Math.sin(theta) * r * 0.45;
    const ty = Math.cos(theta) * r * 0.45 - r * 0.45;
    if (i === 0) ctx.moveTo(0, 0);
    else ctx.lineTo(tx, ty);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawButterfly(ctx, x, y, angle, scale, flapPhase, palette, alpha = 1) {
  if (alpha <= 0.01) return;
  const wingFlap = 0.35 + 0.65 * Math.abs(Math.sin(flapPhase));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * wingFlap, 1);
    ctx.fillStyle = palette.butterfly;
    ctx.beginPath();
    ctx.moveTo(0, -scale * 0.15);
    ctx.bezierCurveTo(scale * 0.9, -scale * 0.9, scale * 1.1, scale * 0.1, 0, scale * 0.2);
    ctx.fill();

    ctx.fillStyle = palette.butterflyAccent;
    ctx.beginPath();
    ctx.moveTo(0, scale * 0.12);
    ctx.bezierCurveTo(scale * 0.75, scale * 0.15, scale * 0.65, scale * 0.85, 0, scale * 0.42);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = palette.butterfly;
  ctx.lineWidth = Math.max(1.2, scale * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -scale * 0.35);
  ctx.lineTo(0, scale * 0.45);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders a complete Type Garden scene (Type mode, Poster mode, Animations, and Export).
 */
export function renderGardenScene(ctx, width, height, state) {
  const {
    items,
    witheringItems = [],
    particles = [],
    palette,
    flowerStyle = 'rose',
    time = 0,
    pointer = { x: 0.5, y: 0.5, active: false },
    showCursor = false,
    butterfly = null,
    motion = null,
    loopProgress = 0,
    transparentBg = false,
    centerYRatio = 0.54,
    fontScale = 1,
    maxFontSize = Infinity,
    placeholderText = ''
  } = state;

  if (!transparentBg) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
  }

  const activeItems = [...items];
  const count = Math.max(1, activeItems.length);

  const maxContentWidth = width * 0.84;
  const baseFontSize = Math.min(height * 0.28, width * 0.18, maxContentWidth / Math.max(2.6, count * 0.72));
  const fontSize = Math.min(maxFontSize, Math.max(24, baseFontSize * fontScale));

  ctx.save();
  ctx.font = `700 ${fontSize}px "Playfair Display", Georgia, serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const letterSpacing = fontSize * 0.06;
  const charWidths = activeItems.map((item) => ctx.measureText(item.char).width + letterSpacing);
  const totalWidth = charWidths.reduce((a, b) => a + b, 0);
  let cursorX = width / 2 - totalWidth / 2;
  const centerY = height * centerYRatio;

  let globalGrowthMult = 1;
  let globalTextAlpha = 1;
  let globalSwayAmp = 0.035;
  let gustOffset = 0;
  let reachTarget = null;
  let visibleCharCount = activeItems.length;
  let scatterSeedShift = 0;
  let extraBloomSpin = 0;
  let extraBloomPulse = 1;

  if (motion) {
    const p = loopProgress;
    const tau = Math.PI * 2;
    switch (motion.id) {
      case 'reveal-bloom':
        globalSwayAmp = 0.045;
        if (p < 0.62) {
          globalTextAlpha = clamp(p / 0.14, 0, 1);
          globalGrowthMult = easeOutCubic(p / 0.62);
        } else if (p < 0.88) {
          globalTextAlpha = 1;
          globalGrowthMult = 1;
        } else {
          const fadeOut = 1 - easeOutCubic((p - 0.88) / 0.12);
          globalTextAlpha = fadeOut;
          globalGrowthMult = fadeOut;
        }
        break;
      case 'breathe':
        globalSwayAmp = 0.055;
        break;
      case 'grow-wither':
        if (p < 0.45) globalGrowthMult = easeOutCubic(p / 0.45);
        else if (p < 0.65) globalGrowthMult = 1;
        else globalGrowthMult = 1 - easeOutCubic((p - 0.65) / 0.35);
        break;
      case 'typed':
        if (p < 0.65) {
          visibleCharCount = Math.max(1, Math.ceil((p / 0.65) * activeItems.length));
          globalGrowthMult = 1;
        } else if (p < 0.82) {
          visibleCharCount = activeItems.length;
          globalGrowthMult = 1 - ((p - 0.65) / 0.17) * 0.55;
        } else {
          visibleCharCount = 0;
        }
        break;
      case 'gust':
        gustOffset = Math.sin(p * tau) * 0.35 + Math.sin(p * tau * 2) * 0.12;
        globalSwayAmp = 0.08;
        break;
      case 'reach':
        reachTarget = {
          x: width * (0.5 + 0.34 * Math.cos(p * tau)),
          y: height * (0.3 + 0.18 * Math.sin(p * tau))
        };
        break;
      case 'scatter':
        scatterSeedShift = p * tau;
        break;
      case 'visitor':
        globalSwayAmp = 0.045;
        break;
      case 'fireflies':
        globalSwayAmp = 0.04;
        break;
      case 'spiral':
        extraBloomSpin = p * tau;
        extraBloomPulse = 0.85 + 0.25 * Math.sin(p * tau * 2);
        break;
      case 'rain':
        gustOffset = 0.1 + 0.06 * Math.sin(p * tau * 3);
        globalSwayAmp = 0.05;
        break;
    }
  }

  if (reachTarget) {
    const grad = ctx.createRadialGradient(reachTarget.x, reachTarget.y, 4, reachTarget.x, reachTarget.y, fontSize * 1.4);
    grad.addColorStop(0, palette.flower + '44');
    grad.addColorStop(1, palette.flower + '00');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(reachTarget.x, reachTarget.y, fontSize * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawItemBotanicals = (item, cx, cy, growthVal, witherVal, idx) => {
    const scale = fontSize * 0.92;
    const effectiveGrowth = clamp(growthVal * globalGrowthMult, 0, 1);

    for (let sIdx = 0; sIdx < item.stems.length; sIdx++) {
      const stem = item.stems[sIdx];
      let localGrowth = clamp((effectiveGrowth - stem.delay) / (1 - stem.delay + 0.001), 0, 1);

      if (motion && motion.id === 'scatter') {
        const pulse = 0.5 + 0.5 * Math.sin(scatterSeedShift + idx * 1.3 + sIdx * 2.1);
        localGrowth = easeOutCubic(pulse);
      }

      localGrowth *= stem.cutProgress;
      if (localGrowth <= 0.02) continue;

      const sway =
        Math.sin(time * 1.8 + stem.phase + idx * 0.7) * globalSwayAmp +
        gustOffset +
        (pointer.active ? (pointer.x - 0.5) * 0.14 : 0);

      let reachDx = 0;
      let reachDy = 0;
      if (reachTarget) {
        reachDx = ((reachTarget.x - cx) / width) * 0.38;
        reachDy = ((reachTarget.y - cy) / height) * 0.28;
      }

      const droop = witherVal * 0.45 + (motion && motion.id === 'rain' ? 0.08 * Math.abs(Math.sin(loopProgress * Math.PI * 4 + idx)) : 0);
      const alpha = clamp(1 - witherVal * 1.15, 0, 1);

      const p0 = { x: cx + stem.p0.x * scale, y: cy + stem.p0.y * scale };
      const p1 = {
        x: cx + (stem.p1.x + sway * 0.4 + reachDx * 0.4) * scale,
        y: cy + (stem.p1.y + droop * 0.3 + reachDy * 0.3) * scale
      };
      const p2 = {
        x: cx + (stem.p2.x + sway * 0.8 + reachDx * 0.8) * scale,
        y: cy + (stem.p2.y + droop * 0.7 + reachDy * 0.7) * scale
      };
      const p3 = {
        x: cx + (stem.p3.x + sway * 1.2 + reachDx) * scale,
        y: cy + (stem.p3.y + droop + reachDy) * scale
      };

      ctx.save();
      const stemW = Math.max(1.5, stem.thickness * scale * (1 - witherVal * 0.4));
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = stemW;
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      const segs = 22;
      for (let k = 0; k <= segs; k++) {
        const t = (k / segs) * localGrowth;
        const pt = cubicPoint(p0, p1, p2, p3, t);
        if (k === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Subtle sunlit rib along upper stem curve for volumetric depth
      ctx.strokeStyle = mixHex(palette.stem, '#ffffff', 0.28, 0.35);
      ctx.lineWidth = Math.max(0.6, stemW * 0.36);
      ctx.stroke();
      ctx.restore();

      for (const leaf of stem.leaves) {
        if (localGrowth < leaf.t) continue;
        const leafGrow = easeOutCubic(clamp((localGrowth - leaf.t) / 0.25, 0, 1));
        const pt = cubicPoint(p0, p1, p2, p3, leaf.t);
        const tan = cubicTangent(p0, p1, p2, p3, leaf.t);
        const baseAngle = Math.atan2(tan.y, tan.x);
        drawLeaf(
          ctx,
          pt.x,
          pt.y,
          baseAngle + leaf.side * leaf.tilt,
          leaf.size * scale * leafGrow * (1 - witherVal * 0.5),
          palette,
          alpha
        );
      }

      for (const tendril of stem.tendrils) {
        if (localGrowth < tendril.t) continue;
        const tGrow = easeOutCubic(clamp((localGrowth - tendril.t) / 0.3, 0, 1));
        const pt = cubicPoint(p0, p1, p2, p3, tendril.t);
        const tan = cubicTangent(p0, p1, p2, p3, tendril.t);
        const baseAngle = Math.atan2(tan.y, tan.x);
        drawTendril(
          ctx,
          pt.x,
          pt.y,
          baseAngle,
          tendril.side,
          tendril.radius * scale,
          tendril.turns,
          tGrow,
          palette,
          alpha
        );
      }

      if (stem.hasBloom && localGrowth > 0.45) {
        const tip = cubicPoint(p0, p1, p2, p3, localGrowth);
        const bloomGrow = easeOutCubic(clamp((localGrowth - 0.45) / 0.55, 0, 1));
        const resolvedStyle = flowerStyle === 'mixed' ? stem.mixedVariant : flowerStyle;
        drawBloom(
          ctx,
          tip.x,
          tip.y,
          stem.bloomRadius * scale * bloomGrow * (1 - witherVal * 0.6) * extraBloomPulse,
          stem.bloomPetals,
          stem.bloomRotation + sway * 1.4 + extraBloomSpin,
          palette,
          resolvedStyle,
          alpha
        );
      }
    }
  };

  for (const w of witheringItems) {
    drawItemBotanicals(w, w.lastX, centerY, w.growth, w.wither, w.index);
  }

  for (let i = 0; i < activeItems.length; i++) {
    const item = activeItems[i];
    const w = charWidths[i];
    const cx = cursorX + w / 2;
    item.lastX = cx;

    if (i < visibleCharCount) {
      ctx.save();
      ctx.globalAlpha = globalTextAlpha;
      ctx.fillStyle = palette.text;
      ctx.fillText(item.char, cx, centerY);
      ctx.restore();
      drawItemBotanicals(item, cx, centerY, item.growth, 0, i);
    }

    cursorX += w;
  }

  let placeholderStartX = width / 2;
  if (activeItems.length === 0 && placeholderText) {
    ctx.save();
    const phSize = Math.max(20, Math.round(fontSize * 0.56));
    ctx.font = `italic 500 ${phSize}px "Playfair Display", Georgia, serif`;
    ctx.fillStyle = palette.text;
    ctx.globalAlpha = 0.28;
    const phWidth = ctx.measureText(placeholderText).width;
    placeholderStartX = width / 2 - phWidth / 2 - Math.max(8, phSize * 0.22);
    ctx.fillText(placeholderText, width / 2, centerY);
    ctx.restore();
  }

  if (showCursor) {
    const blink = Math.sin(time * 4.5) > -0.25;
    if (blink) {
      const curX =
        activeItems.length === 0
          ? placeholderText
            ? placeholderStartX
            : width / 2
          : cursorX + fontSize * 0.04;
      const curH = activeItems.length === 0 && placeholderText ? fontSize * 0.58 : fontSize * 0.88;
      ctx.fillStyle = palette.text;
      ctx.fillRect(curX, centerY - curH / 2, Math.max(2, fontSize * 0.028), curH);
    }
  }

  for (const pt of particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fireflies animation overlay
  if (motion && motion.id === 'fireflies') {
    const tau = Math.PI * 2;
    for (let f = 0; f < 14; f++) {
      const phase = f * 1.73;
      const fx = width * (0.12 + 0.76 * (0.5 + 0.5 * Math.sin(loopProgress * tau + phase)));
      const fy = height * (0.18 + 0.64 * (0.5 + 0.5 * Math.cos(loopProgress * tau * 2 + phase * 1.4)));
      const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(loopProgress * tau * 3 + phase));
      const r = Math.max(4, fontSize * 0.14);
      const grad = ctx.createRadialGradient(fx, fy, 1, fx, fy, r);
      grad.addColorStop(0, palette.flowerDetail);
      grad.addColorStop(0.4, palette.flower + 'aa');
      grad.addColorStop(1, palette.flower + '00');
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, tau);
      ctx.fill();
      ctx.restore();
    }
  }

  // Rain animation overlay
  if (motion && motion.id === 'rain') {
    ctx.save();
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = Math.max(1, width * 0.0022);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.45;
    for (let r = 0; r < 28; r++) {
      const rx = ((r * 97 + loopProgress * width * 0.45) % width);
      const ry = ((r * 137 + loopProgress * height * 2.2) % height);
      const len = height * 0.055;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.22, ry + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (motion && motion.id === 'visitor') {
    const p = loopProgress;
    const bx = width * (0.12 + 0.76 * p);
    const by = centerY - fontSize * 0.55 + Math.sin(p * Math.PI * 4) * fontSize * 0.28;
    const bAngle = Math.cos(p * Math.PI * 4) * 0.35 + 0.3;
    const bAlpha = p < 0.1 ? p / 0.1 : p > 0.9 ? (1 - p) / 0.1 : 1;
    drawButterfly(ctx, bx, by, bAngle, Math.max(12, fontSize * 0.13), p * 36, palette, bAlpha);
  } else if (motion && motion.id === 'reveal-bloom') {
    const p = loopProgress;
    const bAlpha = p < 0.12 ? p / 0.12 : p > 0.84 ? Math.max(0, (1 - p) / 0.16) : 1;
    const bx = width * (0.18 + 0.04 * Math.sin(p * Math.PI * 2));
    const by = centerY - fontSize * 0.75 + Math.cos(p * Math.PI * 4) * fontSize * 0.14;
    const bAngle = Math.sin(p * Math.PI * 4) * 0.22;
    drawButterfly(ctx, bx, by, bAngle, Math.max(11, fontSize * 0.12), p * 36, palette, bAlpha);
  } else if (butterfly && butterfly.active) {
    drawButterfly(
      ctx,
      butterfly.x * width,
      butterfly.y * height,
      butterfly.angle,
      Math.max(11, fontSize * 0.12),
      time * 12,
      palette,
      butterfly.alpha
    );
  }

  ctx.restore();
}
