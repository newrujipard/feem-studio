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
  productTitle: { title: 'CUTEVERY', brand: 'TOOGTONS' }, caption: { text: 'BABY TEE นุ้มมมนิ่มมม' },
  lookWith: { with: 'With balloon skirt' }, neonFrame: { brand: 'TOOGTONS' },
  buyChannels: { brand: 'TOOGTONS', channels: 'Shopee\nLazada\nLine OA\nTikTok' },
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

import { execFileSync } from 'node:child_process';
/** Raw grey pixels of the outer 24px on both sides of a still. */
const edges = (png: string) => execFileSync('ffmpeg', ['-v', 'error', '-i', png, '-filter_complex',
  '[0]format=gray,split[a][b];[a]crop=24:ih:0:0[l];[b]crop=24:ih:iw-24:0[r];[l][r]hstack', '-f', 'rawvideo', '-']);

const LONG_ADDR = 'ชั้นสองอาคารเอ็มโพเรียมสุขุมวิทยี่สิบสี่ ใกล้บีทีเอสพร้อมพงษ์ ทางออกสอง';
const LONG: Record<string, Record<string, string>> = {
  placeTag: { shop: 'House of Aren', branch: LONG_ADDR },
  closingCard: { shop: 'House of Aren', branch: LONG_ADDR },
  placeTitle: { name: 'Airis Clinic', branch: LONG_ADDR },
  itemLabel: { name: 'Ultraformer III', shop: LONG_ADDR },
  popupBox: { title: 'Pop-up store ที่เอ็มโพเรียมและสยามดิสคัฟเวอรี่', detail: 'x', until: '28 ตุลาคม 2026 และสยามดิสคัฟเวอรี่ 30 พฤศจิกายน 2026' },
  stackLines: { lines: `ได้ลองชุดจริงทุกตัวก่อนตัดสินใจซื้อแบบสบายใจ\n${LONG_ADDR}` },
  typewriter: { text: LONG_ADDR + LONG_ADDR },
  searchBox: { text: LONG_ADDR },
  priceFire: { price: '12,900.- (จากปกติ 25,000.-)' },
  collage: { title: 'House of Aren สุขุมวิทสามสิบเอ็ด Pop-up' },
  tipLabel: { lines: LONG_ADDR },
  productTitle: { title: 'CUTEVERY BABY TEE SUPER SOFT COTTON', brand: LONG_ADDR },
  caption: { text: LONG_ADDR },
  lookWith: { with: 'With balloon skirt and a pink ribbon cardigan from the same brand' },
  neonFrame: { brand: 'TOOGTONS OFFICIAL STORE THAILAND' },
  buyChannels: { brand: LONG_ADDR, channels: `Shopee\n${LONG_ADDR}\nTikTok` },
};

describe('long text stays inside the frame', () => {
  it('no preset draws into the outer 24px with long Thai text', async () => {
    const bad: string[] = [];
    for (const [presetId, fields] of Object.entries(LONG)) {
      const shots: Record<string, Buffer> = {};
      for (const [k, f] of [['empty', {}], ['long', fields]] as const) {
        const inputProps = { presetId, fields: f, index: 1, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
        const composition = await selectComposition({ serveUrl, id: 'PresetPreview', inputProps, browserExecutable: browserExecutable() });
        const output = join(OUT, `edge-${presetId}-${k}.png`);
        await renderStill({ serveUrl, composition, inputProps, output, frame: 45, browserExecutable: browserExecutable() });
        shots[k] = edges(output);
      }
      let maxDiff = 0;
      for (let i = 0; i < shots.empty.length; i++) maxDiff = Math.max(maxDiff, Math.abs(shots.empty[i] - shots.long[i]));
      if (maxDiff > 10) bad.push(`${presetId} (${maxDiff})`);
    }
    expect(bad).toEqual([]);
  }, 600000);
});
