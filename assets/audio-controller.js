export const SITE_AUDIO_VOLUME = 0.65;

// Demo story cue has no purchased leading silence to skip.
export const STORY_AUDIO_START_TIME = 0;

export const SITE_AUDIO_CUES = Object.freeze({
  story: '/assets/audio/first-light-particles.mp3',
  album: Object.freeze([
    '/assets/audio/lifewave-2k.mp3',
    '/assets/audio/peaceful-forest.mp3',
    '/assets/audio/skin-cells-touch.ogg',
  ]),
});

export function resolveSiteAudioElement(doc = document) {
  const existing = doc.getElementById('site-audio');
  if (existing) return existing;
  const audio = doc.createElement('audio');
  audio.id = 'site-audio';
  audio.setAttribute('preload', 'metadata');
  (doc.body || doc.documentElement).appendChild(audio);
  return audio;
}

export function createAudioController(audio, { onStatus, onEnded } = {}) {
  if (!audio) throw new Error('An HTMLAudioElement is required.');

  let currentKind = null;
  let albumIndex = 0;
  audio.volume = SITE_AUDIO_VOLUME;

  function tracksFor(kind) {
    if (kind === 'story') return [SITE_AUDIO_CUES.story];
    if (kind === 'album') return SITE_AUDIO_CUES.album;
    return [];
  }

  function srcFor(kind, index = 0) {
    const tracks = tracksFor(kind);
    return tracks[index] || tracks[0] || '';
  }

  function assign(kind, index) {
    const src = srcFor(kind, index);
    if (!src) return '';
    audio.src = src;
    currentKind = kind;
    if (kind === 'album') albumIndex = index;
    audio.loop = false;
    return src;
  }

  function startPlayback() {
    let pending;
    try {
      pending = audio.play();
    } catch {
      if (typeof onStatus === 'function') onStatus('Unable to play audio.');
      return;
    }

    if (pending && typeof pending.then === 'function') {
      pending.catch(() => {
        if (typeof onStatus === 'function') onStatus('Unable to play audio.');
      });
    }
  }

  function prepare(kind) {
    const src = srcFor(kind, 0);
    if (!src) return;

    const nextIndex = 0;
    const changed = currentKind !== kind || (kind === 'album' && albumIndex !== nextIndex);
    if (changed) assign(kind, nextIndex);
    audio.loop = false;
    audio.setAttribute('preload', 'auto');
    if (changed && typeof audio.load === 'function') {
      try {
        audio.load();
      } catch {
        // Some engines throw if load is unavailable or media is not ready yet.
      }
    }
  }

  function play(kind) {
    const src = srcFor(kind, kind === 'album' ? albumIndex : 0);
    if (!src) return;

    if (currentKind !== kind) {
      assign(kind, 0);
    }
    audio.loop = false;
    if (kind === 'story') {
      try {
        if (audio.currentTime < STORY_AUDIO_START_TIME) {
          audio.currentTime = STORY_AUDIO_START_TIME;
        }
      } catch {
        // Some engines throw if no media is loaded yet.
      }
    }
    startPlayback();
  }

  function pause() {
    audio.pause();
  }

  function reset() {
    audio.pause();
    albumIndex = 0;
    try {
      audio.currentTime = 0;
    } catch {
      // Some engines throw if no media is loaded yet.
    }
    if (currentKind === 'album') assign('album', 0);
  }

  if (typeof audio.addEventListener === 'function') {
    audio.addEventListener('ended', () => {
      if (currentKind === 'album') {
        const next = (albumIndex + 1) % SITE_AUDIO_CUES.album.length;
        assign('album', next);
        startPlayback();
        return;
      }
      if (typeof onEnded === 'function') onEnded(currentKind);
    });
  }

  return { prepare, play, pause, reset };
}
