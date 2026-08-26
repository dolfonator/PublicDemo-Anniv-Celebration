import { createAudioController, resolveSiteAudioElement } from './audio-controller.js';
import { STORY_ACTS, STORY_CLOSING } from './story-acts.js';
import {
  DEMO_META,
  SEED_PHOTOS,
  SEED_LETTERS,
  DEFAULT_FEATURED_IDS,
} from './seed.js';

const $ = (selector) => document.querySelector(selector);

const STORE = Object.freeze({
  letters: 'pearl-public.letters',
  memories: 'pearl-public.memories',
  overrides: 'pearl-public.letterOverrides',
  featured: 'pearl-public.featured',
});

const FEATURED_MIN = 4;
const FEATURED_MAX = 24;
const FEATURED_VISIBLE_MAX = 8;
const STORY_INTERVAL = 10000;
const CINEMA_INTERVAL = 4200;
const SLIDESHOW_INTERVAL = 5000;
const DRAFT_PREFIX = 'pearl-public.letter-draft:';
const MEMORY_MAX_EDGE = 1200;
const MEMORY_JPEG_QUALITY = 0.82;

const elements = {
  hero: $('#hero-photo'),
  secondary: $('#secondary-photo'),
  gallery: $('#featured-gallery'),
  archiveButton: $('#open-archive'),
  archive: $('#archive-dialog'),
  archiveFigure: $('#archive-figure'),
  archiveImage: $('#archive-image'),
  archiveCounter: $('#archive-counter'),
  archiveThumbnails: $('#archive-thumbnails'),
  archivePrevious: $('#archive-previous'),
  archiveNext: $('#archive-next'),
  archiveSlideshow: $('#archive-slideshow'),
  archiveSlideshowIcon: $('#archive-slideshow-icon'),
  archiveCurate: $('#archive-curate'),
  archiveClose: $('#archive-close'),
  archiveSelectionStatus: $('#archive-selection-status'),
  archiveFocus: $('#archive-focus'),
  closeFocus: $('#close-focus'),
  memoryFileInput: $('#memory-file-input'),
  lettersPicker: $('#letter-picker'),
  lettersPrint: $('#letters-print'),
  addLetter: $('#add-letter'),
  letterDialog: $('#letter-dialog'),
  letterDialogTitle: $('#letter-dialog-title'),
  letterForm: $('#letter-form'),
  letterDraftNotice: $('#letter-draft-notice'),
  discardLetterDraft: $('#discard-letter-draft'),
  letterStatus: $('#letter-status'),
  letterEditorActions: $('#letter-editor-actions'),
  letterDelete: $('#letter-delete'),
  letterDeletePanel: $('#letter-delete-panel'),
  letterDeleteCancel: $('#letter-delete-cancel'),
  letterDeleteConfirm: $('#letter-delete-confirm'),
  letterReader: $('#letter-reader'),
  letterReaderMeta: $('#letter-reader-meta'),
  letterReaderTitle: $('#letter-reader-title'),
  letterReaderBody: $('#letter-reader-body'),
  letterReaderPrevious: $('#letter-reader-previous'),
  letterReaderNext: $('#letter-reader-next'),
  letterReaderEdit: $('#letter-reader-edit'),
  siteStatus: $('#site-status'),
  tally: $('#album-tally'),
  cinemaTriggers: Array.from(document.querySelectorAll('.cinema-trigger')),
  cinema: $('#cinema-dialog'),
  cinemaImage: $('#cinema-image'),
  cinemaCounter: $('#cinema-counter'),
  cinemaPlay: $('#cinema-play'),
  cinemaPrevious: $('#cinema-previous'),
  cinemaNext: $('#cinema-next'),
  storySection: $('#story'),
  storyPortrait: $('#story-portrait'),
  storyTriggers: Array.from(document.querySelectorAll('.story-trigger')),
  story: $('#story-dialog'),
  storyArt: $('#story-art'),
  storyPlay: $('#story-play'),
  storyCounter: $('#story-counter'),
  storyActEyebrow: $('#story-act-eyebrow'),
  storyActTitle: $('#story-act-title'),
  storyNarration: $('#story-narration'),
  storyClosing: $('#story-closing'),
  storyPrevious: $('#story-previous'),
  storyNext: $('#story-next'),
  storyRailButtons: Array.from(document.querySelectorAll('[data-story-act]')),
  cinemaHitPad: $('#cinema-hit-pad'),
  storyHitPad: $('#story-hit-pad'),
  archiveHitPad: $('#archive-hit-pad'),
  railHome: $('#rail-home'),
};

const state = {
  photos: [],
  featuredIds: [...DEFAULT_FEATURED_IDS],
  letters: [],
  letterOverrides: {},
  archiveIndex: 0,
  archiveThumbnailsRendered: false,
  slideshowTimer: null,
  cinemaIndex: 0,
  cinemaTimer: null,
  storyIndex: 0,
  storyTimer: null,
  activeLetterId: null,
  archiveSelectionMode: false,
  featuredDraft: new Set(),
  savingFeatured: false,
  editingLetter: null,
  reopenReaderAfterSave: false,
  draftTimer: null,
  uploadingMemory: false,
  ready: false,
};

const returnFocus = new WeakMap();
const returnLocation = new WeakMap();
const archiveThumbnailButtons = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let revealObserver = null;

/* ------------------------- helpers ------------------------- */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

function makeId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function setStatus(message) {
  if (elements.siteStatus) elements.siteStatus.textContent = message || '';
}

function errorMessage(error) {
  return error?.message || 'Something went wrong.';
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return value == null ? fallback : value;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or private mode — local cache is best-effort.
  }
}

function downscaleImage(file, maxEdge = MEMORY_MAX_EDGE, quality = MEMORY_JPEG_QUALITY) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode that image.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        const scale = Math.min(1, maxEdge / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', quality),
            width,
            height,
          });
        } catch (error) {
          reject(error);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function cloneSeedPhoto(photo) {
  return {
    id: photo.id,
    src: photo.src,
    alt: photo.alt,
    caption: photo.caption,
    width: photo.width,
    height: photo.height,
    seed: true,
  };
}

function photoById(id) {
  return state.photos.find((photo) => photo.id === id) || null;
}

function isSeedLetter(letter) {
  return Boolean(letter && (letter.seed || /^seed-letter-/.test(letter.id)));
}

function applyLetterOverrides(seedLetters, overrides) {
  return seedLetters.map((letter) => {
    const patch = overrides[letter.id];
    if (!patch || typeof patch !== 'object') return { ...letter };
    return {
      ...letter,
      title: typeof patch.title === 'string' ? patch.title : letter.title,
      author: typeof patch.author === 'string' ? patch.author : letter.author,
      occasion: typeof patch.occasion === 'string' ? patch.occasion : letter.occasion,
      body: typeof patch.body === 'string' ? patch.body : letter.body,
      seed: true,
    };
  });
}

function sortLetters(letters) {
  return [...letters].sort(
    (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id))
  );
}

