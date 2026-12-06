# Feem Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local Mac web app where Feem drops a footage folder, drags shots into a review structure (fashion / clinic / food), types a few fields, previews, and renders a 1080×1920 30fps MP4 in her own editing style.

**Architecture:** One Node/TypeScript repo. An Express server on `localhost:4747` imports footage with ffmpeg (normalize + proxy + thumbnail), stores projects as JSON, and renders with `@remotion/renderer`. A pure `buildTimeline()` turns a project into frame-exact segments; a Remotion composition `FeemReel` draws it; a React (Vite) UI edits projects and previews with `@remotion/player`.

**Tech Stack:** Node 22, TypeScript, Express, Remotion 4 (`remotion`, `@remotion/player`, `@remotion/renderer`, `@remotion/bundler`), React 18 + Vite, `@dnd-kit/core`, ffmpeg/ffprobe, Vitest, Playwright (one e2e).

**Spec:** `docs/superpowers/specs/2026-12-06-feem-studio-design.md` (copy of project doc `claude/feem-studio-design.md`), style rules in `claude/feem-editing-style.md` (copy to `docs/feem-editing-style.md`).

## Global Constraints

- Output: H.264 MP4, 1080×1920, 30fps, SDR BT.709, AAC audio.
- Runs fully offline on macOS (Apple Silicon and Intel); fonts bundled in repo, no CDN.
- Feem never opens Terminal: start via `Feem Studio.command`; data in `~/Feem Studio/{Projects,Media,Exports}`.
- Fonts (OFL only): Mali, IBM Plex Sans Thai Looped, Playfair Display, Noto Serif Thai.
- Text: white, soft shadow, pastel-pink accent `#F7B8CF`; narration text centered at 8–20% of frame height; Look label at 60–70%; big bold only for Hook and price.
- Default durations (seconds): collage intro 1.5; hook shot 1.25; tour shot 1.5; look section total 7.5 (shot max 3.0); social transition 0.5; target total 40–60 (warn outside, never block).
- Original audio kept by default at volume 0.3; project toggle to mute.
- Social-screen graphics are drawn vectors; no real Instagram/TikTok logos or wordmarks.
- UI copy in Thai.

## Review Focus

1. iPhone HDR footage (HLG / Dolby Vision, 10-bit HEVC) — expected: tone-mapped to SDR BT.709, not washed-out or grey. → Task 2 test `normalizes HDR to SDR`.
2. Dropped folder contains photos (JPG/PNG/HEIC), `.AAE` sidecars, `.DS_Store` — expected: photos become still clips (default 1.5s), junk ignored and listed. → Task 2 test `classifies folder entries`.
3. A section left empty (e.g. no Look 3, no pop-up) — expected: section and its transitions vanish, no black frames, labels renumber nothing. → Task 3 test `skips empty sections`.
4. Clip shorter than its default duration, or trimmed to < 0.3s — expected: uses the clip's real length, never freezes/loops; < 0.3s rejected in UI. → Task 3 test `short clip uses real length`.
5. Long Thai brand/shop names (stacked tone marks, e.g. "ร้านเสื้อผ้าแฟชั่นเกาหลีสุขุมวิท") — expected: auto-shrinks to fit 86% frame width, max 2 lines, marks not clipped. → Task 4 test `fitText shrinks long Thai`.

---

### Task 1: Scaffold, shared types, project storage

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/shared/types.ts`, `src/server/projects.ts`, `src/server/paths.ts`
- Test: `tests/projects.test.ts`

**Interfaces:**
- Produces (`src/shared/types.ts`):
```ts
export type ReviewType = 'fashion' | 'clinic' | 'food';
export interface Clip { id: string; sourceName: string; kind: 'video' | 'still';
  durationSec: number; width: number; height: number;
  normalizedPath: string; proxyPath: string; thumbPath: string; }
export interface Placement { clipId: string; inSec: number; outSec: number | null; mirror: boolean; }
export interface SectionState { sectionId: string; enabled: boolean; presetId: string;
  placements: Placement[]; fields: Record<string, string>; }
export interface Project { id: string; name: string; reviewType: ReviewType;
  createdAt: string; updatedAt: string; clips: Clip[]; sections: SectionState[];
  audio: { keepOriginal: boolean; volume: number };
  style: { bodyFont: 'Mali' | 'IBM Plex Sans Thai Looped'; accent: string /* default #F7B8CF */ }; }
