export const DEMO_META = Object.freeze({
  wordmark: 'M · T',
  couple: 'Mira & Theo',
  years: '1996–2026',
  title: 'Mira & Theo · A Pearl Anniversary',
  eyebrow: 'Mira & Theo · Since 1996',
  heroAlt: 'Open oyster shell with a pearl and a champagne spoon on linen',
  secondaryAlt: 'Two empty champagne coupe glasses touching rims on marble',
  storyPortraitAlt: 'Illustrated keepsake from a fictional pearl anniversary story',
});

export const SEED_PHOTOS = Object.freeze([
  Object.freeze({
    id: 'seed-photo-01',
    src: '/assets/images/gallery/seed-01.webp',
    alt: 'Warm daylight across an empty wooden table',
    caption: 'Morning light, waiting',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-02',
    src: '/assets/images/gallery/seed-02.webp',
    alt: 'A string of pearls beside a porcelain cup',
    caption: 'Pearls and porcelain',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-03',
    src: '/assets/images/gallery/seed-03.webp',
    alt: 'Two chairs angled toward a sunlit window',
    caption: 'Two chairs, one window',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-04',
    src: '/assets/images/gallery/seed-04.webp',
    alt: 'Handwritten envelopes stacked on cream paper',
    caption: 'Letters waiting to be kept',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-05',
    src: '/assets/images/gallery/seed-05.webp',
    alt: 'Wildflowers in a small glass vase',
    caption: 'A small arrangement',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-06',
    src: '/assets/images/gallery/seed-06.webp',
    alt: 'Rain on a café window overlooking an empty street',
    caption: 'Rain on the glass',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-07',
    src: '/assets/images/gallery/seed-07.webp',
    alt: 'A narrow garden path lined with soft greenery',
    caption: 'The long way home',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-08',
    src: '/assets/images/gallery/seed-08.webp',
    alt: 'Candlelight reflected on polished silverware',
    caption: 'Evening table',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-09',
    src: '/assets/images/gallery/seed-09.webp',
    alt: 'Linen sheets folded at the foot of a bed',
    caption: 'A nest of quiet',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-10',
    src: '/assets/images/gallery/seed-10.webp',
    alt: 'Keys and a worn leather notebook on a sill',
    caption: 'Keys on the sill',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-11',
    src: '/assets/images/gallery/seed-11.webp',
    alt: 'Soft dusk over a quiet residential street',
    caption: 'Dusk along the block',
    width: 864,
    height: 1152,
  }),
  Object.freeze({
    id: 'seed-photo-12',
    src: '/assets/images/gallery/seed-12.webp',
    alt: 'An open photo album resting on ivory paper',
    caption: 'The years between',
    width: 864,
    height: 1152,
  }),
]);

export const DEFAULT_FEATURED_IDS = Object.freeze(
  SEED_PHOTOS.slice(0, 8).map((photo) => photo.id)
);

export const SEED_LETTERS = Object.freeze([
  Object.freeze({
    id: 'seed-letter-1',
    seed: true,
    title: 'Thirty soft mornings',
    author: 'Mira',
    occasion: 'Pearl anniversary, 2026',
    body:
      'Theo,\n\nIf I count the mornings, I lose track somewhere around the thousandth cup of tea. What I keep instead is the quiet habit of finding you already in the day — a chair pulled out, a window cracked, a kindness that never needed announcing.\n\nThirty years is not a finish. It is a long table we keep setting.\n\nYours,\nMira',
    createdAt: Date.parse('2026-08-24T10:00:00.000Z'),
  }),
  Object.freeze({
    id: 'seed-letter-2',
    seed: true,
    title: 'The walk we never skipped',
    author: 'Theo',
    occasion: 'A note for the album',
    body:
      'Mira,\n\nThere was a season when the walk home was the whole conversation. No speeches. Just the streetlights coming on, and the two of us matching pace without deciding to.\n\nI still hear that pace when the house is quiet. Thank you for every mile of it.\n\nAlways,\nTheo',
    createdAt: Date.parse('2026-08-24T10:05:00.000Z'),
  }),
  Object.freeze({
    id: 'seed-letter-3',
    seed: true,
    title: 'From a guest at the table',
    author: 'A friend of the house',
    occasion: 'For Mira & Theo',
    body:
      'Dear Mira and Theo,\n\nThank you for letting visitors sit with a story that feels like warm paper and evening light. May the next thirty years arrive the way the good ones do — quietly, then all at once, then again.\n\nWith affection,\nA guest',
    createdAt: Date.parse('2026-08-24T10:10:00.000Z'),
  }),
]);