function sortPhotos(photos) {
  return [...photos].sort((a, b) => {
    const aSeed = a.seed ? 0 : 1;
    const bSeed = b.seed ? 0 : 1;
    if (aSeed !== bSeed) return aSeed - bSeed;
    return (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));
  });
}

/* ------------------------- mosaic (≤8 + action tile) ------------------------- */

function slot(columnStart, rowStart, columnSpan, rowSpan) {
  return { columnStart, rowStart, columnSpan, rowSpan };
}

function planViewportSlots(count, columns) {
  const layouts = [];
  let row = 1;
  let remaining = count;
  while (remaining > 0) {
    const band = Math.min(remaining, columns === 2 ? 2 : 4);
    if (columns === 12) {
      if (band === 1) layouts.push(slot(1, row, 12, 5));
      else if (band === 2) layouts.push(slot(1, row, 6, 5), slot(7, row, 6, 5));
      else if (band === 3) {
        layouts.push(slot(1, row, 4, 5), slot(5, row, 4, 5), slot(9, row, 4, 5));
      } else {
        layouts.push(
          slot(1, row, 3, 5),
          slot(4, row, 3, 5),
          slot(7, row, 3, 5),
          slot(10, row, 3, 5)
        );
      }
      row += 5;
    } else if (columns === 6) {
      if (band === 1) layouts.push(slot(1, row, 6, 4));
      else if (band === 2) layouts.push(slot(1, row, 3, 4), slot(4, row, 3, 4));
      else if (band === 3) {
        layouts.push(slot(1, row, 2, 4), slot(3, row, 2, 4), slot(5, row, 2, 4));
      } else {
        layouts.push(
          slot(1, row, 3, 4),
          slot(4, row, 3, 4),
          slot(1, row + 4, 3, 4),
          slot(4, row + 4, 3, 4)
        );
        row += 4;
      }
      row += 4;
    } else if (band === 1) {
      layouts.push(slot(1, row, 2, 3));
      row += 3;
    } else {
      layouts.push(slot(1, row, 1, 3), slot(2, row, 1, 3));
      row += 3;
    }
    remaining -= band;
  }
  return layouts.slice(0, count);
}

function planFeaturedMosaic(photos) {
  const count = photos.length;
  const desktop = planViewportSlots(count, 12);
  const tablet = planViewportSlots(count, 6);
  const mobile = planViewportSlots(count, 2);
  return photos.map((photo, index) => ({
    id: photo.id,
    desktop: desktop[index],
    tablet: tablet[index],
    mobile: mobile[index],
  }));
}

function planActionsLayout(mosaic) {
  const nextRow = (viewport) => {
    if (!mosaic.length) return 1;
    return Math.max(...mosaic.map((item) => item[viewport].rowStart + item[viewport].rowSpan - 1)) + 1;
  };
  return {
    desktop: { columnStart: 1, columnSpan: 12, rowStart: nextRow('desktop'), rowSpan: 2 },
    tablet: { columnStart: 1, columnSpan: 6, rowStart: nextRow('tablet'), rowSpan: 2 },
    mobile: { columnStart: 1, columnSpan: 2, rowStart: nextRow('mobile'), rowSpan: 2 },
  };
}

function applyMosaicLayout(node, layout) {
  for (const viewport of ['desktop', 'tablet', 'mobile']) {
    const current = layout[viewport];
    const prefix = '--mosaic-' + viewport + '-';
    node.style.setProperty(prefix + 'column-start', String(current.columnStart));
    node.style.setProperty(prefix + 'column-span', String(current.columnSpan));
    node.style.setProperty(prefix + 'row-start', String(current.rowStart));
    node.style.setProperty(prefix + 'row-span', String(current.rowSpan));
  }
}

/* ------------------------- sync ------------------------- */

const SYNC = (() => {
  const touched = Object.create(null);
  const refreshers = [];

  function touch(key) {
    touched[key] = Date.now();
  }

  function onRefresh(fn) {
    refreshers.push(fn);
  }

  function refreshAll() {
    refreshers.forEach((fn) => {
      try {
        fn();
      } catch (error) {
        console.error(error);
      }
    });
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(path, { ...options, signal: controller.signal });
      let payload = null;
      const text = await response.text();
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }
      if (!response.ok) {
        const message = payload?.error || ('HTTP ' + response.status);
        throw new Error(message);
      }
      return payload;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function push(body) {
    return request('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function pull() {
    const remote = await request('/api/state');
    const localLetters = readJSON(STORE.letters, []);
    const localMemories = readJSON(STORE.memories, []);
    const localOverrides = readJSON(STORE.overrides, {});
    const localFeatured = readJSON(STORE.featured, null);

    const serverLetters = Array.isArray(remote.letters) ? remote.letters : [];
    const serverMemories = Array.isArray(remote.memories) ? remote.memories : [];
    const serverOverrides = remote.letterOverrides && typeof remote.letterOverrides === 'object'
      ? remote.letterOverrides
      : {};

    const letterMap = new Map();
    for (const item of localLetters) {
      if (item?.id) letterMap.set(item.id, item);
    }
    for (const item of serverLetters) {
      if (item?.id) letterMap.set(item.id, item);
    }

    const memoryMap = new Map();
    for (const item of localMemories) {
      if (item?.id) memoryMap.set(item.id, item);
    }
    for (const item of serverMemories) {
      if (item?.id) memoryMap.set(item.id, item);
    }

    const overrides = { ...localOverrides, ...serverOverrides };
    let featured = DEFAULT_FEATURED_IDS.slice();
    if (Object.prototype.hasOwnProperty.call(remote, 'featured')) {
      featured = remote.featured === null
        ? DEFAULT_FEATURED_IDS.slice()
        : (Array.isArray(remote.featured) ? remote.featured : featured);
    } else if (Array.isArray(localFeatured)) {
      featured = localFeatured;
    }

    writeJSON(STORE.letters, [...letterMap.values()]);
    writeJSON(STORE.memories, [...memoryMap.values()]);
    writeJSON(STORE.overrides, overrides);
    writeJSON(STORE.featured, featured);

    return {
      letters: [...letterMap.values()],
      memories: [...memoryMap.values()],
      letterOverrides: overrides,
      featured,
    };
  }

  return {
    touch,
    onRefresh,
    refreshAll,
    pull,
    push,
    pushAdd: (key, item) => {
      touch(key + ':' + item.id);
      return push({ key, op: 'add', item });
    },
    pushUpdate: (key, id, fields) => {
      touch(key + ':' + id);
      return push({ key, op: 'update', id, fields });
    },
    pushRemove: (key, id) => {
      touch(key + ':' + id);
      return push({ key, op: 'remove', id });
    },
    pushOverride: (id, fields) => {
      touch('override:' + id);
      return push({ key: 'letterOverrides', op: 'merge', id, fields });
    },
    pushFeatured: (value) => {
      touch('featured');
      return push({ key: 'featured', op: 'set', value });
    },
  };
})();

/* ------------------------- audio / reveal / dialogs ------------------------- */

function observeReveal(element, index = 0) {
  if (!element || reducedMotion.matches) {
    element?.classList.add('scroll-reveal--visible');
    return;
  }
  element.classList.add('scroll-reveal');
  element.style.setProperty('--reveal-delay', String(Math.min(index, 8) * 40) + 'ms');
  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('scroll-reveal--visible');
        revealObserver.unobserve(entry.target);
      }
    }, { threshold: 0.16, rootMargin: '0px 0px -8% 0px' });
  }
  revealObserver.observe(element);
}

