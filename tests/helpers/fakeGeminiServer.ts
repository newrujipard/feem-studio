// Fake Gemini for the browser tests (fixed port 4798): every clip has one nice shot; the editor model picks it.
import { fakeGemini } from './fakeGemini';
const g = await fakeGemini({
  describe: n => ({ shots: [{ inSec: 0, outSec: 1.2, desc: `ฟีมเดินเข้ากล้อง ช็อตที่ ${n}`, outfit: n % 2 ? 'เสื้อลายจีนแดง' : 'กระโปรงพลีทครีม', kind: 'full', action: 'เดิน', feem: true, quality: 5 }] }),
  match: prompt => {
    const ids = [...prompt.matchAll(/\n(\S+) \| [\d.]+–/g)].map(m => m[1]);
    const parts = [...prompt.matchAll(/^- "([^"]+)"/gm)].map(m => m[1]);
    return { sections: parts.map((sectionId, i) => ({ sectionId, shots: [{ id: ids[i % ids.length], inSec: 0, outSec: 1.2, reason: `ตรงกับสคริปต์ท่อน ${sectionId}` }] })) };
  },
}, 4798);
console.log(`fake gemini on ${g.url}`);
