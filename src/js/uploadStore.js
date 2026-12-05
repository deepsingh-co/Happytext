/**
 * Upload & Showcase storage manager for Type Garden.
 * Combines:
 *  1) Repo `uploads/` folder (manifest.json + HTTP directory listing discovery)
 *  2) Browser file / folder uploads persisted locally via IndexedDB
 *  3) Per-image calibration settings saved in localStorage
 */

const DB_NAME = 'type-garden-uploads';
const DB_VERSION = 1;
const STORE_NAME = 'images';
const CALIB_PREFIX = 'tg-portrait-calib:';
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif)$/i;

export function formatImageLabel(filename) {
  const clean = (filename || 'Portrait').split('/').pop().split('\\').pop();
  const base = clean.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return base || clean;
}

export function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXT_RE.test(file.name || '');
}

export function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function getSavedCalibration(imageId) {
  if (!imageId) return null;
  try {
    const raw = localStorage.getItem(CALIB_PREFIX + imageId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCalibration(imageId, settings) {
  if (!imageId || !settings) return;
  try {
    localStorage.setItem(CALIB_PREFIX + imageId, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

export async function loadLocalUploads() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
        resolve(
          list.map((item) => ({
            ...item,
            settings: getSavedCalibration(item.id) || item.settings || null
          }))
        );
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveLocalUpload(item) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Keep working in memory if IndexedDB is blocked
  }
}

export async function deleteLocalUpload(id) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(CALIB_PREFIX + id);
  } catch {
    // Ignore
  }
}

export async function clearAllLocalUploads() {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function filesToUploadItems(fileList) {
  const imageFiles = Array.from(fileList || []).filter(isImageFile);
  const items = [];
  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    try {
      const src = await readFileAsDataUrl(file);
      const rel = file.webkitRelativePath || file.name;
      const id = `local-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
      const item = {
        id,
        label: formatImageLabel(rel),
        fileName: rel,
        src,
        source: 'upload',
        addedAt: Date.now() + i,
        settings: null
      };
      await saveLocalUpload(item);
      items.push(item);
    } catch {
      // Skip unreadable file
    }
  }
  return items;
}

async function readEntryRecursively(entry) {
  if (!entry) return [];
  if (entry.isFile) {
    return await new Promise((resolve) => {
      entry.file(
        (file) => resolve([file]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    const allEntries = [];
    const readBatch = () =>
      new Promise((resolve) => {
        reader.readEntries(
          (batch) => resolve(batch || []),
          () => resolve([])
        );
      });
    let batch = await readBatch();
    while (batch.length > 0) {
      allEntries.push(...batch);
      batch = await readBatch();
    }
    const nested = [];
    for (const child of allEntries) {
      nested.push(...(await readEntryRecursively(child)));
    }
    return nested;
  }
  return [];
}

export async function extractDroppedImageFiles(dataTransfer) {
  if (!dataTransfer) return [];
  const items = dataTransfer.items;
  if (items && items.length) {
    const entries = [];
    for (const dtItem of items) {
      if (dtItem.kind === 'file' && typeof dtItem.webkitGetAsEntry === 'function') {
        const entry = dtItem.webkitGetAsEntry();
        if (entry) entries.push(entry);
      }
    }
    if (entries.length > 0) {
      const files = [];
      for (const entry of entries) {
        files.push(...(await readEntryRecursively(entry)));
      }
      return files.filter(isImageFile);
    }
  }
  return Array.from(dataTransfer.files || []).filter(isImageFile);
}

/**
 * Discovers images stored in the repo `uploads/` folder:
 *  - Reads `uploads/manifest.json`
 *  - Probes `uploads/` HTML directory listing (available under python/node static servers)
 */
export async function discoverUploadsFolder() {
  const byPath = new Map();

  // 1) Manifest JSON
  try {
    const res = await fetch('uploads/manifest.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const entries = Array.isArray(data) ? data : Array.isArray(data.images) ? data.images : [];
      for (const entry of entries) {
        const rawFile = typeof entry === 'string' ? entry : entry?.file || entry?.src;
        if (!rawFile || !IMAGE_EXT_RE.test(rawFile)) continue;
        const cleanFile = rawFile.replace(/^\/+/, '');
        const src = cleanFile.startsWith('uploads/') ? cleanFile : `uploads/${cleanFile}`;
        const id = `folder:${src}`;
        const savedSettings = getSavedCalibration(id);
        byPath.set(src, {
          id,
          label: (typeof entry === 'object' && entry.label) || formatImageLabel(cleanFile),
          fileName: cleanFile,
          src,
          source: 'folder',
          settings: savedSettings || (typeof entry === 'object' ? entry.settings || null : null)
        });
      }
    }
  } catch {
    // Ignore if unavailable (e.g. file:// protocol)
  }

  // 2) Directory index auto-discovery (works with python -m http.server, npx serve, etc.)
  try {
    const res = await fetch('uploads/', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('text/html')) {
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const anchors = Array.from(doc.querySelectorAll('a[href]'));
      for (const a of anchors) {
        const href = (a.getAttribute('href') || '').split('?')[0].split('#')[0];
        if (!href || href.startsWith('?') || href === '../' || href === './') continue;
        const decoded = decodeURIComponent(href);
        if (!IMAGE_EXT_RE.test(decoded)) continue;
        const cleanName = decoded.replace(/^\/?uploads\//i, '').replace(/^\/+/, '');
        if (!cleanName || cleanName.includes('/')) continue;
        const src = `uploads/${cleanName}`;
        if (!byPath.has(src)) {
          const id = `folder:${src}`;
          byPath.set(src, {
            id,
            label: formatImageLabel(cleanName),
            fileName: cleanName,
            src,
            source: 'folder',
            settings: getSavedCalibration(id) || null
          });
        }
      }
    }
  } catch {
    // Ignore on hosts without directory indexing
  }

  return Array.from(byPath.values());
}
