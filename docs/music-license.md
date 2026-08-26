# Music license evidence — Pearl Anniversary public demo

All site audio is **CC0 1.0 Universal** (public domain dedication). Each track may be played publicly, redistributed in this repository, and deployed with this demo without attribution (attribution is recorded here for provenance).

License text: https://creativecommons.org/publicdomain/zero/1.0/

Retrieval date (UTC): **2026-08-26**

In-product disclosure: the footer states that free-to-use (CC0) music is used.

---

## 1. First Light Particles

| Field | Value |
|---|---|
| Title | First Light Particles |
| Creator | Yoiyami |
| Source page | https://opengameart.org/content/first-light-particles-%E2%80%93-cc0-atmospheric-pianoambient-track |
| Direct source URL | https://opengameart.org/sites/default/files/first_light_particles_1.mp3 |
| Local path | `/assets/audio/first-light-particles.mp3` |
| Role | Story cue |
| License | CC0 1.0 Universal |
| Attribution required | No (appreciated by creator) |
| Redistribution evidence | OGA listing links `creativecommons.org/publicdomain/zero/1.0/`; file downloaded from the listing’s published MP3 URL into this repository |
| SHA-256 | `b5651fd7847c6acef29255507d620b01a2213d687330a0011f38affecc75709f` |

---

## 2. Lifewave 2k (Calm Ambient 3)

| Field | Value |
|---|---|
| Title | Lifewave 2k (listed as Calm Ambient 3) |
| Creator | The Cynic Project / cynicmusic |
| Source page | https://opengameart.org/content/calm-ambient-3-lifewave-2k |
| Direct source URL | https://opengameart.org/sites/default/files/006_lifeWave2k.mp3 |
| Local path | `/assets/audio/lifewave-2k.mp3` |
| Role | Album playlist track 1 |
| License | CC0 1.0 Universal |
| Attribution required | No |
| Redistribution evidence | OGA listing links CC0 1.0; MP3 taken from the listing’s published file URL |
| SHA-256 | `f6a796483aee743d72fd9abd44002694246bb3a7977239abbace2a56a0d344ce` |

---

## 3. Peaceful Forest

| Field | Value |
|---|---|
| Title | Peaceful Forest |
| Creator | Samza |
| Source page | https://opengameart.org/content/peaceful-forest |
| Direct source URL | https://opengameart.org/sites/default/files/Peaceful%20forest.mp3 |
| Local path | `/assets/audio/peaceful-forest.mp3` |
| Role | Album playlist track 2 |
| License | CC0 1.0 Universal |
| Attribution required | No |
| Redistribution evidence | OGA listing links CC0 1.0; MP3 taken from the listing’s published file URL |
| SHA-256 | `9c9dabe437c24b941bc460db7652fa4b3704131838f6a04d5a27e15b14dd730f` |

---

## 4. Skin Cells Touch

| Field | Value |
|---|---|
| Title | Skin Cells Touch |
| Creator | Brandon75689 (submitted by HaelDB) |
| Source page | https://opengameart.org/content/skin-cells-touch |
| Direct source URL | https://opengameart.org/sites/default/files/skin_cells_touch.flac_.ogg |
| Local path | `/assets/audio/skin-cells-touch.ogg` |
| Role | Album playlist track 3 |
| License(s) on listing | **OGA-BY 3.0** and **CC0 1.0 Universal** (dual-licensed; listing shows both) |
| Attribution required | Not required when using the CC0 option; OGA-BY 3.0 would require attribution if that option were chosen instead |
| Redistribution evidence | Re-read 2026-08-27: OGA License(s) field lists OGA-BY 3.0 (`opengameart.org/content/oga-by-30-faq`) and CC0 (`creativecommons.org/publicdomain/zero/1.0/`). This demo uses the CC0 grant. Ogg Vorbis file taken from the listing’s published file URL |
| SHA-256 | `1f55d251f55c5ff9703ba8fd26b5f4162a00b256aad28ae733e960751c51945b` |

---

## Playback rules (product)

- One hidden `#site-audio` element; no third-party player.
- Playback starts only after an explicit user gesture (Relive / Play the album / archive slideshow).
- If the browser blocks `play()`, visuals continue and a concise non-fatal status is shown.
- Pause, manual navigation, and `document.visibilityState === 'hidden'` pause audio together with visual autoplay timers.
- Closing story/cinema/archive slideshow resets or pauses audio per the audio controller.
- Decorative CSS respects `prefers-reduced-motion`; story/cinema/slideshow visual autoplay is not gated by reduced motion.
