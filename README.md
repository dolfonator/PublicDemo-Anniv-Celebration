# Pearl Anniversary Celebration — Public Demo

Privacy-safe, independently runnable portfolio edition of a pearl-anniversary keepsake experience. It preserves the private product’s pearl-editorial character and principal interactions (overture, five-act story, featured gallery, archive, cinematic playback, letters, keyboard-friendly native dialogs, quiet motion, and gesture-gated audio) while using **only newly authored fictional copy**, **person-free generated stills**, and an **isolated Netlify Blob store**.

This is a **public demo**. Anyone with the link can read and edit shared demo content. Edits are sanitized, capped, and **automatically reset** to the fictional seed state on a daily schedule.

## What is included

- Fictional couple **Mira & Theo** (1996–2026 demo timeline)
- Twelve person-free seed gallery plates + five story-act illustrations
- Three seed letters (editable via overrides; not deletable)
- Shared guest letters and JPEG memory uploads through `/api/state`
- Archive grid, focused-memory slideshow, and cinematic mode
- CC0 background music with gesture-gated playback and free-to-use disclosure
- Daily scheduled wipe of guest Blob data (`netlify/functions/reset-demo.mjs`)

## What is deliberately absent

- No private family photographs, letters, or biography
- No login / session gate and no production secrets in source
- No Vercel Blob identifiers and no private or Big Thirty Blob store names
- No purchased private-use audio

Blob store name (isolated): **`pearl-anniversary-public-demo`**

## Local preview

```bash
npm install
npm run dev
```

`npm run dev` starts Netlify Dev (static port `3999` per `netlify.toml`). A static-only preview (`python3 -m http.server`) can render the shell, but shared writes require the function.

## Checks

```bash
npm run check
```

Runs syntax checks, unit tests (sanitization / API logic), and the public-safety scanner (`scripts/check-public-safe.mjs`).

## Deploy (Netlify)

```bash
npx netlify-cli login
npx netlify-cli init
npx netlify-cli deploy --prod
```

No application secrets are required in the repository. Netlify provides Blob storage for the named store. Scheduled functions must be enabled on the site so `reset-demo` can run.

## Public writing rules

Server-side limits (see `lib/sanitize.mjs` / `netlify/functions/api.mjs`):

- Request body ≤ 2.5 MB; guest photos JPEG-only ≤ 1.5 MB
- Guest caps: 80 letters, 40 memories, 30 seed-letter overrides
- Letter fields truncated; control characters stripped
- User text is rendered as plain text (`textContent` / escaped HTML), never as markup
- Cross-origin browser writes are not enabled (empty CORS)

## Music

Background audio uses **CC0 1.0** tracks from OpenGameArt. Full title, creator, source URL, retrieval date, license, attribution, redistribution evidence, and SHA-256 hashes are in [`docs/music-license.md`](docs/music-license.md). The site footer discloses that free-to-use music is used.

## Visual media

Still provenance is recorded in [`docs/media-provenance.md`](docs/media-provenance.md).

## License notes

- Demo code in this repository is provided for portfolio demonstration.
- Fonts: SIL Open Font License (see `fonts/LICENSE-*.txt`).
- Music: CC0 1.0 (see `docs/music-license.md`).