function configureScrollReveal() {
  observeReveal(elements.storySection, 0);
}

function scrollToSiteTop() {
  window.scrollTo({ top: 0, left: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}

function configureChapterRail() {
  elements.railHome?.addEventListener('click', scrollToSiteTop);
  const links = Array.from(document.querySelectorAll('.chapter-nav a'));
  const sections = links
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  function syncCurrent() {
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= 140) current = section;
    }
    for (const link of links) {
      const match = link.getAttribute('href') === '#' + current.id;
      link.setAttribute('aria-current', match ? 'true' : 'false');
    }
  }

  window.addEventListener('scroll', syncCurrent, { passive: true });
  syncCurrent();
}

function openDialog(dialog, trigger) {
  returnFocus.set(dialog, trigger);
  const left = window.scrollX;
  const top = window.scrollY;
  returnLocation.set(dialog, { left, top });
  if (!dialog.open) dialog.showModal();
  window.scrollTo({ left, top, behavior: 'auto' });
  requestAnimationFrame(() => window.scrollTo({ left, top, behavior: 'auto' }));
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

const siteAudio = createAudioController(resolveSiteAudioElement(), {
  onStatus: setStatus,
  onEnded: handleSiteAudioEnded,
});

function resetSiteAudio() {
  siteAudio.reset();
}

function makeSectionMessage(kind, message, retry, label) {
  const wrap = document.createElement('div');
  wrap.className = 'section-message' + (kind === 'error' ? ' section-message--error' : kind === 'loading' ? ' section-message--loading' : '');
  const text = document.createElement('p');
  text.textContent = message;
  wrap.append(text);
  if (typeof retry === 'function') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recovery-button';
    button.textContent = label || 'Try again';
    button.addEventListener('click', () => { void retry(); });
    wrap.append(button);
  }
  return wrap;
}

/* ------------------------- photos / gallery ------------------------- */

function rebuildPhotoList(memories = []) {
  const guest = memories.map((item) => ({
    id: item.id,
    src: item.src,
    alt: item.alt || item.caption || 'Guest memory',
    caption: item.caption || '',
    width: item.width || 1200,
    height: item.height || 1200,
    seed: false,
    createdAt: item.createdAt || 0,
  }));
  state.photos = sortPhotos([...SEED_PHOTOS.map(cloneSeedPhoto), ...guest]);
}

function normalizeFeaturedIds(ids) {
  const unique = [];
  const seen = new Set();
  for (const raw of ids || []) {
    if (!photoById(raw) || seen.has(raw)) continue;
    seen.add(raw);
    unique.push(raw);
  }
  if (unique.length >= FEATURED_MIN) return unique.slice(0, FEATURED_MAX);
  const fallback = [];
  for (const photo of state.photos) {
    if (fallback.length >= FEATURED_VISIBLE_MAX) break;
    if (!seen.has(photo.id)) fallback.push(photo.id);
  }
  const merged = [...unique, ...fallback.filter((id) => !seen.has(id))];
  return merged.slice(0, Math.max(FEATURED_VISIBLE_MAX, FEATURED_MIN));
}

function renderTally() {
  const photos = state.photos.length;
  const letters = state.letters.length;
  elements.tally.textContent = String(photos) + ' memories · ' + String(letters) + (letters === 1 ? ' letter' : ' letters');
}

function makePhotoImage(photo, loading = 'lazy') {
  const image = document.createElement('img');
  image.src = photo.src;
  image.alt = photo.alt || '';
  image.width = photo.width || 864;
  image.height = photo.height || 1152;
  image.loading = loading;
  image.decoding = 'async';
  return image;
}

function appendFeaturedGalleryActions(fragment, mosaic) {
  const card = document.createElement('div');
  card.className = 'photo-card featured-gallery-actions';
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', 'Open the archive or play the album');
  applyMosaicLayout(card, planActionsLayout(mosaic));

  const archiveButton = document.createElement('button');
  archiveButton.className = 'outline-button';
  archiveButton.type = 'button';
  archiveButton.textContent = 'Full archive';
  archiveButton.addEventListener('click', () => openArchive(state.photos[0]?.id, archiveButton, false));

  const cinemaButton = document.createElement('button');
  cinemaButton.className = 'solid-button';
  cinemaButton.type = 'button';
  cinemaButton.textContent = 'Play album';
  cinemaButton.addEventListener('click', () => openCinema(cinemaButton));

  card.append(archiveButton, cinemaButton);
  fragment.append(card);
  observeReveal(card, mosaic.length);
}

function renderFeaturedGallery() {
  const selected = state.featuredIds.map(photoById).filter(Boolean).slice(0, FEATURED_VISIBLE_MAX);
  if (!selected.length) {
    elements.gallery.replaceChildren(makeSectionMessage('loading', 'Gathering the featured memories…'));
    return;
  }
  const mosaic = planFeaturedMosaic(selected);
  const fragment = document.createDocumentFragment();
  selected.forEach((photo, index) => {
    const button = document.createElement('button');
    button.className = 'photo-card';
    button.type = 'button';
    button.dataset.photoId = photo.id;
    applyMosaicLayout(button, mosaic[index]);
    button.append(makePhotoImage(photo, index < 2 ? 'eager' : 'lazy'));
    button.addEventListener('click', () => openArchive(photo.id, button));
    fragment.append(button);
    observeReveal(button, index);
  });
  appendFeaturedGalleryActions(fragment, mosaic);
  elements.gallery.replaceChildren(fragment);
  setStatus('Showing ' + String(selected.length) + ' featured memories.');
}

/* ------------------------- archive ------------------------- */

function updateArchiveCurrent(crossfade = false) {
  const photo = state.photos[state.archiveIndex];
  if (!photo) return;
  elements.archiveImage.classList.remove('archive-image--crossfading');
  elements.archiveImage.src = photo.src;
  elements.archiveImage.alt = photo.alt || '';
  elements.archiveImage.width = photo.width || 864;
  elements.archiveImage.height = photo.height || 1152;
  elements.archiveFigure.style.setProperty('--photo-ratio', String(photo.width || 864) + ' / ' + String(photo.height || 1152));
  elements.archiveCounter.textContent = String(state.archiveIndex + 1) + ' of ' + String(state.photos.length)
    + (photo.caption ? ' · ' + photo.caption : '');
  for (const [id, button] of archiveThumbnailButtons) {
    button.setAttribute('aria-current', id === photo.id ? 'true' : 'false');
  }
  archiveThumbnailButtons.get(photo.id)?.scrollIntoView({ block: 'nearest' });
  if (crossfade && !reducedMotion.matches) {
    requestAnimationFrame(() => elements.archiveImage.classList.add('archive-image--crossfading'));
  }
  layoutMusicHitPads();
}