```
- Produces (`src/server/paths.ts`): `studioRoot(): string` (env `FEEM_STUDIO_ROOT` or `~/Feem Studio`), `projectsDir()`, `mediaDir(projectId)`, `exportsDir()`.
- Produces (`src/server/projects.ts`): `createProject(name: string, type: ReviewType): Promise<Project>` (sections from `templateFor(type)` — Task 3 supplies it; until then stub returns `[]`), `saveProject(p: Project): Promise<void>` (atomic write tmp+rename, bumps `updatedAt`), `loadProject(id: string): Promise<Project>`, `listProjects(): Promise<Pick<Project,'id'|'name'|'reviewType'|'updatedAt'>[]>` newest first.

- [ ] **Step 1:** `git init`, npm init, install deps listed in Tech Stack; scripts `test`, `dev`, `build`, `start`.
- [ ] **Step 2: Write failing tests** in `tests/projects.test.ts` using a temp `FEEM_STUDIO_ROOT`: `create then load round-trips`, `save bumps updatedAt`, `list sorts newest first`, `save is atomic` (no `.tmp` left behind; corrupt tmp doesn't replace good file).
- [ ] **Step 3:** Run `npx vitest run tests/projects.test.ts` → FAIL (module missing).
- [ ] **Step 4:** Implement the three files.
- [ ] **Step 5:** Run → PASS. Commit `feat: project model and storage`.

### Task 2: Footage import (ffmpeg)

**Files:**
- Create: `src/server/importer.ts`, `src/server/ffmpeg.ts`, `tests/fixtures/make-fixtures.sh`
- Test: `tests/importer.test.ts`

**Interfaces:**
- Consumes: `Clip`, `mediaDir`.
- Produces: `classifyEntries(names: string[]): { videos: string[]; stills: string[]; ignored: string[] }` (videos: .mov .mp4 .m4v; stills: .jpg .jpeg .png .heic; everything else ignored, case-insensitive).
  `probe(path): Promise<{ durationSec; width; height; fps; isHdr: boolean; rotation: number }>` (`isHdr` = color_transfer `arib-std-b67` or `smpte2084`).
  `importFolder(projectId: string, folder: string, onProgress?: (done: number, total: number) => void): Promise<{ clips: Clip[]; ignored: string[] }>`; cache by `sha1(path+size+mtime)` so re-import skips work.
- Normalization (exact): output `normalized.mp4` 1080×1920 30fps H.264 yuv420p BT.709, scale to cover then center-crop (`scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920`), honour rotation; HDR inputs prepend `zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable,zscale=t=bt709:m=bt709:r=tv,format=yuv420p`; `proxy.mp4` 540×960 CRF 30; `thumb.jpg` at 0.5s (stills: the image). Stills: `durationSec=1.5`, normalized to a 1080×1920 JPG (cover crop).

- [ ] **Step 1:** `make-fixtures.sh` generates with ffmpeg `testsrc2`: `hevc60.mov` (HEVC 1080×1920 60fps 3s), `landscape.mp4` (1920×1080 2s), `hdr.mov` (10-bit HEVC tagged HLG/bt2020), `photo.jpg`, `IMG_0001.AAE`, `.DS_Store`.
- [ ] **Step 2: Failing tests:** `classifies folder entries` (AAE + .DS_Store in `ignored`, jpg in `stills`); `normalizes 60fps HEVC to 1080x1920 30fps h264` (ffprobe the output); `crops landscape to 9:16`; `normalizes HDR to SDR` (output color_transfer `bt709`, mean luma of frame within 40–200); `re-import uses cache` (second call < 20% of first's time or no new ffmpeg spawn, via injected spawn counter).
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement (ffmpeg via `child_process.spawn`, ffmpeg path from env `FFMPEG_PATH` else `ffmpeg`; parallelism 2). **Step 5:** Run → PASS. Commit `feat: footage import`.

### Task 3: Review templates and timeline builder

**Files:**
- Create: `src/shared/templates.ts`, `src/shared/timeline.ts`
- Modify: `src/server/projects.ts` (use `templateFor`)
- Test: `tests/timeline.test.ts`

**Interfaces:**
- Produces (`templates.ts`):
```ts
export interface FieldDef { key: string; label: string; placeholder?: string; required?: boolean }
export interface SectionDef { id: string; label: string; kind: 'shots';
  shotSec: number | null;          // per-shot default; null = split sectionSec evenly
  sectionSec?: number; maxShotSec?: number;
  presets: string[]; defaultPreset: string; fields: FieldDef[];
  transitionIn?: TransitionId; optional: boolean; defaultEnabled: boolean; }
