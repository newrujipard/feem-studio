import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const FIXTURES = execFileSync(join(import.meta.dirname, '..', 'fixtures', 'make-fixtures.sh')).toString().trim();

async function drag(page: Page, from: Locator, to: Locator) {
  await to.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

test('makes a fashion reel end to end', async ({ page }) => {
  await page.goto(`/?folder=${encodeURIComponent(FIXTURES)}`);
  await page.getByPlaceholder('ชื่องาน').fill('ทดสอบ House of Aren');
  await page.getByRole('button', { name: /ลองชุด/ }).click();
  await page.getByRole('button', { name: 'สร้าง' }).click();

  await page.getByRole('button', { name: 'เลือกโฟลเดอร์ฟุตเทจ' }).click();
  await expect(page.getByTestId('clip')).toHaveCount(5, { timeout: 120_000 });
  await expect(page.getByText(/ข้าม 2 ไฟล์/)).toBeVisible();

  const clip = page.getByTestId('clip').filter({ hasText: 'h264-4s.mp4' });
  await drag(page, clip, page.getByTestId('drop-hook'));
  await expect(page.getByTestId('drop-hook').getByTestId('placed')).toHaveCount(1);
  await drag(page, clip, page.getByTestId('drop-look1'));
  await expect(page.getByTestId('drop-look1').getByTestId('placed')).toHaveCount(1);

  await page.getByTestId('field-look1-brand').fill('Fig & Tonka');
  await page.getByTestId('seek-look1').click();
  await expect(page.getByTestId('preview').getByText('Look 1')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('preview').getByText('Fig & Tonka')).toBeVisible();

  await page.getByRole('button', { name: 'เจนคลิป' }).click();
  await expect(page.getByText('เสร็จแล้ว')).toBeVisible({ timeout: 240_000 });
  await expect(page.getByRole('button', { name: 'เปิดโฟลเดอร์' })).toBeVisible();
  await page.screenshot({ path: 'tests/out/editor.png' });
});

test('applies a pasted script: look names, shot checklist, VO timing, caption', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('ชื่องาน').fill('ตรุษจีน');
  await page.getByRole('button', { name: /ลองชุด/ }).click();
  await page.getByRole('button', { name: 'สร้าง' }).click();
  await page.getByRole('button', { name: 'สคริปต์' }).click();
  const text = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'scripts', 'deardarling.txt'), 'utf8');
  await page.getByPlaceholder(/วางสคริปต์/).fill(text);
  await page.getByRole('button', { name: 'ใช้สคริปต์นี้' }).click();
  await expect(page.getByTestId('field-look1-brand')).toHaveValue('Shenzhen Top');
  await expect(page.getByTestId('field-look2-brand')).toHaveValue('Wuhan Pleated Maxi Skirt');
  await expect(page.getByTestId('notes-look1').getByText('ซูมดีเทลคอเสื้อและกระดุมจีน')).toBeVisible();
  await expect(page.getByTestId('notes-look1').getByText(/≈ \d+(\.5)? วิ/)).toBeVisible();
  await expect(page.getByTestId('script-caption')).toContainText('ตรุษจีน');
  await page.getByTestId('notes-look1').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/out/script.png' });
});

test('long clips split into shots; a hand-picked shot can be added on the filmstrip', async ({ page }) => {
  await page.goto(`/?folder=${encodeURIComponent(join(FIXTURES, 'multi'))}`);
  await page.getByPlaceholder('ชื่องาน').fill('แยกช็อต');
  await page.getByRole('button', { name: /ลองชุด/ }).click();
  await page.getByRole('button', { name: 'สร้าง' }).click();
  await page.getByRole('button', { name: 'เลือกโฟลเดอร์ฟุตเทจ' }).click();
  await expect(page.getByTestId('clip')).toHaveCount(1, { timeout: 60_000 });
  await page.getByRole('button', { name: /✂ 3 ช็อต/ }).click();
  await expect(page.getByTestId('segment')).toHaveCount(3);
  await drag(page, page.getByTestId('segment').nth(1), page.getByTestId('drop-look1'));
  await expect(page.getByTestId('drop-look1').getByTestId('placed')).toHaveCount(1);

  await page.getByRole('button', { name: 'ตัดช็อตเอง' }).click();
  await expect(page.getByTestId('strip-tile')).toHaveCount(8);
  await page.getByTestId('strip-tile').nth(5).click();
  await page.getByTestId('strip-tile').nth(6).click();
  await expect(page.getByText(/5\.0 – 7\.0 วิ/)).toBeVisible();
  await page.getByRole('button', { name: 'เพิ่มเป็นช็อต' }).click();
  await expect(page.getByRole('button', { name: /✂ 4 ช็อต/ })).toBeVisible();
});