function renderArchiveThumbnails(force = false) {
  if (state.archiveThumbnailsRendered && !force) {
    updateArchiveSelectionUi();
    return;
  }
  archiveThumbnailButtons.clear();
  const fragment = document.createDocumentFragment();
  for (const photo of state.photos) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.photoId = photo.id;
    button.append(makePhotoImage(photo));
    button.addEventListener('click', () => handleArchiveThumbnailClick(photo));
    archiveThumbnailButtons.set(photo.id, button);
    fragment.append(button);
  }
  elements.archiveThumbnails.replaceChildren(fragment);
  state.archiveThumbnailsRendered = true;
  updateArchiveSelectionUi();
}

function setArchiveSelectionMessage(message = null, error = false) {
  const status = elements.archiveSelectionStatus;
  if (!state.archiveSelectionMode) {
    status.hidden = true;
    status.textContent = '';
    status.classList.remove('archive-selection-status--error');
    return;
  }
  status.hidden = false;
  status.textContent = message ?? (
    String(state.featuredDraft.size) + ' selected. Choose between '
    + String(FEATURED_MIN) + ' and ' + String(FEATURED_MAX) + '.'
  );
  status.classList.toggle('archive-selection-status--error', error);
}

function updateArchiveSelectionUi(message = null, error = false) {
  const selecting = state.archiveSelectionMode;
  const valid = state.featuredDraft.size >= FEATURED_MIN && state.featuredDraft.size <= FEATURED_MAX;
  elements.archiveCurate.textContent = selecting
    ? (state.savingFeatured ? 'Saving…' : 'Confirm')
    : 'Choose featured';
  elements.archiveCurate.disabled = selecting
    ? state.savingFeatured || !valid
    : !state.photos.length;
  elements.archiveSlideshow.hidden = selecting;
  elements.archiveClose.disabled = state.savingFeatured;
  if (elements.memoryFileInput) {
    elements.memoryFileInput.disabled = state.savingFeatured || state.uploadingMemory;
  }
  for (const [id, button] of archiveThumbnailButtons) {
    button.disabled = state.savingFeatured;
    if (selecting) {
      button.removeAttribute('aria-current');
      button.setAttribute('aria-pressed', String(state.featuredDraft.has(id)));
    } else {
      button.removeAttribute('aria-pressed');
    }
  }
  setArchiveSelectionMessage(message, error);
}

function handleArchiveThumbnailClick(photo) {
  if (state.archiveSelectionMode) {
    if (state.savingFeatured) return;
    if (state.featuredDraft.has(photo.id)) state.featuredDraft.delete(photo.id);
    else state.featuredDraft.add(photo.id);
    updateArchiveSelectionUi();
    return;
  }
  stopSlideshow();
  state.archiveIndex = Math.max(0, state.photos.findIndex((item) => item.id === photo.id));
  updateArchiveCurrent();
  openFocus();
}

function enterArchiveSelectionMode() {
  if (!state.photos.length || state.savingFeatured) return;
  stopSlideshow();
  closeFocus();
  state.archiveSelectionMode = true;
  state.featuredDraft = new Set(state.featuredIds);
  updateArchiveSelectionUi();
}

function resetArchiveSelectionMode() {
  state.archiveSelectionMode = false;
  state.featuredDraft = new Set();
  state.savingFeatured = false;
  updateArchiveSelectionUi();
}

function moveArchive(delta, manual = true) {
  if (!state.photos.length) return;
  if (manual) stopSlideshow();
  state.archiveIndex = (state.archiveIndex + delta + state.photos.length) % state.photos.length;
  updateArchiveCurrent(!manual);
}

function openFocus({ stealFocus = true } = {}) {
  elements.archiveFocus.hidden = false;
  if (stealFocus) elements.closeFocus?.focus();
  requestAnimationFrame(layoutMusicHitPads);
}

function closeFocus() {
  stopSlideshow();
  resetSiteAudio();
  elements.archiveFocus.hidden = true;
  elements.archiveImage.src = '/favicon.svg';
  elements.archiveImage.alt = '';
}

function openArchive(id, trigger, focused = true) {
  if (!state.photos.length) return;
  resetArchiveSelectionMode();
  const index = state.photos.findIndex((photo) => photo.id === id);
  state.archiveIndex = index >= 0 ? index : 0;
  renderArchiveThumbnails();
  openDialog(elements.archive, trigger);
  if (focused) {
    updateArchiveCurrent();
    openFocus();
  } else {
    elements.archiveFocus.hidden = true;
  }
}

function updateSlideshowControl() {
  const playing = state.slideshowTimer !== null;
  elements.archiveSlideshow.setAttribute('aria-pressed', String(playing));
  elements.archiveSlideshow.setAttribute('aria-label', playing ? 'Pause the slideshow' : 'Play the slideshow');
  elements.archiveSlideshowIcon.textContent = playing ? 'Ⅱ' : '▶';
}

function stopSlideshow() {
  if (state.slideshowTimer === null) return;
  window.clearInterval(state.slideshowTimer);
  state.slideshowTimer = null;
  siteAudio.pause();
  updateSlideshowControl();
  setStatus('Slideshow paused.');
}

function toggleSlideshow() {
  if (state.slideshowTimer !== null) {
    stopSlideshow();
    return;
  }
  if (elements.archiveFocus.hidden) {
    updateArchiveCurrent();
    openFocus({ stealFocus: false });
  }
  state.slideshowTimer = window.setInterval(() => moveArchive(1, false), SLIDESHOW_INTERVAL);
  updateSlideshowControl();
  setStatus('Slideshow playing. Photos advance every 5 seconds.');
  siteAudio.play('album');
}

async function saveFeaturedSelection() {
  if (!state.archiveSelectionMode || state.savingFeatured) return;
  if (state.featuredDraft.size < FEATURED_MIN || state.featuredDraft.size > FEATURED_MAX) return;
  state.savingFeatured = true;
  updateArchiveSelectionUi('Saving featured memories…');
  const next = [...state.featuredDraft];
  try {
    await SYNC.pushFeatured(next);
    state.featuredIds = next;
    writeJSON(STORE.featured, next);
    renderFeaturedGallery();
    state.savingFeatured = false;
    resetArchiveSelectionMode();
    returnFocus.set(elements.archive, elements.archiveButton);
    returnLocation.set(elements.archive, { left: window.scrollX, top: window.scrollY });
    closeDialog(elements.archive);
    setStatus('The shared featured gallery was updated.');
  } catch (error) {
    state.savingFeatured = false;
    // Keep a local draft so the demo still works offline.
    state.featuredIds = next;
    writeJSON(STORE.featured, next);
    renderFeaturedGallery();
    updateArchiveSelectionUi(errorMessage(error) + ' Saved locally for now.', true);
  }
}