export type TransitionId = 'igPost' | 'phoneSwipe' | 'tiktokScroll' | 'whiteFlash' | 'slidePush' | 'pixelGlitch' | 'cut';
export function templateFor(t: ReviewType): SectionDef[];
```
 Sections (ids exact):
 - fashion: `intro`(collage, 1.5, optional, off) · `hook`(1.25, preset `hookBox`, field `text` default "หาชุดสวยไป Event") · `tour`(1.5, transitionIn `igPost`, preset `placeTag`, fields `shop`,`branch`) · `greet`(field `text` default "Try on look!", optional) · `look1`/`look2`/`look3`(sectionSec 7.5, maxShot 3, transitionIn `phoneSwipe` for look1, `tiktokScroll` for look2/3, preset `lookLabel`, field `brand` required) · `pros`(1.5, preset `stackLines`, field `lines` newline-separated, default "ได้ลองชุดจริง\nสัมผัสเนื้อผ้า ดีเทล\nไม่ต้องรอหิ้ว") · `popup`(optional, off, preset `popupBox`, fields `title`,`detail`,`until`) · `outro`(2.0, transitionIn `igPost`, preset `none`).
 - clinic: `hook`(1.25, presets `bigWords`/`searchBox`/`beforeAfter`) · `place`(1.5, preset `placeTitle`, fields `name`,`branch`) · `item`(2.5, preset `itemLabel`, fields `name`,`brand`) · `tips`(optional, preset `tipLabel`, field `lines`) · `price`(optional, preset `priceFire`, field `price`) · `outro`(2.5, preset `closingCard`, fields `shop`,`branch`).
 - food: `hook`(1.5, preset `serifTitle`, field `title`) · `dish`(2.0, transitionIn `whiteFlash`, preset `itemLabel`, fields `name`,`shop`) · `outro`(2.5, preset `closingCard`).
- Produces (`timeline.ts`):
```ts
export const FPS = 30;
export interface Shot { clipId: string; src: string; fromFrame: number; durationInFrames: number;
  trimStartFrame: number; mirror: boolean; kind: 'video'|'still'; }
export interface Overlay { sectionId: string; presetId: string; fields: Record<string,string>;
  fromFrame: number; durationInFrames: number; index: number /* Look number etc */ }
export interface TransitionItem { id: TransitionId; atFrame: number; durationInFrames: number }
export interface Timeline { durationInFrames: number; shots: Shot[]; overlays: Overlay[];
  transitions: TransitionItem[]; warnings: string[]; audio: Project['audio'] }
