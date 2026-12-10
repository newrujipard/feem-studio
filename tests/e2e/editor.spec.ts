import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const FIXTURES = execFileSync(join(import.meta.dirname, '..', 'fixtures', 'make-fixtures.sh')).toString().trim();
const SCRIPT = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'scripts', 'deardarling.txt'), 'utf8');

async function drag(page: Page, from: Locator, to: Locator) {
  await to.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function newProject(page: Page, name: string, folder = FIXTURES) {
  await page.goto(`/?folder=${encodeURIComponent(folder)}`);
  await page.getByPlaceholder('ชื่องาน').fill(name);
  await page.getByRole('button', { name: /ลองชุด/ }).click();
  await page.getByRole('button', { name: 'สร้าง' }).click();
}
async function importFootage(page: Page, count: number) {
  await page.getByRole('button', { name: 'เลือกโฟลเดอร์ฟุตเทจ' }).click();
  await expect(page.getByTestId('clip')).toHaveCount(count, { timeout: 120_000 });
  await expect(page.getByText(/กำลังนำเข้า/)).toHaveCount(0, { timeout: 120_000 });
}

test('script + footage → Autocut → fix a look name → export', async ({ page }) => {
  await newProject(page, 'ตรุษจีน autocut');
  await importFootage(page, 5);
  await page.getByRole('button', { name: /^สคริปต์/ }).click();
  await page.getByPlaceholder(/วางสคริปต์/).fill(SCRIPT);
  await page.getByRole('button', { name: 'ใช้สคริปต์นี้' }).click();
  await expect(page.getByTestId('script-caption')).toContainText('ตรุษจีน');
  await page.getByRole('button', { name: '✨ Autocut' }).click();
  await expect(page.getByTestId('block').first()).toBeVisible({ timeout: 60_000 });
  expect(await page.getByTestId('block').count()).toBeGreaterThanOrEqual(3);

  await page.getByTestId('textbar-look1').click();
  await expect(page.getByTestId('field-look1-brand')).toHaveValue('Shenzhen Top');
  await page.getByTestId('field-look1-brand').fill('Fig & Tonka');
  await expect(page.getByTestId('preview').getByText('Fig & Tonka')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('preview').getByText('Look 1')).toBeVisible();
  await page.screenshot({ path: 'tests/out/editor-capcut.png' });

  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('button', { name: 'เจนคลิป' }).click();
  await expect(page.getByText('เสร็จแล้ว')).toBeVisible({ timeout: 240_000 });
});

test('swap a shot from suggestions, trim by dragging its edge, undo', async ({ page }) => {
  await newProject(page, 'แก้ช็อต');
  await importFootage(page, 5);
  await page.getByRole('button', { name: '✨ Autocut' }).click();
  const first = page.getByTestId('block').first();
  await expect(first).toBeVisible({ timeout: 60_000 });
  await first.click();
  await expect(page.getByTestId('inspector-shot')).toBeVisible();
  const before = await first.getAttribute('style');
  const sugg = page.getByTestId('suggestion');
  if (await sugg.count()) {
    await sugg.first().click();
    await expect.poll(async () => first.getAttribute('style')).not.toBe(before);
  }
  const dur = first.locator('.dur');
  const was = Number((await dur.textContent())!.replace('s', ''));
  const h = (await first.getByTestId('trim-handle').boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x - 30, h.y + h.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number((await dur.textContent())!.replace('s', ''))).toBeLessThan(was);
  await page.getByTitle('ย้อนกลับ').click();
  await expect.poll(async () => Number((await dur.textContent())!.replace('s', ''))).toBe(was);
});

test('long clips split into shots; drop a shot on a section; pick one on the filmstrip', async ({ page }) => {
  await newProject(page, 'แยกช็อต', join(FIXTURES, 'multi'));
  await importFootage(page, 1);
  await page.getByRole('button', { name: /✂ 3 ช็อต/ }).click();
  await expect(page.getByTestId('segment')).toHaveCount(3);
  await drag(page, page.getByTestId('segment').nth(1), page.getByTestId('chip-look1'));
  await expect(page.getByTestId('block')).toHaveCount(1);
  await page.getByRole('button', { name: 'ตัดช็อตเอง' }).click();
  await expect(page.getByTestId('strip-tile')).toHaveCount(8);
  await page.getByTestId('strip-tile').nth(5).click();
  await page.getByTestId('strip-tile').nth(6).click();
  await expect(page.getByText(/5\.0 – 7\.0 วิ/)).toBeVisible();
  await page.getByRole('button', { name: 'เพิ่มเป็นช็อต' }).click();
  await expect(page.getByRole('button', { name: /✂ 4 ช็อต/ })).toBeVisible();
});

test('the editor fits one screen on a small laptop: white/pink panels, black stage', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await newProject(page, 'หน้าเดียว');
  await importFootage(page, 5);
  await page.getByRole('button', { name: '✨ Autocut' }).click();
  await expect(page.getByTestId('block').first()).toBeVisible({ timeout: 60_000 });
  // tall panel content (the script with its voice-over list, a selected part's notes) must scroll inside its panel
  await page.getByRole('button', { name: /^สคริปต์/ }).click();
  await page.getByPlaceholder(/วางสคริปต์/).fill(SCRIPT + '\n' + SCRIPT);
  await page.getByRole('button', { name: 'ใช้สคริปต์นี้' }).click();
  await expect(page.getByTestId('script-caption')).toBeVisible();
  await page.getByTestId('chip-look1').click();
  const size = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, vh: innerHeight, vw: innerWidth }));
  expect(size.h).toBeLessThanOrEqual(size.vh);
  expect(size.w).toBeLessThanOrEqual(size.vw);
  for (const sel of ['.topbar', '.side', '.inspector', '.timeline']) {
    expect(await page.locator(sel).first().evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
  }
  expect(await page.locator('.stage').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(0, 0, 0)');
  await page.screenshot({ path: 'tests/out/editor-onescreen.png' });
  await expect(page.getByRole('button', { name: 'Export' })).toBeInViewport({ ratio: 1 });
  for (const sel of ['.inspector', '.timeline', '.track.audio']) {
    const b = (await page.locator(sel).first().boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(1280);
    expect(b.y + b.height).toBeLessThanOrEqual(700);
  }
});

test('AI eyes: save a Gemini key, Autocut watches the clips, each shot says why it was picked', async ({ page }) => {
  await newProject(page, 'AI ดูคลิป');
  await importFootage(page, 5);
  await page.getByRole('button', { name: /^สคริปต์/ }).click();
  await page.getByPlaceholder(/วางสคริปต์/).fill(SCRIPT);
  await page.getByRole('button', { name: 'ใช้สคริปต์นี้' }).click();
  await expect(page.getByTestId('script-caption')).toBeVisible();

  await page.getByRole('button', { name: 'ตั้งค่า' }).click();
  await page.getByTestId('gemini-key').fill('good-key');
  await page.getByTestId('ai-settings').getByRole('button', { name: 'บันทึก' }).click();
  await expect(page.getByTestId('ai-settings')).toContainText('ใส่ key แล้ว (…-key)');
  await expect(page.getByTestId('gemini-key')).toHaveValue('');
  await page.getByRole('button', { name: 'ตั้งค่า' }).click();

  await page.getByRole('button', { name: '✨ Autocut' }).click();
  await expect(page.getByText(/AI กำลัง/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('block').first()).toBeVisible({ timeout: 120_000 });
  await page.getByTestId('block').first().click();
  await expect(page.getByTestId('ai-note')).toContainText('ทำไมเลือกช็อตนี้: ตรงกับสคริปต์ท่อน hook');
  await expect(page.getByTestId('ai-note')).toContainText('AI เห็น: ฟีมเดินเข้ากล้อง');
  await page.screenshot({ path: 'tests/out/editor-ai.png' });

  // leave no key behind for the other tests
  await page.getByRole('button', { name: 'ตั้งค่า' }).click();
  await page.getByTestId('ai-settings').getByRole('button', { name: 'ลบ key' }).click();
  await expect(page.getByTestId('ai-settings')).toContainText('ยังไม่ได้ใส่ key');
});

test('pro tools: split, freeze, speed, filter, free text in my own font, shortcuts, undo', async ({ page }) => {
  await newProject(page, 'เครื่องมือ');
  await importFootage(page, 5);
  await page.getByRole('button', { name: '✨ Autocut' }).click();
  await expect(page.getByTestId('block').first()).toBeVisible({ timeout: 60_000 });
  const blocks = page.getByTestId('block');
  const n0 = await blocks.count();

  // split the first shot in the middle (click the block, move the playhead into it, ⌘B)
  const b0 = (await blocks.first().boundingBox())!;
  await blocks.first().click({ position: { x: b0.width / 2, y: 10 } });
  await page.locator('.ruler').click({ position: { x: b0.x - (await page.locator('.ruler').boundingBox())!.x + b0.width / 2, y: 5 } });
  await page.keyboard.press('ControlOrMeta+b');
  await expect(blocks).toHaveCount(n0 + 1);

  // step the playhead 10 frames into the second half (→), then freeze: shot + still + rest
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await page.getByTestId('tool-freeze').click();
  await expect(blocks).toHaveCount(n0 + 3);

  // speed 2× on the selected shot
  await blocks.nth(0).click();
  await page.getByTestId('tool-speed').click();
  await page.getByTestId('speed-2').click();
  await expect(page.getByTestId('speed-2')).toHaveClass(/on/);

  // a colour filter, then the same colour on every shot
  await page.getByTestId('tab-picture').click();
  await page.getByTestId('filter-ละมุน').click();
  await page.getByTestId('look-all').click();

  // free text with a font added from the Mac
  await page.keyboard.press('Escape');
  await page.locator('.stage').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('t');
  await expect(page.getByTestId('inspector-free-text')).toBeVisible();
  await page.getByTestId('free-text-input').fill('ลด 50%');
  await page.getByTestId('font-file').setInputFiles(join(import.meta.dirname, '..', '..', 'assets', 'fonts', 'mali-thai-600-normal.woff2'));
  await expect(page.getByTestId('font-select')).toHaveValue(/^Mali/);
  await expect(page.getByTestId('free-bar')).toContainText('ลด 50%');
  await expect(page.getByTestId('preview').getByText('ลด 50%')).toBeVisible();
  await page.screenshot({ path: 'tests/out/editor-tools.png' });

  // Delete removes the text; ⌘Z brings it back
  await page.getByTestId('free-text-delete').click();
  await expect(page.getByTestId('free-bar')).toHaveCount(0);
  await page.locator('.stage').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByTestId('free-bar')).toHaveCount(1);
});

test('home: rename, duplicate and delete old work', async ({ page }) => {
  await newProject(page, 'งานเก่า ก');
  await page.goto('/');
  const row = (name: string) => page.getByTestId('project-row').filter({ hasText: name });
  await expect(row('งานเก่า ก')).toBeVisible();

  await row('งานเก่า ก').getByTestId('rename').click();
  await page.getByTestId('rename-input').fill('งานเก่า ข');
  await page.getByTestId('rename-input').press('Enter');
  await expect(row('งานเก่า ข')).toBeVisible();

  await row('งานเก่า ข').getByTestId('duplicate').click();
  await expect(row('งานเก่า ข (สำเนา)')).toBeVisible();

  page.once('dialog', d => d.accept());
  await row('งานเก่า ข (สำเนา)').getByTestId('delete').click();
  await expect(row('งานเก่า ข (สำเนา)')).toHaveCount(0);
  await expect(row('งานเก่า ข')).toHaveCount(1);
  await page.screenshot({ path: 'tests/out/home.png' });
});