async function handleMemoryUpload(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || state.uploadingMemory) return;
  if (!file.type.startsWith('image/')) {
    setStatus('Please choose an image file.');
    return;
  }
  state.uploadingMemory = true;
  setStatus('Preparing memory…');
  try {
    const scaled = await downscaleImage(file);
    const item = {
      id: makeId(),
      src: scaled.dataUrl,
      alt: 'Guest memory',
      caption: 'A shared memory',
      width: scaled.width,
      height: scaled.height,
      seed: false,
      createdAt: Date.now(),
    };
    let saved = item;
    let synced = false;
    try {
      const response = await SYNC.pushAdd('memories', item);
      saved = response?.item || item;
      synced = true;
    } catch (error) {
      setStatus(errorMessage(error) + ' Kept locally for now.');
    }
    const memories = readJSON(STORE.memories, []);
    memories.push(saved);
    writeJSON(STORE.memories, memories);
    rebuildPhotoList(memories);
    state.archiveThumbnailsRendered = false;
    renderArchiveThumbnails(true);
    renderFeaturedGallery();
    renderTally();
    const index = state.photos.findIndex((photo) => photo.id === saved.id);
    if (index >= 0) {
      state.archiveIndex = index;
      updateArchiveCurrent();
      openFocus();
    }
    if (synced) setStatus('Memory added to the shared album.');
  } catch (error) {
    setStatus(errorMessage(error));
  } finally {
    state.uploadingMemory = false;
    updateArchiveSelectionUi();
  }
}

/* ------------------------- letters ------------------------- */

function composeLetters(guestLetters, overrides) {
  const seeds = applyLetterOverrides(SEED_LETTERS, overrides || {});
  const guests = (guestLetters || []).filter((letter) => letter && !isSeedLetter(letter));
  return sortLetters([...seeds, ...guests]);
}

function activeLetter() {
  return state.letters.find((letter) => letter.id === state.activeLetterId) || null;
}

function letterListButton(id) {
  return elements.lettersPicker.querySelector('[data-letter-id="' + CSS.escape(id) + '"]');
}

function letterMetaText(letter) {
  return [letter.author, letter.occasion].filter(Boolean).join(' · ') || 'With love';
}

function fillLettersPrint() {
  if (!elements.lettersPrint) return;
  if (!state.letters.length) {
    elements.lettersPrint.replaceChildren();
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const letter of state.letters) {
    const article = document.createElement('article');
    article.className = 'letter-print-item';
    const meta = document.createElement('p');
    meta.className = 'letter-meta';
    meta.textContent = letterMetaText(letter);
    const title = document.createElement('h3');
    title.className = 'letter-title';
    title.textContent = letter.title || 'A letter for you';
    const body = document.createElement('p');
    body.className = 'letter-body';
    body.textContent = letter.body || '';
    article.append(meta, title, body);
    fragment.append(article);
  }
  elements.lettersPrint.replaceChildren(fragment);
}

function fillLetterReader(letter) {
  elements.letterReaderMeta.textContent = letterMetaText(letter);
  elements.letterReaderTitle.textContent = letter.title || 'A letter for you';
  elements.letterReaderBody.textContent = letter.body || '';
  const few = state.letters.length < 2;
  elements.letterReaderPrevious.hidden = few;
  elements.letterReaderNext.hidden = few;
  elements.letterReaderPrevious.disabled = few;
  elements.letterReaderNext.disabled = few;
}

function openLetterReader(letter, trigger) {
  if (!letter) return;
  state.activeLetterId = letter.id;
  fillLetterReader(letter);
  openDialog(elements.letterReader, trigger);
}

function moveLetter(delta) {
  const length = state.letters.length;
  if (length < 2) return;
  const index = state.letters.findIndex((letter) => letter.id === state.activeLetterId);
  const currentIndex = index >= 0 ? index : 0;
  const next = state.letters[(currentIndex + delta + length) % length];
  state.activeLetterId = next.id;
  fillLetterReader(next);
  const button = letterListButton(next.id);
  if (button) returnFocus.set(elements.letterReader, button);
}

function renderLetters() {
  elements.lettersPicker.setAttribute('aria-busy', 'false');
  if (state.activeLetterId && !activeLetter()) state.activeLetterId = null;

  if (!state.letters.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'The first letter is waiting to be written.';
    elements.lettersPicker.replaceChildren(empty);
    fillLettersPrint();
    renderTally();
    return;
  }

  const picker = document.createDocumentFragment();
  for (const letter of state.letters) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.letterId = letter.id;
    const title = document.createElement('span');
    title.className = 'letter-picker-title';
    title.textContent = letter.title || 'A letter for you';
    const author = document.createElement('span');
    author.className = 'letter-picker-author';
    author.textContent = letter.author || 'With love';
    button.append(title, author);
    button.addEventListener('click', () => openLetterReader(letter, button));
    picker.append(button);
  }
  elements.lettersPicker.replaceChildren(picker);
  fillLettersPrint();
  renderTally();

  if (elements.letterReader.open) {
    const current = activeLetter();
    if (current) fillLetterReader(current);
    else closeDialog(elements.letterReader);
  }
}

function populateLetterForm(letter) {
  elements.letterForm.elements.title.value = letter?.title ?? '';
  elements.letterForm.elements.author.value = letter?.author ?? '';
  elements.letterForm.elements.occasion.value = letter?.occasion ?? '';
  elements.letterForm.elements.body.value = letter?.body ?? '';
}

function draftKey(letter = state.editingLetter) {
  return DRAFT_PREFIX + (letter?.id ?? 'new');
}

function readDraft(key) {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const draft = JSON.parse(stored);
    if (!draft || typeof draft !== 'object') return null;
    const fields = ['title', 'author', 'occasion', 'body'];
    if (fields.some((field) => typeof draft[field] !== 'string')) return null;
    return draft;
  } catch {
    return null;
  }
}