export function buildTimeline(p: Project, srcFor: (c: Clip) => string): Timeline;
```
 Rules: disabled or empty sections skipped entirely (incl. their transition); shot length = `outSec-inSec` if user set `outSec`, else min(default, clip remaining); never longer than clip; `sectionSec` sections split evenly then capped by `maxShotSec`; transitions overlap the cut (centered on boundary, 15 frames), don't add length; Look overlays numbered by order of *enabled* look sections; warnings `"ยาว X วิ (เป้า 40–60)"` when outside range and `"ลุค N ยังไม่ใส่แบรนด์"` for missing required fields.

- [ ] **Step 1: Failing tests:** `fashion template has exact section ids`; `hook shots are 38 frames` (1.25s rounded); `look section of 3 shots splits 7.5s`; `skips empty sections` (look3 empty → no overlay/transition for it, total frames = sum of rest); `short clip uses real length` (1.0s clip in tour → 30 frames); `user trim overrides default`; `look labels renumber when look2 disabled` (look3 shows index 2); `warns when under 40s`; `warns missing brand`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; wire `createProject` to build `SectionState[]` from template (`enabled=defaultEnabled`, `fields` from defaults). **Step 4:** Run → PASS. Commit `feat: templates and timeline`.

### Task 4: Text overlays (Remotion components)

**Files:**
- Create: `remotion/fonts.ts`, `remotion/style.ts`, `remotion/text/fitText.ts`, `remotion/text/*.tsx` (one per preset: `HookBox`, `PlaceTag`, `LookLabel`, `StackLines`, `PopupBox`, `BigWords`, `SearchBox`, `PlaceTitle`, `ItemLabel`, `TipLabel`, `PriceFire`, `ClosingCard`, `SerifTitle`, `Typewriter`), `remotion/text/registry.ts`, `assets/fonts/*.ttf`
- Test: `tests/text.test.ts`, `tests/stills.test.ts`

**Interfaces:**
- Produces: `PRESETS: Record<string, React.FC<{ fields: Record<string,string>; index: number; frame: number; durationInFrames: number }>>` in `registry.ts` (key = presetId from Task 3; `none` renders nothing).
- Produces: `fitText(text: string, opts: { fontFamily: string; maxWidthPx: number; maxLines: 1|2; startPx: number; minPx: number }): { fontSizePx: number; lines: string[] }` — measures with `@remotion/layout-utils` `measureText`, breaks Thai lines on `Intl.Segmenter('th',{granularity:'word'})` boundaries.
- Style per `docs/feem-editing-style.md` §3: LookLabel = rounded thin-border box with ✦ at corner, line 1 "Look N" line 2 brand; typewriter in-animation 2 chars/frame; StackLines adds one line every 12 frames; text containers never exceed 86% width.

- [ ] **Step 1: Failing tests:** `fitText shrinks long Thai` (shop name above → ≤ 2 lines, every line width ≤ maxWidth); `fitText never splits inside a Thai word/cluster` (no line starts with a combining mark U+0E31,U+0E34–0E3A,U+0E47–0E4E); `registry covers every presetId in templates`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement components and fonts (load via `@remotion/fonts` `loadFont` from local files). **Step 4:** `tests/stills.test.ts` renders one still per preset with `renderStill` to `tests/out/` and asserts files exist; manually eyeball them against the style guide screenshots once. **Step 5:** PASS. Commit `feat: text presets`.

### Task 5: Transitions and FeemReel composition

**Files:**
- Create: `remotion/transitions/{IgPost,PhoneSwipe,TiktokScroll,WhiteFlash,SlidePush,PixelGlitch}.tsx`, `remotion/transitions/registry.ts`, `remotion/FeemReel.tsx`, `remotion/Root.tsx`, `remotion/index.ts`
- Test: `tests/render.test.ts`

**Interfaces:**
- Consumes: `Timeline` (Task 3), `PRESETS` (Task 4).
- Produces: composition id `FeemReel`, props `{ timeline: Timeline }`, 1080×1920, `fps=FPS`, `calculateMetadata` sets `durationInFrames = timeline.durationInFrames`.
- Transitions wrap the outgoing/incoming shots over `durationInFrames` (15): IgPost = frame shrinks to a post card (rounded, avatar dot, heart/comment icons as plain vectors) + cursor click; PhoneSwipe = phone bezel + finger swipes up; TiktokScroll = feed scroll with finger; WhiteFlash = white opacity 0→1→0; SlidePush; PixelGlitch = pixelate up/down.
- Shots: `<OffthreadVideo>` with `startFrom=trimStartFrame`, `volume = audio.keepOriginal ? audio.volume : 0`, `transform: scaleX(-1)` when mirror; stills `<Img>` with slow 3% zoom.

- [ ] **Step 1: Failing test** `renders a 6s fixture timeline to 1080x1920 30fps h264` (bundle + `renderMedia` with a hand-built Timeline using Task 2 fixtures; ffprobe asserts codec h264, 1080×1920, r_frame_rate 30/1, duration 6±0.1s, has audio stream).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit `feat: FeemReel composition and transitions`.

### Task 6: Server API and render service

**Files:**
- Create: `src/server/app.ts`, `src/server/render.ts`, `src/server/main.ts`
- Test: `tests/api.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3, 5.
- Produces (HTTP, JSON, port from env `PORT` default 4747, bound to 127.0.0.1 only):
  `GET /api/projects` · `POST /api/projects {name, reviewType}` · `GET/PUT /api/projects/:id` · `POST /api/projects/:id/import {folder}` → `{clips, ignored}` · `GET /api/projects/:id/timeline` → Timeline (with proxy srcs) · `POST /api/projects/:id/render` → `{jobId}` · `GET /api/render/:jobId` (SSE: `{progress: 0..1}` then `{done: true, file}` or `{error}`) · `POST /api/reveal {file}` (macOS `open -R`) · `GET /media/:projectId/*` static from media dir · `POST /api/pick-folder` (macOS `osascript -e 'POSIX path of (choose folder)'`, returns `{folder}|{cancelled:true}`).
- `render.ts`: `startRender(projectId): string` — bundle once at startup (cache), timeline with *normalized* srcs served over the same server, output `exportsDir()/<project name> <YYYY-MM-DD HHmm>.mp4` (name sanitized to letters/digits/space/._-), one render at a time (queue).

- [ ] **Step 1: Failing tests** (supertest): CRUD round-trip; import returns clips for fixture folder; `PUT` with unknown sectionId → 400; render job reaches `done` and file exists; server refuses non-localhost Host header.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit `feat: API and render service`.

### Task 7: Web UI

**Files:**
- Create: `web/index.html`, `web/main.tsx`, `web/api.ts`, `web/pages/Home.tsx`, `web/pages/Editor.tsx`, `web/components/{FootageBin,StructureBoard,SectionCard,FieldsPanel,TrimSlider,PreviewPane,RenderButton}.tsx`, `web/styles.css`
- Test: `tests/e2e/editor.spec.ts` (Playwright)

**Interfaces:**
- Consumes: Task 6 API; `Timeline`; `FeemReel` via `@remotion/player` using proxy srcs.
- Behaviour: Home lists projects + "คลิปใหม่" (name + 3 type cards: ลองชุด / คลินิก-บิวตี้ / อาหาร-คาเฟ่). Editor = 3 columns as in spec §5 sketch: FootageBin (thumbnails, duration, "เลือกโฟลเดอร์ฟุตเทจ" button → pick-folder → import with progress, ignored files shown in a small note), StructureBoard (SectionCards in template order, drop zones via dnd-kit, reorder within section, remove ×, enable switch for optional sections, preset dropdown, field inputs inline, mirror toggle ↔ per placement, TrimSlider in/out min 0.3s), PreviewPane (Player + total length + warnings), RenderButton (progress bar, then "เปิดโฟลเดอร์" → reveal). Autosave: debounce 800ms `PUT`. A small "ตั้งค่าสไตล์" popover edits `project.style` (font of the two bundled body fonts, accent colour); presets read it via props.

- [ ] **Step 1: Failing e2e** `makes a fashion reel end to end`: create project → import fixtures folder (test hook bypasses osascript via `?folder=`) → drag clip into hook and look1 → type brand → preview shows "Look 1" text → render → done message visible.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit `feat: editor UI`.

### Task 8: Mac install and launcher

**Files:**
- Create: `install/install.sh`, `install/Feem Studio.command`, `install/README-TH.md`, `scripts/package.sh`
- Test: `tests/install.test.ts` (shellcheck + dry-run)

**Interfaces:**
- `install.sh`: installs Homebrew if missing, `brew install node@22 ffmpeg`, copies app to `~/Applications/Feem Studio/`, `npm ci --omit=dev` + `npm run build`, pre-bundles Remotion + downloads its headless browser (`npx remotion browser ensure`), creates `~/Feem Studio/{Projects,Media,Exports}`, puts `Feem Studio.command` on Desktop. Idempotent; `--dry-run` prints steps only.
- `Feem Studio.command`: starts server if not running (pid file), waits for `/api/projects`, opens `http://127.0.0.1:4747`.
- `package.sh`: produces `dist/FeemStudio.zip` (app + install folder).
- README-TH: 1-page Thai guide for คุณนิว (install) and ฟีม (daily use).

- [ ] **Step 1: Failing test:** `shellcheck install/*.sh "install/Feem Studio.command"` clean; `install.sh --dry-run` lists brew, npm, remotion browser steps; package.sh output zip contains `install/install.sh`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. Commit `feat: installer and launcher`.

### Task 9: Acceptance — rebuild House of Aren

**Files:** none new (fixes only).

- [ ] **Step 1:** Stage `feem/house of aren/Footage/` and `feem/ตัวอย่างงาน/house of aren.mp4` from the user's computer; import into a fashion project; place shots (Look 1 Fig & Tonka pink, Look 2 Tartan blue, Look 3 OLV white; hook = white dress mirror; popup until "28 ตุลาคม 2026").
- [ ] **Step 2:** Render; extract frames every 2s from both videos side by side; check against style-guide §7 checklist (length 40–60s, hook in first 2s, correct brands, small top text, ≥ 2 social transitions).
- [ ] **Step 3:** Fix any mismatch in the owning task's code with a test; commit `fix: acceptance adjustments`.
- [ ] **Step 4:** Time a full fresh run (new project → render) following README-TH; target ≤ 15 min of hands-on time. Report result.
