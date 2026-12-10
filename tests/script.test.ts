import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseScript, estimateVoSec, applyScript } from '../src/shared/script';
import { sectionsFromTemplate } from '../src/shared/templates';
import { buildTimeline } from '../src/shared/timeline';
import type { Project } from '../src/shared/types';

const SAMPLE = readFileSync(join(__dirname, 'fixtures/scripts/deardarling.txt'), 'utf8');
const project = (t: Project['reviewType']): Project => ({ id: 'p', name: 'n', reviewType: t, createdAt: '', updatedAt: '',
  clips: [{ id: 'a', sourceName: 'a', kind: 'video', durationSec: 60, width: 1080, height: 1920, normalizedPath: '', proxyPath: '/a', thumbPath: '' }],
  sections: sectionsFromTemplate(t), audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } });

describe('parseScript', () => {
  const s = parseScript(SAMPLE);
  it('finds the two looks with their product names', () => {
    expect(s.looks.map(l => l.product)).toEqual(['Shenzhen Top', 'Wuhan Pleated Maxi Skirt']);
  });
  it('splits shots, voice-over and visual notes per part', () => {
    expect(s.intro.visual).toEqual(['เปิดด้วยช็อตใส่ชุดเต็มลุค เดินเข้ากล้อง']);
    expect(s.intro.vo).toBe('12.12 เดียร์ดาร์ลิ้งกลับมาขายชุดตรุษจีนแล้ววว! ปีใหม่จีนยังมาไม่ถึง แต่ชุดถึงแล้ว');
    expect(s.looks[0].shots).toEqual(['Close-up ลายผ้าและสีสัน', 'ซูมดีเทลคอเสื้อและกระดุมจีน']);
    expect(s.looks[1].shots).toHaveLength(3);
    expect(s.looks[1].vo).toMatch(/^ท่อนล่างฟีมแมตช์กับ Wuhan Pleated Maxi Skirt ได้ลุคหวาน/);
    expect(s.outro.visual).toEqual(['รวมช็อตสวย ๆโพสๆ']);
    expect(s.outro.vo).toMatch(/^ใครกำลังหาชุดสวย ๆ.*น่ารักมากกก!$/);
  });
  it('keeps the post caption apart', () => {
    expect(s.caption).toBe('ไม่ค่อยรีบเท่าไหร่\nแต่ใจไปตรุษจีนละ\n💖🧧');
  });
  it('handles a script with no looks and plain dashes', () => {
    const t = parseScript('VO\n"เปิดร้านใหม่แล้ว"\n\nLook 1 - Fig & Tonka\n- เดินเข้ามา\nVO\n"ชุดแรก"');
    expect(t.intro.vo).toBe('เปิดร้านใหม่แล้ว');
    expect(t.looks).toEqual([{ title: 'Look 1 - Fig & Tonka', product: 'Fig & Tonka', shots: ['เดินเข้ามา'], vo: 'ชุดแรก', visual: [] }]);
    expect(parseScript('').looks).toEqual([]);
  });
});

describe('estimateVoSec', () => {
  it('estimates Thai reading time at about 13 characters a second, English 2.5 words a second, rounded to 0.5s', () => {
    expect(estimateVoSec('')).toBe(0);
    expect(estimateVoSec('ปีใหม่จีนยังมาไม่ถึง แต่ชุดถึงแล้ว')).toBe(2.5);
    expect(estimateVoSec('Wuhan Pleated Maxi Skirt')).toBe(1.5);
  });
});