function writeDraft(key, draft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

function clearDraft(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function cancelDraftTimer() {
  if (state.draftTimer === null) return;
  window.clearTimeout(state.draftTimer);
  state.draftTimer = null;
}

function draftContents() {
  return Object.fromEntries(new FormData(elements.letterForm).entries());
}

function flushDraftSave() {
  if (state.draftTimer === null) return;
  cancelDraftTimer();
  writeDraft(draftKey(), draftContents());
}

function scheduleDraftSave() {
  cancelDraftTimer();
  const key = draftKey();
  state.draftTimer = window.setTimeout(() => {
    writeDraft(key, draftContents());
    state.draftTimer = null;
  }, 300);
}

function discardLetterDraft() {
  cancelDraftTimer();
  clearDraft(draftKey());
  populateLetterForm(state.editingLetter);
  elements.letterDraftNotice.hidden = true;
  elements.letterForm.elements.title.focus();
}

function resetLetterDeleteUi() {
  elements.letterDeletePanel.hidden = true;
  elements.letterEditorActions.hidden = false;
  const canDelete = Boolean(state.editingLetter) && !isSeedLetter(state.editingLetter);
  elements.letterDelete.hidden = !canDelete;
}

function showLetterDeleteConfirm() {
  if (!state.editingLetter || isSeedLetter(state.editingLetter)) return;
  elements.letterStatus.textContent = '';
  elements.letterEditorActions.hidden = true;
  elements.letterDeletePanel.hidden = false;
  elements.letterDeleteCancel.focus();
}

function openLetterEditor(letter, trigger) {
  flushDraftSave();
  state.editingLetter = letter;
  elements.letterForm.reset();
  elements.letterStatus.textContent = '';
  elements.letterDraftNotice.hidden = true;
  elements.letterDialogTitle.textContent = letter ? 'Edit this letter' : 'Add a letter';
  populateLetterForm(letter);
  const draft = readDraft(draftKey(letter));
  if (draft) {
    populateLetterForm(draft);
    elements.letterDraftNotice.hidden = false;
  }
  resetLetterDeleteUi();
  openDialog(elements.letterDialog, trigger);
  requestAnimationFrame(() => elements.letterForm.elements.title.focus());
}

async function saveLetter(event) {
  event.preventDefault();
  elements.letterStatus.textContent = '';
  const contents = Object.fromEntries(new FormData(elements.letterForm).entries());
  if (!String(contents.body || '').trim()) {
    elements.letterStatus.textContent = 'A letter needs a body.';
    return;
  }
  const editing = state.editingLetter;
  const shouldReopenReader = state.reopenReaderAfterSave;

  try {
    let saved;
    if (editing && isSeedLetter(editing)) {
      await SYNC.pushOverride(editing.id, contents);
      const overrides = { ...state.letterOverrides, [editing.id]: contents };
      state.letterOverrides = overrides;
      writeJSON(STORE.overrides, overrides);
      saved = {
        ...editing,
        ...contents,
        seed: true,
      };
      state.letters = composeLetters(readJSON(STORE.letters, []), overrides);
    } else if (editing) {
      const response = await SYNC.pushUpdate('letters', editing.id, contents);
      saved = response?.item || { ...editing, ...contents, updatedAt: Date.now() };
      const letters = readJSON(STORE.letters, []).filter((letter) => letter.id !== saved.id);
      letters.push(saved);
      writeJSON(STORE.letters, letters);
      state.letters = composeLetters(letters, state.letterOverrides);
    } else {
      const item = { id: makeId(), ...contents, seed: false };
      const response = await SYNC.pushAdd('letters', item);
      saved = response?.item || { ...item, createdAt: Date.now() };
      const letters = readJSON(STORE.letters, []);
      letters.push(saved);
      writeJSON(STORE.letters, letters);
      state.letters = composeLetters(letters, state.letterOverrides);
    }

    state.activeLetterId = saved.id;
    state.reopenReaderAfterSave = false;
    cancelDraftTimer();
    clearDraft(draftKey(editing));
    elements.letterDraftNotice.hidden = true;
    renderLetters();
    closeDialog(elements.letterDialog);
    setStatus(editing ? 'Letter updated.' : 'Letter added.');
    if (shouldReopenReader) {
      openLetterReader(
        state.letters.find((letter) => letter.id === saved.id),
        letterListButton(saved.id)
      );
    }
  } catch (error) {
    // Local fallback so the public demo remains usable without the API.
    if (editing && isSeedLetter(editing)) {
      const overrides = { ...state.letterOverrides, [editing.id]: contents };
      state.letterOverrides = overrides;
      writeJSON(STORE.overrides, overrides);
      state.letters = composeLetters(readJSON(STORE.letters, []), overrides);
    } else if (editing) {
      const saved = { ...editing, ...contents, updatedAt: Date.now() };
      const letters = readJSON(STORE.letters, []).filter((letter) => letter.id !== saved.id);
      letters.push(saved);
      writeJSON(STORE.letters, letters);
      state.letters = composeLetters(letters, state.letterOverrides);
      state.activeLetterId = saved.id;
    } else {
      const saved = { id: makeId(), ...contents, seed: false, createdAt: Date.now() };
      const letters = readJSON(STORE.letters, []);
      letters.push(saved);
      writeJSON(STORE.letters, letters);
      state.letters = composeLetters(letters, state.letterOverrides);
      state.activeLetterId = saved.id;
    }
    cancelDraftTimer();
    clearDraft(draftKey(editing));
    renderLetters();
    closeDialog(elements.letterDialog);
    setStatus(errorMessage(error) + ' Saved locally for now.');
    if (shouldReopenReader && state.activeLetterId) {
      openLetterReader(activeLetter(), letterListButton(state.activeLetterId));
    }
  }
}

async function deleteLetter() {
  const editing = state.editingLetter;
  if (!editing || isSeedLetter(editing)) return;
  elements.letterStatus.textContent = '';
  try {
    await SYNC.pushRemove('letters', editing.id);
  } catch (error) {
    elements.letterStatus.textContent = errorMessage(error);
    // Still remove locally so the UI can recover.
  }
  const deletedId = editing.id;
  const letters = readJSON(STORE.letters, []).filter((letter) => letter.id !== deletedId);
  writeJSON(STORE.letters, letters);
  state.letters = composeLetters(letters, state.letterOverrides);
  if (state.activeLetterId === deletedId) state.activeLetterId = null;
  state.reopenReaderAfterSave = false;
  cancelDraftTimer();
  clearDraft(draftKey(editing));
  state.editingLetter = null;
  elements.letterDraftNotice.hidden = true;
  closeDialog(elements.letterDialog);
  if (elements.letterReader.open) closeDialog(elements.letterReader);
  renderLetters();
  setStatus('Letter deleted.');
}

function editLetterFromReader() {
  const letter = activeLetter();
  if (!letter) return;
  const listButton = letterListButton(letter.id);
  state.reopenReaderAfterSave = true;
  closeDialog(elements.letterReader);
  openLetterEditor(letter, listButton ?? elements.letterReaderEdit);
}

function configureLetterReader() {
  elements.letterReaderPrevious.addEventListener('click', () => moveLetter(-1));
  elements.letterReaderNext.addEventListener('click', () => moveLetter(1));
  elements.letterReaderEdit.addEventListener('click', editLetterFromReader);
  elements.letterDelete.addEventListener('click', showLetterDeleteConfirm);
  elements.letterDeleteCancel.addEventListener('click', resetLetterDeleteUi);
  elements.letterDeleteConfirm.addEventListener('click', () => { void deleteLetter(); });
  document.addEventListener('keydown', (event) => {
    if (!elements.letterReader.open || elements.letterDialog.open) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    moveLetter(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

/* ------------------------- cinema / story ------------------------- */

function objectFitContainRect(img) {
  const box = img.getBoundingClientRect();
  const naturalWidth = img.naturalWidth || Number(img.getAttribute('width')) || 0;
  const naturalHeight = img.naturalHeight || Number(img.getAttribute('height')) || 0;
  if (!naturalWidth || !naturalHeight || !box.width || !box.height) {
    return { left: box.left, top: box.top, width: 0, height: 0 };
  }
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return {
    left: box.left + (box.width - width) / 2,
    top: box.top + (box.height - height) / 2,
    width,
    height,
  };
}

function setPhotoHitPad(pad, img) {
  if (!pad || !img) return;
  const parent = pad.offsetParent;
  if (!parent) {
    pad.style.width = '0px';
    pad.style.height = '0px';
    return;
  }
  const parentBox = parent.getBoundingClientRect();
  const rect = objectFitContainRect(img);
  pad.style.left = (rect.left - parentBox.left) + 'px';
  pad.style.top = (rect.top - parentBox.top) + 'px';
  pad.style.width = rect.width + 'px';
  pad.style.height = rect.height + 'px';
}

function layoutMusicHitPads() {
  if (elements.cinema?.open) setPhotoHitPad(elements.cinemaHitPad, elements.cinemaImage);
  if (elements.story?.open) setPhotoHitPad(elements.storyHitPad, elements.storyArt);
  if (elements.archiveFocus && !elements.archiveFocus.hidden) {
    setPhotoHitPad(elements.archiveHitPad, elements.archiveImage);
  }
}

function pauseAllPlaybackForVisibility() {
  if (state.slideshowTimer !== null) stopSlideshow();
  if (state.cinemaTimer !== null) setCinemaPlaying(false);
  if (state.storyTimer !== null) setStoryPlaying(false);
  siteAudio.pause();
}

function cinemaPhotos() {
  const featured = state.featuredIds.map(photoById).filter(Boolean);
  return featured.length ? featured : state.photos;
}

function updateCinema() {
  const photos = cinemaPhotos();
  if (!photos.length) return;
  const photo = photos[state.cinemaIndex % photos.length];
  elements.cinemaImage.src = photo.src;
  elements.cinemaImage.alt = photo.alt || '';
  elements.cinemaImage.width = photo.width || 864;
  elements.cinemaImage.height = photo.height || 1152;
  elements.cinemaCounter.textContent = String((state.cinemaIndex % photos.length) + 1) + ' / ' + String(photos.length);
  layoutMusicHitPads();
}

function moveCinema(delta) {
  const total = cinemaPhotos().length;
  if (!total) return;
  state.cinemaIndex = (state.cinemaIndex + delta + total) % total;
  updateCinema();
}

function setCinemaPlaying(playing) {
  if (state.cinemaTimer !== null) {
    window.clearInterval(state.cinemaTimer);
    state.cinemaTimer = null;
  }
  if (playing) {
    state.cinemaTimer = window.setInterval(() => moveCinema(1), CINEMA_INTERVAL);
    siteAudio.play('album');
  } else {
    siteAudio.pause();
  }
  elements.cinemaPlay.setAttribute('aria-pressed', playing ? 'false' : 'true');
  elements.cinemaPlay.textContent = playing ? 'Pause' : 'Play';
}

function openCinema(trigger) {
  if (!state.photos.length) return;
  state.cinemaIndex = 0;
  updateCinema();
  openDialog(elements.cinema, trigger);
  setCinemaPlaying(true);
  requestAnimationFrame(layoutMusicHitPads);
  setStatus('Cinematic mode opened. Photos advance until you use a control.');
}

function configureCinema() {
  for (const trigger of elements.cinemaTriggers) {
    trigger.addEventListener('click', () => openCinema(trigger));
  }
  elements.cinemaPlay.addEventListener('click', () => setCinemaPlaying(state.cinemaTimer === null));
  elements.cinemaPrevious.addEventListener('click', () => { setCinemaPlaying(false); moveCinema(-1); });
  elements.cinemaNext.addEventListener('click', () => { setCinemaPlaying(false); moveCinema(1); });
  elements.cinemaHitPad.addEventListener('click', () => setCinemaPlaying(false));
  document.addEventListener('keydown', (event) => {
    if (!elements.cinema.open || !state.photos.length) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setCinemaPlaying(false);
    moveCinema(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

function updateStory() {
  const act = STORY_ACTS[state.storyIndex];
  const total = STORY_ACTS.length;
  elements.storyArt.srcset = act.artSmall + ' 720w, ' + act.art + ' 864w';
  elements.storyArt.sizes = '(max-width: 960px) 100vw, min(96vw, 1280px)';
  elements.storyArt.src = act.art;
  elements.storyArt.width = 864;
  elements.storyArt.height = 1152;
  elements.storyArt.alt = '';
  elements.storyActEyebrow.textContent = act.eyebrow;
  elements.storyActTitle.textContent = act.title;
  elements.storyNarration.textContent = act.narration;
  elements.storyCounter.textContent = 'Act ' + String(state.storyIndex + 1) + ' of ' + String(total);
  if (state.storyIndex === total - 1) {
    elements.storyClosing.hidden = false;
    elements.storyClosing.textContent = STORY_CLOSING;
  } else {
    elements.storyClosing.hidden = true;
    elements.storyClosing.textContent = '';
  }
  for (const button of elements.storyRailButtons) {
    const index = Number(button.dataset.storyAct);
    button.setAttribute('aria-current', index === state.storyIndex ? 'true' : 'false');
  }
  setStatus(act.eyebrow + ': ' + act.title);
  layoutMusicHitPads();
}

function moveStory(delta) {
  const next = state.storyIndex + delta;
  if (next < 0) return;
  if (next >= STORY_ACTS.length) {
    state.storyIndex = STORY_ACTS.length - 1;
    updateStory();
    setStoryPlaying(false);
    return;
  }
  state.storyIndex = next;
  updateStory();
}

function markStoryPlaybackStopped() {
  if (state.storyTimer !== null) {
    window.clearInterval(state.storyTimer);
    state.storyTimer = null;
  }
  elements.storyPlay.setAttribute('aria-pressed', 'true');
  elements.storyPlay.textContent = 'Play';
}

function handleSiteAudioEnded(kind) {
  if (kind === 'story') markStoryPlaybackStopped();
}

function advanceStory() {
  if (state.storyIndex >= STORY_ACTS.length - 1) {
    if (state.storyTimer !== null) {
      window.clearInterval(state.storyTimer);
      state.storyTimer = null;
    }
    updateStory();
    return;
  }
  state.storyIndex += 1;
  updateStory();
}

function setStoryPlaying(playing) {
  if (state.storyTimer !== null) {
    window.clearInterval(state.storyTimer);
    state.storyTimer = null;
  }
  if (playing) {
    state.storyTimer = window.setInterval(advanceStory, STORY_INTERVAL);
    siteAudio.play('story');
  } else {
    siteAudio.pause();
  }
  elements.storyPlay.setAttribute('aria-pressed', playing ? 'false' : 'true');
  elements.storyPlay.textContent = playing ? 'Pause' : 'Play';
}

function openStory(trigger) {
  state.storyIndex = 0;
  siteAudio.reset();
  setStoryPlaying(true);
  updateStory();
  openDialog(elements.story, trigger);
  requestAnimationFrame(layoutMusicHitPads);
  elements.storyPlay.focus({ preventScroll: true });
  setStatus('The story opened. Acts advance until you use a control.');
}

function configureStory() {
  for (const trigger of elements.storyTriggers) {
    trigger.addEventListener('click', () => openStory(trigger));
  }
  elements.storyPlay.addEventListener('click', () => setStoryPlaying(state.storyTimer === null));
  elements.storyPrevious.addEventListener('click', () => { setStoryPlaying(false); moveStory(-1); });
  elements.storyNext.addEventListener('click', () => { setStoryPlaying(false); moveStory(1); });
  elements.storyHitPad.addEventListener('click', () => setStoryPlaying(false));
  for (const button of elements.storyRailButtons) {
    button.addEventListener('click', () => {
      setStoryPlaying(false);
      state.storyIndex = Number(button.dataset.storyAct);
      updateStory();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (!elements.story.open) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setStoryPlaying(false);
    moveStory(event.key === 'ArrowLeft' ? -1 : 1);
  });
}

function configureDialogs() {
  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => closeDialog($('#' + button.dataset.closeDialog)));
  });
  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => {
      if (dialog === elements.archive) {
        stopSlideshow();
        closeFocus();
        if (state.archiveSelectionMode) resetArchiveSelectionMode();
      }
      if (dialog === elements.cinema) {
        setCinemaPlaying(false);
        resetSiteAudio();
        elements.cinemaImage.src = '/favicon.svg';
        elements.cinemaImage.alt = '';
      }
      if (dialog === elements.story) {
        setStoryPlaying(false);
        resetSiteAudio();
        elements.storyArt.removeAttribute('srcset');
        elements.storyArt.removeAttribute('sizes');
        elements.storyArt.src = '/favicon.svg';
        elements.storyArt.alt = '';
      }
      if (dialog === elements.letterDialog) {
        flushDraftSave();
        state.reopenReaderAfterSave = false;
        resetLetterDeleteUi();
      }
      if (dialog === elements.letterReader) {
        elements.letterReaderMeta.textContent = '';
        elements.letterReaderTitle.textContent = '';
        elements.letterReaderBody.textContent = '';
      }
      const trigger = returnFocus.get(dialog);
      if (trigger instanceof HTMLElement && document.contains(trigger)) {
        trigger.focus({ preventScroll: true });
      }
      const location = returnLocation.get(dialog);
      if (location) window.scrollTo({ left: location.left, top: location.top, behavior: 'auto' });
    });
    if (dialog === elements.archive || dialog === elements.letterDialog || dialog === elements.letterReader) {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog && !state.savingFeatured) closeDialog(dialog);
      });
    }
  });
}

function configureArchiveControls() {
  elements.archiveButton.addEventListener('click', () => {
    openArchive(state.photos[0]?.id, elements.archiveButton, false);
  });
  elements.archiveSlideshow.addEventListener('click', toggleSlideshow);
  elements.archivePrevious.addEventListener('click', () => moveArchive(-1));
  elements.archiveNext.addEventListener('click', () => moveArchive(1));
  elements.closeFocus.addEventListener('click', () => {
    closeFocus();
    archiveThumbnailButtons.get(state.photos[state.archiveIndex]?.id)?.focus();
  });
  elements.archiveCurate.addEventListener('click', () => {
    if (state.archiveSelectionMode) void saveFeaturedSelection();
    else enterArchiveSelectionMode();
  });
  elements.memoryFileInput?.addEventListener('change', (event) => {
    void handleMemoryUpload(event);
  });

  let pointerStart = null;
  elements.archiveHitPad.addEventListener('pointerdown', (event) => {
    pointerStart = event.clientX;
  });
  elements.archiveHitPad.addEventListener('pointerup', (event) => {
    if (pointerStart === null) return;
    const distance = event.clientX - pointerStart;
    pointerStart = null;
    if (state.photos.length && Math.abs(distance) > 48) moveArchive(distance < 0 ? 1 : -1);
  });

  document.addEventListener('keydown', (event) => {
    if (!elements.archive.open || !state.photos.length) return;
    if (state.archiveSelectionMode && state.savingFeatured && event.key === 'Escape') {
      event.preventDefault();
      return;
    }
    if (elements.archiveFocus.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeFocus();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveArchive(-1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveArchive(1);
    }
    if (event.key === 'Home') {
      event.preventDefault();
      stopSlideshow();
      state.archiveIndex = 0;
      updateArchiveCurrent();
    }
    if (event.key === 'End') {
      event.preventDefault();
      stopSlideshow();
      state.archiveIndex = state.photos.length - 1;
      updateArchiveCurrent();
    }
  });

  elements.archiveImage.addEventListener('animationend', () => {
    elements.archiveImage.classList.remove('archive-image--crossfading');
  });
}

/* ------------------------- boot / hydrate ------------------------- */

function applyState({ letters, memories, letterOverrides, featured }) {
  state.letterOverrides = letterOverrides || {};
  rebuildPhotoList(memories || []);
  state.featuredIds = normalizeFeaturedIds(featured || DEFAULT_FEATURED_IDS);
  state.letters = composeLetters(letters || [], state.letterOverrides);
  state.archiveThumbnailsRendered = false;
  state.ready = true;
  renderFeaturedGallery();
  renderLetters();
  renderTally();
  if (elements.archive.open) renderArchiveThumbnails(true);
}

function hydrateFromLocal() {
  applyState({
    letters: readJSON(STORE.letters, []),
    memories: readJSON(STORE.memories, []),
    letterOverrides: readJSON(STORE.overrides, {}),
    featured: readJSON(STORE.featured, DEFAULT_FEATURED_IDS),
  });
}

async function hydrateFromNetwork() {
  try {
    const remote = await SYNC.pull();
    applyState(remote);
    setStatus('Shared album synced.');
  } catch (error) {
    hydrateFromLocal();
    setStatus(errorMessage(error) + ' Showing local copy.');
  }
}

function boot() {
  document.title = DEMO_META.title + ' (Public Demo)';
  configureScrollReveal();
  configureDialogs();
  configureArchiveControls();
  configureCinema();
  configureStory();
  configureLetterReader();
  configureChapterRail();

  elements.addLetter.addEventListener('click', () => {
    state.reopenReaderAfterSave = false;
    openLetterEditor(null, elements.addLetter);
  });
  elements.letterForm.addEventListener('submit', (event) => { void saveLetter(event); });
  elements.letterForm.addEventListener('input', scheduleDraftSave);
  elements.discardLetterDraft.addEventListener('click', discardLetterDraft);
  window.addEventListener('pagehide', flushDraftSave);
  window.addEventListener('resize', layoutMusicHitPads);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pauseAllPlaybackForVisibility();
  });

  SYNC.onRefresh(() => {
    hydrateFromLocal();
  });

  hydrateFromLocal();
  siteAudio.prepare('story');
  void hydrateFromNetwork();
}

boot();
