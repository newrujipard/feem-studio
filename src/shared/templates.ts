import type { ReviewType, SectionState } from './types';

export type TransitionId = 'igPost' | 'phoneSwipe' | 'tiktokScroll' | 'whiteFlash' | 'slidePush' | 'pixelGlitch' | 'heartWipe' | 'pipCursor' | 'cut';

export interface FieldDef { key: string; label: string; placeholder?: string; required?: boolean; default?: string; multiline?: boolean }

export interface SectionDef {
  id: string; label: string; kind: 'shots';
  /** per-shot default seconds; null = split sectionSec evenly */
  shotSec: number | null;
  sectionSec?: number; maxShotSec?: number;
  presets: string[]; defaultPreset: string; fields: FieldDef[];
  /** transition played on the cut into this section (skipped when it is the first section) */
  transitionIn?: TransitionId;
  /** transition played between consecutive shots inside this section */
  transitionBetween?: TransitionId;
  optional: boolean; defaultEnabled: boolean;
  /** sections sharing a group are numbered 1..n among enabled ones (Look 1, Look 2…) */
  group?: string;
  /** each shot runs the clip's own remaining length, up to this many seconds (talking to camera) */
  clipLengthMaxSec?: number;
  /** playback volume for this section's shots, overriding the project volume (1 = full, for speech) */
  volume?: number;
}

const f = (key: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, ...extra });
const s = (d: Partial<SectionDef> & Pick<SectionDef, 'id' | 'label'>): SectionDef => ({
  kind: 'shots', shotSec: 1.5, presets: [d.defaultPreset ?? 'none'], defaultPreset: 'none', fields: [],
  optional: false, defaultEnabled: true, ...d,
});

const look = (n: number): SectionDef => s({
  id: `look${n}`, label: `ลุค ${n}`, group: 'look', shotSec: null, sectionSec: 7.5, maxShotSec: 3,
  transitionIn: n === 1 ? 'phoneSwipe' : 'tiktokScroll', presets: ['lookLabel', 'none'], defaultPreset: 'lookLabel',
  fields: [f('brand', 'แบรนด์', { required: true, placeholder: 'เช่น Fig & Tonka' })], optional: n === 3,
});

const dish = (n: number): SectionDef => s({
  id: `dish${n}`, label: `เมนู ${n}`, group: 'dish', shotSec: 2.0, transitionIn: 'whiteFlash', transitionBetween: 'whiteFlash',
  presets: ['itemLabel', 'none'], defaultPreset: 'itemLabel',
  fields: [f('name', 'ชื่อเมนู', { required: true }), f('shop', 'ร้าน')], optional: n > 2, defaultEnabled: n <= 2,
});

const productLook = (n: number): SectionDef => s({
  id: `look${n}`, label: `ลุค ${n}`, group: 'look', shotSec: 1.0, transitionIn: n === 1 ? 'heartWipe' : 'pipCursor',
  presets: ['lookWith', 'lookLabel', 'none'], defaultPreset: 'lookWith',
  fields: [f('with', 'ใส่คู่กับ', { placeholder: 'เช่น With balloon skirt' })], optional: n === 3, defaultEnabled: n <= 2,
});

