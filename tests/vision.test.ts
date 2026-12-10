import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeVision, catalogue, matchPrompt, applyMatch } from '../src/shared/vision';
import { applyScript, parseScript } from '../src/shared/script';
import { sectionsFromTemplate } from '../src/shared/templates';
import { buildTimeline } from '../src/shared/timeline';
import type { Clip, Project, VisionShot } from '../src/shared/types';

const SAMPLE = readFileSync(join(__dirname, 'fixtures/scripts/deardarling.txt'), 'utf8');
const clip = (id: string, dur = 30): Clip => ({ id, sourceName: `${id}.MOV`, kind: 'video', durationSec: dur, width: 1080, height: 1920, normalizedPath: '', proxyPath: `/${id}`, thumbPath: '' });
const shot = (inSec: number, outSec: number, desc: string, extra: Partial<VisionShot> = {}): VisionShot =>
  ({ inSec, outSec, desc, outfit: '', kind: 'full' as const, action: '', feem: true, quality: 4, ...extra });

describe('normalizeVision', () => {
  it('keeps shots inside the clip, at least 0.3 s long, in time order, quality 1–5', () => {
    const v = normalizeVision({ shots: [shot(20, 40, 'b'), shot(2, 1, 'bad'), shot(-1, 5, 'a', { quality: 9 }), shot(10, 10.1, 'tiny')] }, 30, 'm');
    expect(v.model).toBe('m');
    expect(v.shots.map(s => [s.inSec, s.outSec, s.desc, s.quality])).toEqual([[0, 5, 'a', 5], [20, 30, 'b', 4]]);
  });
  it('survives junk from the model', () => {
    expect(normalizeVision(null, 10, 'm').shots).toEqual([]);
    expect(normalizeVision({ shots: [{ inSec: 'x' }] }, 10, 'm').shots).toEqual([]);
  });
});

describe('matching shots to the script', () => {
  const base = (): Project => {
    const clips = [clip('a'), clip('b'), clip('talk', 60)];
    clips[0].vision = { model: 'm', shots: [shot(0, 4, 'ฟีมใส่เสื้อลายจีนสีแดงเดินเข้ากล้อง', { outfit: 'เสื้อลายจีนแดง' }), shot(4, 8, 'ซูมคอเสื้อจีน กระดุมจีน', { kind: 'detail', outfit: 'เสื้อลายจีนแดง' })] };
    clips[1].vision = { model: 'm', shots: [shot(0, 6, 'ฟีมใส่กระโปรงพลีทยาวสีครีม หมุนตัว', { outfit: 'กระโปรงพลีทครีม' }), shot(6, 12, 'ฟีมนั่ง ลายผ้ากระโปรง', { outfit: 'กระโปรงพลีทครีม' })] };
    clips[2].vision = { model: 'm', shots: [shot(0, 20, 'ฟีมพูดหน้ากล้อง', { kind: 'talking', speech: 'ใครกำลังหาชุดสวย ๆ' })] };
    const p: Project = { id: 'p', name: 'n', reviewType: 'fashion', createdAt: '', updatedAt: '', clips, sections: sectionsFromTemplate('fashion'),
      audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
    return applyScript(p, parseScript(SAMPLE));
  };

  it('lists every seen shot with a short id the model can answer with', () => {
    const cat = catalogue(base());
    expect(cat.map(c => c.id)).toEqual(['a1', 'a2', 'b1', 'b2', 'talk1']);
    expect(cat[1]).toMatchObject({ clipId: 'a', inSec: 4, outSec: 8 });
  });

  it('asks with the script parts in order (notes, voice-over, length) and the shot list', () => {
    const p = base();
    const prompt = matchPrompt(p, catalogue(p));
    expect(prompt).toContain('look1');
    expect(prompt).toContain('Close-up ลายผ้าและสีสัน');
    expect(prompt).toContain('ซูมคอเสื้อจีน กระดุมจีน');
    expect(prompt.indexOf('hook')).toBeLessThan(prompt.indexOf('look1'));
    expect(prompt).not.toContain('"tour"'); // parts the script switched off are not offered
  });

  it('places the chosen shots with the model\'s reasons, ignoring made-up ids and bad ranges', () => {
    const p = base();
    const cat = catalogue(p);
    const out = applyMatch(p, { sections: [
      { sectionId: 'hook', shots: [{ id: 'a1', inSec: 0.5, outSec: 3, reason: 'เดินเข้ากล้องตามสคริปต์' }] },
      { sectionId: 'look1', shots: [{ id: 'a2', inSec: 4, outSec: 7, reason: 'ซูมกระดุมจีน' }, { id: 'zz9', inSec: 0, outSec: 1, reason: 'x' }, { id: 'a1', inSec: 50, outSec: 60, reason: 'out of range' }] },
      { sectionId: 'tour', shots: [{ id: 'b1', inSec: 0, outSec: 2, reason: 'not in script' }] },
    ] }, cat);
    const sec = (id: string) => out.sections.find(s => s.sectionId === id)!;
    expect(sec('hook').placements).toEqual([{ clipId: 'a', inSec: 0.5, outSec: null, limitSec: 3, mirror: false, reason: 'เดินเข้ากล้องตามสคริปต์' }]);
    expect(sec('look1').placements.map(pl => pl.clipId)).toEqual(['a', 'a']);
    expect(sec('look1').placements[1]).toMatchObject({ inSec: 0, limitSec: 4 }); // clamped into the shot a1
    expect(sec('tour').placements).toEqual([]);
    expect(buildTimeline(out, c => c.proxyPath).shots.length).toBeGreaterThan(0);
  });

  it('keeps parts the user already filled', () => {
    const p = base();
    p.sections.find(s => s.sectionId === 'look2')!.placements = [{ clipId: 'b', inSec: 1, outSec: null, mirror: true }];
    const out = applyMatch(p, { sections: [{ sectionId: 'look2', shots: [{ id: 'a1', inSec: 0, outSec: 2, reason: '' }] }] }, catalogue(p));
    expect(out.sections.find(s => s.sectionId === 'look2')!.placements).toEqual([{ clipId: 'b', inSec: 1, outSec: null, mirror: true }]);
  });
});

describe('what the AI saw, while editing', () => {
  it('describes the placed shot and offers same-outfit, best-looking shots first', async () => {
    const { seenAt, aiSuggestions } = await import('../src/shared/vision');
    const clips = [clip('a'), clip('b')];
    clips[0].vision = { model: 'm', shots: [shot(0, 4, 'แดงเดิน', { outfit: 'แดง', quality: 3 }), shot(4, 8, 'แดงหมุน', { outfit: 'แดง', quality: 5 })] };
    clips[1].vision = { model: 'm', shots: [shot(0, 5, 'ฟ้านั่ง', { outfit: 'ฟ้า', quality: 5 }), shot(5, 9, 'แดงยิ้ม', { outfit: 'แดง', quality: 4 })] };
    const p: Project = { id: 'p', name: 'n', reviewType: 'fashion', createdAt: '', updatedAt: '', clips,
      sections: sectionsFromTemplate('fashion').map(s => (s.sectionId === 'look1' ? { ...s, placements: [{ clipId: 'a', inSec: 1, outSec: null, mirror: false }] } : s)),
      audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
    expect(seenAt(p, 'a', 1)?.desc).toBe('แดงเดิน');
    expect(seenAt(p, 'b', 20)).toBeUndefined();
    expect(aiSuggestions(p, { sectionId: 'look1', index: 0 }, 5).map(s => s.desc)).toEqual(['แดงหมุน', 'แดงยิ้ม', 'ฟ้านั่ง']);
  });
});
