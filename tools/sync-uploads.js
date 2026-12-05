/**
 * Scans the uploads/ directory for image files and updates uploads/manifest.json
 * while preserving existing labels and portrait calibration settings.
 *
 * Usage: node tools/sync-uploads.js
 */
const fs = require('fs');
const path = require('path');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const rootDir = path.join(__dirname, '..');
const uploadsDir = path.join(rootDir, 'uploads');
const manifestPath = path.join(uploadsDir, 'manifest.json');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

let existingImages = [];
if (fs.existsSync(manifestPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    existingImages = Array.isArray(raw) ? raw : Array.isArray(raw.images) ? raw.images : [];
  } catch (err) {
    console.warn('Warning: could not parse existing uploads/manifest.json, starting fresh.');
  }
}

const existingByFile = new Map();
for (const entry of existingImages) {
  if (entry && typeof entry === 'object' && entry.file) {
    existingByFile.set(entry.file, entry);
  }
}

const files = fs
  .readdirSync(uploadsDir, { withFileTypes: true })
  .filter((d) => d.isFile() && IMAGE_EXTS.has(path.extname(d.name).toLowerCase()))
  .map((d) => d.name)
  .sort((a, b) => a.localeCompare(b));

const images = files.map((file) => {
  const prev = existingByFile.get(file);
  const baseName = path.basename(file, path.extname(file)).replace(/[-_]+/g, ' ').trim();
  if (prev) {
    return {
      ...prev,
      file,
      label: prev.label || baseName || file
    };
  }
  return {
    file,
    label: baseName || file
  };
});

fs.writeFileSync(manifestPath, JSON.stringify({ images }, null, 2) + '\n', 'utf8');
console.log(`Synced ${images.length} image(s) to uploads/manifest.json`);
