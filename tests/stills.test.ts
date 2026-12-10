import { describe, it, expect, beforeAll } from 'vitest';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderStill, selectComposition } from '@remotion/renderer';
import { getBundle, browserExecutable } from '../src/server/bundle';
import { PRESET_IDS } from '../remotion/text/presetIds';

const OUT = join(__dirname, 'out', 'presets');
const FIELDS: Record<string, Record<string, string>> = {
  collage: { title: 'House of Aren' }, hookBox: { text: 'หาชุดสวยไป Event' }, typewriter: { text: 'Try on look!' },
  placeTag: { shop: 'House of Aren', branch: 'สุขุมวิท 31' }, lookLabel: { brand: 'Fig & Tonka' },
  stackLines: { lines: 'ได้ลองชุดจริง\nสัมผัสเนื้อผ้า ดีเทล\nไม่ต้องรอหิ้ว' },
  popupBox: { title: 'Pop-up store', detail: 'ชั้น 2 ห้างเอ็มโพเรียม', until: '28 ตุลาคม 2026' },
  closingCard: { shop: 'Airis Clinic', branch: 'The Phyll Sukhumvit 54' }, bigWords: { text: 'ใช้มาร์ก งกมั้ย?' },
  searchBox: { text: 'คลินิกหน้าใส สุขุมวิท' }, beforeAfter: { text: 'แค่ 5 นาที' }, placeTitle: { name: 'Airis Clinic', branch: 'สุขุมวิท 54' },
  itemLabel: { name: 'Ultraformer III', shop: 'Airis Clinic' }, tipLabel: { lines: 'Tip 1\nTip 2' }, priceFire: { price: '2,000.-' },
  serifTitle: { title: 'Yakitori Omakase' }, none: {},
};

let serveUrl: string;
beforeAll(async () => { mkdirSync(OUT, { recursive: true }); serveUrl = await getBundle(); });

describe('preset stills', () => {
  it('renders one still per preset', async () => {
    for (const presetId of PRESET_IDS) {
      const inputProps = { presetId, fields: FIELDS[presetId], index: 1, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
      const composition = await selectComposition({ serveUrl, id: 'PresetPreview', inputProps, browserExecutable: browserExecutable() });
      const output = join(OUT, `${presetId}.png`);
      await renderStill({ serveUrl, composition, inputProps, output, frame: 40, browserExecutable: browserExecutable() });
      expect(statSync(output).size).toBeGreaterThan(1000);
    }
  }, 600000);
});
