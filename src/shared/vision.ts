import type { ClipVision, Placement, Project, ShotKind, VisionShot } from './types';
import { defsFor } from './templates';
import { MIN_SHOT_SEC } from './timeline';

const KINDS: ShotKind[] = ['full', 'medium', 'closeup', 'detail', 'scenery', 'talking', 'selfie', 'other'];
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN);
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Cleans what the model said about a clip: shots inside the clip, ≥0.3 s, in time order. */
export function normalizeVision(raw: any, durationSec: number, model: string): ClipVision {
  const list: any[] = Array.isArray(raw?.shots) ? raw.shots : [];
  const shots: VisionShot[] = [];
  for (const x of list) {
    const a = Math.max(0, num(x?.inSec)), b = Math.min(durationSec, num(x?.outSec));
    if (!(b - a >= MIN_SHOT_SEC)) continue;
    const q = Math.round(num(x?.quality));
    shots.push({
      inSec: r2(a), outSec: r2(b), desc: str(x?.desc), outfit: str(x?.outfit),
      kind: KINDS.includes(x?.kind) ? x.kind : 'other', action: str(x?.action), feem: x?.feem !== false,
      quality: Number.isFinite(q) ? Math.min(5, Math.max(1, q)) : 3,
      ...(str(x?.speech) ? { speech: str(x.speech) } : {}),
    });
  }
  shots.sort((p, q) => p.inSec - q.inSec);
  return { model, shots };
}

/** What we ask the model for each clip (JSON schema in Gemini's OpenAPI subset). */
export const DESCRIBE_SCHEMA = {
  type: 'OBJECT', properties: { shots: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    inSec: { type: 'NUMBER' }, outSec: { type: 'NUMBER' }, desc: { type: 'STRING' }, outfit: { type: 'STRING' },
    kind: { type: 'STRING', enum: KINDS }, action: { type: 'STRING' }, feem: { type: 'BOOLEAN' },
    quality: { type: 'INTEGER' }, speech: { type: 'STRING' },
  }, required: ['inSec', 'outSec', 'desc', 'outfit', 'kind', 'action', 'feem', 'quality'] } } }, required: ['shots'],
};

export const DESCRIBE_PROMPT = `คุณคือคนตัดต่อมืออาชีพที่กำลังดูฟุตเทจดิบของอินฟลูเอนเซอร์ชื่อ "ฟีม" (ผู้หญิง) สำหรับทำคลิปรีวิว Reels แนวตั้ง
ดูวิดีโอนี้ทั้งคลิป แล้วแบ่งเป็นช็อตที่ "ใช้ได้จริง" ช็อตละ 1–6 วินาที ตามจังหวะที่ภาพเปลี่ยน (มุมกล้อง ท่าทาง ชุด หรือสิ่งที่ถ่าย)
สำหรับแต่ละช็อตให้บอก:
- inSec, outSec: วินาทีเริ่ม-จบในคลิปนี้ (ทศนิยม 1 ตำแหน่ง)
- desc: เห็นอะไร ทำอะไร เป็นภาษาไทยสั้น ๆ ชัด ๆ เช่น "ฟีมใส่เสื้อลายจีนแดง เดินเข้ากล้อง ยิ้ม"
- outfit: ชุดที่ฟีมใส่ (สี ทรง ลาย) ให้เรียกชุดเดียวกันด้วยคำเดิมทุกครั้ง ถ้าไม่เห็นชุดให้เป็น ""
- kind: full (เต็มตัว) / medium (ครึ่งตัว) / closeup (หน้า) / detail (ดีเทลผ้า สินค้า กระดุม) / scenery (ร้าน บรรยากาศ ของ) / talking (พูดหน้ากล้อง) / selfie / other
- action: ท่าทาง เช่น เดิน หมุนตัว โพส นั่ง ชี้ ยิ้ม
- feem: ฟีมอยู่ในภาพไหม
- quality: 1–5 ความสวยพร้อมใช้ (1 = เบลอ สั่น หลับตา หลุดเฟรม กำลังจัดชุด; 5 = สวยพร้อมลงคลิป)
- speech: ถ้ามีคนพูด ให้ถอดคำพูดภาษาไทยตามจริง
ข้ามช่วงที่ใช้ไม่ได้เลย (กล้องตก มือบังเลนส์ ยืนเฉย ๆ ตั้งกล้อง)`;

export interface CatalogueShot extends VisionShot { id: string; clipId: string }

/** Every seen shot with a short id: clip id + running number (a1, a2, b1 …). */
export function catalogue(p: Project): CatalogueShot[] {
  return p.clips.flatMap(c => (c.vision?.shots ?? []).map((s, i) => ({ ...s, id: `${c.id}${i + 1}`, clipId: c.id })));
}