const TEMPLATES: Record<ReviewType, SectionDef[]> = {
  fashion: [
    s({ id: 'intro', label: 'Intro คอลลาจ', presets: ['collage'], defaultPreset: 'collage', fields: [f('title', 'ข้อความ', { default: '' })], optional: true, defaultEnabled: false }),
    s({ id: 'hook', label: 'Hook', shotSec: 1.25, presets: ['hookBox', 'typewriter', 'none'], defaultPreset: 'hookBox', fields: [f('text', 'ข้อความ Hook', { default: 'หาชุดสวยไป Event' })] }),
    s({ id: 'tour', label: 'พาชมร้าน', shotSec: 1.5, transitionIn: 'igPost', presets: ['placeTag', 'none'], defaultPreset: 'placeTag', fields: [f('shop', 'ชื่อร้าน', { required: true }), f('branch', 'สาขา / ที่อยู่')] }),
    s({ id: 'greet', label: 'ทักทาย', shotSec: 1.5, presets: ['typewriter', 'none'], defaultPreset: 'typewriter', fields: [f('text', 'ข้อความ', { default: 'Try on look!' })], optional: true }),
    look(1), look(2), look(3),
    s({ id: 'pros', label: 'ข้อดี', shotSec: 1.5, presets: ['stackLines', 'none'], defaultPreset: 'stackLines', fields: [f('lines', 'ข้อดี (บรรทัดละข้อ)', { multiline: true, default: 'ได้ลองชุดจริง\nสัมผัสเนื้อผ้า ดีเทล\nไม่ต้องรอหิ้ว' })], optional: true }),
    s({ id: 'popup', label: 'Pop-up / โปร', shotSec: 2.0, presets: ['popupBox'], defaultPreset: 'popupBox', fields: [f('title', 'หัวข้อ', { default: 'Pop-up store' }), f('detail', 'รายละเอียด'), f('until', 'ถึงวันที่', { placeholder: 'เช่น 28 ตุลาคม 2026' })], optional: true, defaultEnabled: false }),
    s({ id: 'outro', label: 'ปิดท้าย', shotSec: 2.0, transitionIn: 'igPost', presets: ['none', 'closingCard'], defaultPreset: 'none', fields: [f('shop', 'ชื่อร้าน'), f('branch', '📍 สาขา')] }),
  ],
  clinic: [
    s({ id: 'hook', label: 'Hook', shotSec: 1.25, presets: ['bigWords', 'searchBox', 'beforeAfter'], defaultPreset: 'bigWords', fields: [f('text', 'ข้อความ Hook', { placeholder: 'เช่น ใช้มาร์กงกมั้ย?' })] }),
    s({ id: 'place', label: 'สถานที่', shotSec: 1.5, transitionIn: 'slidePush', presets: ['placeTitle', 'none'], defaultPreset: 'placeTitle', fields: [f('name', 'ชื่อคลินิก', { required: true }), f('branch', 'สาขา')] }),
    s({ id: 'item', label: 'ทรีตเมนต์', shotSec: 2.5, transitionIn: 'slidePush', presets: ['itemLabel', 'none'], defaultPreset: 'itemLabel', fields: [f('name', 'ชื่อทรีตเมนต์', { required: true }), f('shop', 'แบรนด์ / คลินิก')] }),
    s({ id: 'tips', label: 'Tip / Day', shotSec: 2.0, presets: ['tipLabel', 'stackLines'], defaultPreset: 'tipLabel', fields: [f('lines', 'บรรทัดละข้อ', { multiline: true, default: 'Tip 1\nTip 2\nTip 3' })], optional: true }),
    s({ id: 'price', label: 'ราคา', shotSec: 2.0, transitionIn: 'pixelGlitch', presets: ['priceFire'], defaultPreset: 'priceFire', fields: [f('price', 'ราคา', { placeholder: 'เช่น 2,000.-' })], optional: true }),
    s({ id: 'outro', label: 'ปิดท้าย', shotSec: 2.5, presets: ['closingCard'], defaultPreset: 'closingCard', fields: [f('shop', 'ชื่อร้าน'), f('branch', '📍 สาขา')] }),
  ],
  food: [
    s({ id: 'hook', label: 'Hook', shotSec: 1.5, presets: ['serifTitle', 'typewriter'], defaultPreset: 'serifTitle', fields: [f('title', 'Title', { placeholder: 'เช่น Yakitori Omakase' })] }),
    dish(1), dish(2), dish(3), dish(4),
    s({ id: 'outro', label: 'ปิดท้าย', shotSec: 2.5, transitionIn: 'whiteFlash', presets: ['closingCard'], defaultPreset: 'closingCard', fields: [f('shop', 'ชื่อร้าน'), f('branch', '📍 สาขา')] }),
  ],
  product: [
    s({ id: 'hook', label: 'Hook ชื่อสินค้า', shotSec: 1.0, presets: ['productTitle', 'bigWords', 'none'], defaultPreset: 'productTitle',
      fields: [f('title', 'ชื่อสินค้า', { required: true, placeholder: 'เช่น CUTEVERY' }), f('brand', 'แบรนด์', { placeholder: 'เช่น TOOGTONS' })] }),
    s({ id: 'detail', label: 'ไลฟ์สไตล์ / ดีเทล', shotSec: 1.5, presets: ['caption', 'typewriter', 'none'], defaultPreset: 'caption',
      fields: [f('text', 'คำบรรยาย', { placeholder: 'เช่น BABY TEE นุ้มมมนิ่มมม' })], optional: true }),
    productLook(1), productLook(2), productLook(3),
    s({ id: 'talk', label: 'พูดหน้ากล้อง', shotSec: null, clipLengthMaxSec: 20, volume: 1, presets: ['neonFrame', 'none'], defaultPreset: 'neonFrame',
      fields: [f('brand', 'ชื่อแบรนด์ (ตัวใหญ่)', { placeholder: 'เช่น TOOGTONS' })], optional: true }),
    s({ id: 'outro', label: 'ช่องทางซื้อ', shotSec: 3.0, presets: ['buyChannels', 'closingCard', 'none'], defaultPreset: 'buyChannels',
      fields: [f('brand', 'แบรนด์', { required: true }), f('channels', 'ช่องทาง (บรรทัดละช่อง)', { multiline: true, default: 'Shopee\nLazada\nLine OA\nTikTok' })] }),
  ],
  lifestyle: [
    s({ id: 'intro', label: 'Intro คอลลาจ', presets: ['collage'], defaultPreset: 'collage', fields: [f('title', 'ข้อความ', { default: '' })], optional: true, defaultEnabled: false }),
    s({ id: 'hook', label: 'Title', shotSec: 1.5, presets: ['serifTitle', 'productTitle', 'typewriter'], defaultPreset: 'serifTitle', fields: [f('title', 'Title', { placeholder: 'เช่น My Summer Day' })] }),
    s({ id: 'moments', label: 'ช็อตต่าง ๆ', shotSec: 1.0, presets: ['none', 'caption'], defaultPreset: 'none', fields: [f('text', 'คำบรรยาย')] }),
    s({ id: 'outro', label: 'ปิดท้าย', shotSec: 1.5, transitionIn: 'whiteFlash', presets: ['none', 'typewriter'], defaultPreset: 'none', fields: [f('text', 'ข้อความ')], optional: true }),
  ],
};