describe('applyScript', () => {
  it('fills look names, enables only the looks the script has, and stores notes + timing', () => {
    const p = applyScript(project('fashion'), parseScript(SAMPLE));
    const sec = (id: string) => p.sections.find(s => s.sectionId === id)!;
    expect(sec('look1').fields.brand).toBe('Shenzhen Top');
    expect(sec('look2').fields.brand).toBe('Wuhan Pleated Maxi Skirt');
    expect(sec('look3').enabled).toBe(false);
    expect(sec('look1').notes!.shots).toEqual(['Close-up ลายผ้าและสีสัน', 'ซูมดีเทลคอเสื้อและกระดุมจีน']);
    expect(sec('look1').targetSec).toBeGreaterThan(5);
    expect(sec('hook').notes!.vo).toMatch(/^12\.12/);
    expect(sec('outro').notes!.vo).toMatch(/^ใครกำลังหาชุด/);
    expect(p.script!.caption).toMatch(/ตรุษจีน/);
  });
  it('uses the "With …" field for product reviews', () => {
    const p = applyScript(project('product'), parseScript(SAMPLE));
    expect(p.sections.find(s => s.sectionId === 'look1')!.fields.with).toBe('Shenzhen Top');
  });
  it('a section timed by its voice-over spreads that time over its shots', () => {
    const p = applyScript(project('fashion'), parseScript(SAMPLE));
    const look1 = p.sections.find(s => s.sectionId === 'look1')!;
    look1.placements = [0, 1, 2].map(i => ({ clipId: 'a', inSec: i * 10, outSec: null, mirror: false }));
    const t = buildTimeline(p, c => c.proxyPath);
    const total = t.shots.reduce((a, s) => a + s.durationInFrames, 0);
    expect(total).toBe(Math.round(look1.targetSec! * 30));
  });
});

describe('script decides the structure', () => {
  const order = (p: Project) => p.sections.filter(s => s.enabled).map(s => s.sectionId);
  it('reads the script as ordered blocks', () => {
    const b = parseScript(SAMPLE).blocks;
    expect(b.map(x => x.kind)).toEqual(['scene', 'look', 'look', 'scene']);
    expect(b[1].kind === 'look' && b[1].product).toBe('Shenzhen Top');
    expect(b[3].visual).toEqual(['รวมช็อตสวย ๆโพสๆ']);
  });
  it('turns on only the parts the script has, in the script\'s order, named after the script', () => {
    const p = applyScript(project('fashion'), parseScript(SAMPLE));
    expect(order(p)).toEqual(['hook', 'look1', 'look2', 'outro']);
    expect(p.sections.slice(0, 4).map(s => s.sectionId)).toEqual(['hook', 'look1', 'look2', 'outro']);
    expect(p.sections.find(s => s.sectionId === 'tour')!.enabled).toBe(false);
    expect(p.sections.find(s => s.sectionId === 'look1')!.label).toBe('LOOK 1 · Shenzhen Top');
    expect(p.sections.find(s => s.sectionId === 'outro')!.label).toBe('รวมช็อตสวย ๆโพสๆ');
  });
  it('makes as many looks as the script has, and a plain scene for a part no template section fits', () => {
    const text = '🎬 ภาพ: เดินเข้าร้าน\nสวัสดีค่า\n\n🎬 ภาพ: พาชมร้าน ราวเสื้อ\nร้านนี้กว้างมาก\n\n' +
      [1, 2, 3, 4].map(n => `LOOK ${n} – BRAND${n}\n\nVO\nชุดที่ ${n}`).join('\n\n') +
      '\n\n🎬 ภาพ: เล่นกับน้องแมว\nแมวน่ารัก\n\n🎬 ภาพ: ปิดท้ายโบกมือ\nบ๊ายบาย';
    const p = applyScript(project('fashion'), parseScript(text));
    expect(order(p)).toEqual(['hook', 'tour', 'look1', 'look2', 'look3', 'look4', 'scene1', 'outro']);
    const t = buildTimeline({ ...p, sections: p.sections.map(s => (s.enabled ? { ...s, placements: [{ clipId: 'a', inSec: 0, outSec: null, mirror: false }] } : s)) }, c => c.proxyPath);
    expect(new Set(t.shots.map(s => s.sectionId))).toEqual(new Set(order(p)));
  });
  it('keeps shots already placed in a part that stays', () => {
    const base = project('fashion');
    base.sections.find(s => s.sectionId === 'look1')!.placements = [{ clipId: 'a', inSec: 4, outSec: null, mirror: false }];
    const p = applyScript(base, parseScript(SAMPLE));
    expect(p.sections.find(s => s.sectionId === 'look1')!.placements).toHaveLength(1);
  });
});