/** The question for the editor model: the script's parts in order, then every shot it may choose from. */
export function matchPrompt(p: Project, cat: CatalogueShot[]): string {
  const defs = defsFor(p);
  const parts = p.sections.filter(s => s.enabled && s.placements.length === 0 && defs.has(s.sectionId)).map(s => {
    const n = s.notes;
    const sec = s.targetSec ?? null;
    const shots = defs.get(s.sectionId)!.clipLengthMaxSec ? 1 : Math.max(1, Math.round((sec ?? 4.5) / 1.5));
    return [`- "${s.sectionId}" (${s.label ?? defs.get(s.sectionId)!.label})`,
      n?.visual.length ? `  ภาพ: ${n.visual.join(' / ')}` : '',
      n?.shots.length ? `  ช็อตที่ต้องมี: ${n.shots.join(' / ')}` : '',
      n?.vo ? `  บทพากย์: ${n.vo}` : '',
      `  ยาวประมาณ ${sec ?? 4.5} วิ → ประมาณ ${shots} ช็อต`].filter(Boolean).join('\n');
  });
  const list = cat.map(c => `${c.id} | ${c.inSec}–${c.outSec}s | ${c.kind} | q${c.quality}${c.feem ? '' : ' | ไม่มีฟีม'} | ชุด: ${c.outfit || '-'} | ${c.desc}${c.action ? ` (${c.action})` : ''}${c.speech ? ` | พูดว่า: "${c.speech}"` : ''}`);
  return `คุณคือคนตัดต่อคลิปรีวิว Reels ให้อินฟลูเอนเซอร์ "ฟีม" เลือกช็อตจากฟุตเทจให้ตรงกับสคริปต์ทีละท่อน เหมือนคนตัดต่อจริง
กติกา:
1. ยึดสคริปต์เป็นหลัก: ทุกท่อนต้องได้ช็อตที่ "ตรงกับภาพที่สคริปต์เขียน" เช่น สคริปต์เขียน Close-up ลายผ้า ต้องเลือกช็อต detail ของลายผ้าชุดนั้นจริง ๆ
2. แต่ละ LOOK ต้องใช้ช็อตที่ฟีมใส่ "ชุดของลุคนั้น" เท่านั้น (ดูจากชื่อสินค้าในสคริปต์และช่อง "ชุด") ห้ามปนชุดอื่น
3. ท่อนที่ฟีมพูดหน้ากล้อง ให้เลือกช็อต talking ที่คำพูดตรงกับบทพากย์ที่สุด
4. เลือกช็อตคุณภาพสูง (q4–5) ก่อน ไม่ใช้ช็อตเดียวกันซ้ำ ยกเว้นท่อนเปิด (hook) หรือท่อนรวมช็อต ใช้ซ้ำได้
5. ในแต่ละช็อตเลือกช่วง inSec–outSec ที่สวยที่สุด (อยู่ในช่วงของช็อตนั้น) และบอกเหตุผลสั้น ๆ เป็นภาษาไทย
6. เรียงช็อตในแต่ละท่อนให้เล่าเรื่องลื่น ตามลำดับที่สคริปต์เขียน

ท่อนของคลิป (เรียงตามสคริปต์):
${parts.join('\n')}

ช็อตที่มี (id | ช่วงเวลาในคลิป | ชนิด | คุณภาพ | ชุด | รายละเอียด):
${list.join('\n')}

ตอบเป็น JSON: sections = รายการท่อนตาม sectionId ข้างบน แต่ละท่อนมี shots = [{ id, inSec, outSec, reason }]`;
}

export const MATCH_SCHEMA = {
  type: 'OBJECT', properties: { sections: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    sectionId: { type: 'STRING' },
    shots: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, inSec: { type: 'NUMBER' }, outSec: { type: 'NUMBER' }, reason: { type: 'STRING' },
    }, required: ['id', 'inSec', 'outSec', 'reason'] } },
  }, required: ['sectionId', 'shots'] } } }, required: ['sections'],
};

/**
 * Puts the model's choice on the timeline. Only enabled, still-empty parts are filled; unknown ids are skipped;
 * a range outside its shot falls back to the whole shot. The voice-over timing still sets how long shots run.
 */
export function applyMatch(p: Project, raw: any, cat: CatalogueShot[]): Project {
  const byId = new Map(cat.map(c => [c.id, c]));
  const fill = new Map<string, Placement[]>();
  for (const sec of Array.isArray(raw?.sections) ? raw.sections : []) {
    const target = p.sections.find(s => s.sectionId === sec?.sectionId);
    if (!target || !target.enabled || target.placements.length || fill.has(target.sectionId)) continue;
    const placed: Placement[] = [];
    for (const x of Array.isArray(sec.shots) ? sec.shots : []) {
      const c = byId.get(str(x?.id));
      if (!c) continue;
      let a = Math.max(c.inSec, num(x?.inSec)), b = Math.min(c.outSec, num(x?.outSec));
      if (!(b - a >= MIN_SHOT_SEC)) { a = c.inSec; b = c.outSec; }
      placed.push({ clipId: c.clipId, inSec: r2(a), outSec: null, limitSec: r2(b), mirror: false, ...(str(x?.reason) ? { reason: str(x.reason) } : {}) });
    }
    if (placed.length) fill.set(target.sectionId, placed);
  }
  return { ...p, sections: p.sections.map(s => (fill.has(s.sectionId) ? { ...s, placements: fill.get(s.sectionId)! } : s)) };
}

/** What the AI saw at a moment of a clip, if it watched it. */
export function seenAt(p: Project, clipId: string, sec: number): VisionShot | undefined {
  return p.clips.find(c => c.id === clipId)?.vision?.shots.find(s => sec >= s.inSec && sec < s.outSec);
}

/** Other shots for "เปลี่ยนช็อต": same outfit as the placed shot first, then the best-looking; not already used. */
export function aiSuggestions(p: Project, ref: { sectionId: string; index: number }, n: number): CatalogueShot[] {
  const pl = p.sections.find(s => s.sectionId === ref.sectionId)?.placements[ref.index];
  if (!pl) return [];
  const here = seenAt(p, pl.clipId, pl.inSec);
  const used = p.sections.flatMap(s => s.placements);
  const isUsed = (c: CatalogueShot) => used.some(u => u.clipId === c.clipId && u.inSec >= c.inSec && u.inSec < c.outSec);
  const same = (c: CatalogueShot) => (here?.outfit && c.outfit === here.outfit ? 1 : 0);
  return catalogue(p).filter(c => !isUsed(c) && c.quality >= 2)
    .sort((a, b) => same(b) - same(a) || b.quality - a.quality)
    .slice(0, n);
}