export const REVIEW_TYPES: ReviewType[] = ['fashion', 'clinic', 'food', 'product', 'lifestyle'];

const TARGETS: Record<ReviewType, [number, number]> = { fashion: [40, 60], clinic: [35, 60], food: [35, 60], product: [25, 40], lifestyle: [10, 20] };
/** Length range (seconds) that Feem's own reels of this type fall in. */
export const targetSecFor = (t: ReviewType): [number, number] => TARGETS[t];

export const allTransitionIds = (): Exclude<TransitionId, 'cut'>[] =>
  [...new Set(Object.values(TEMPLATES).flatMap(ts => ts.flatMap(d => [d.transitionIn, d.transitionBetween])))]
    .filter((x): x is Exclude<TransitionId, 'cut'> => !!x && x !== 'cut');

export const templateFor = (t: ReviewType): SectionDef[] => TEMPLATES[t];

export function sectionsFromTemplate(t: ReviewType): SectionState[] {
  return templateFor(t).map(d => ({
    sectionId: d.id, enabled: d.defaultEnabled, presetId: d.defaultPreset, placements: [],
    fields: Object.fromEntries(d.fields.map(x => [x.key, x.default ?? ''])),
  }));
}

export const allPresetIds = (): string[] =>
  [...new Set(Object.values(TEMPLATES).flatMap(ts => ts.flatMap(d => d.presets)))];

/** A plain part of the reel that only the script asks for (no template section fits it). */
const scene = (n: number): SectionDef => s({
  id: `scene${n}`, label: `ฉาก ${n}`, shotSec: 1.5, presets: ['none', 'caption', 'typewriter'], defaultPreset: 'none',
  fields: [f('text', 'ข้อความ')], optional: true,
});

/** The definition of a section, including extra looks/dishes and script-only scenes beyond the template. */
export function defFor(t: ReviewType, id: string): SectionDef | undefined {
  const tpl = TEMPLATES[t];
  const own = tpl.find(d => d.id === id);
  if (own) return own;
  const m = /^(look|dish|scene)(\d+)$/.exec(id);
  if (!m) return undefined;
  const n = Number(m[2]);
  if (m[1] === 'scene') return n >= 1 ? scene(n) : undefined;
  const last = [...tpl].reverse().find(d => d.id.startsWith(m[1]));
  if (!last) return undefined;
  return { ...last, id, label: last.label.replace(/\d+$/, String(n)), optional: true, defaultEnabled: false };
}

/** All section definitions a project uses, by id. */
export function defsFor(p: { reviewType: ReviewType; sections: { sectionId: string }[] }): Map<string, SectionDef> {
  const m = new Map(TEMPLATES[p.reviewType].map(d => [d.id, d]));
  for (const s of p.sections) if (!m.has(s.sectionId)) { const d = defFor(p.reviewType, s.sectionId); if (d) m.set(d.id, d); }
  return m;
}
