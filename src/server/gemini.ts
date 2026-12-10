import { open, stat } from 'node:fs/promises';
import { basename } from 'node:path';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const BASE = 'https://generativelanguage.googleapis.com';

export class GeminiError extends Error {}
export interface UploadedFile { name: string; uri: string; mimeType: string }
export type Part = { text: string } | { file: UploadedFile } | { inline: { mimeType: string; data: Buffer } };

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Turns Gemini's error answers into something Feem can act on, in Thai. */
function explain(status: number, body: any): GeminiError {
  const msg: string = body?.error?.message ?? '';
  const reasons = JSON.stringify(body?.error?.details ?? '');
  if (/API_KEY_INVALID|API key not valid/i.test(reasons + msg) || status === 401 || status === 403)
    return new GeminiError('Gemini API key ไม่ถูกต้อง — ตรวจในหน้าตั้งค่า (สร้างใหม่ได้ที่ aistudio.google.com)');
  if (status === 429) return new GeminiError('โควตาฟรีของ Gemini วันนี้หมดแล้ว — ลองใหม่พรุ่งนี้ หรือเปิดการเรียกเก็บเงินใน AI Studio');
  if (status === 404) return new GeminiError(`ไม่พบโมเดลนี้ใน Gemini (${msg}) — ลองเปลี่ยนรุ่นในหน้าตั้งค่า`);
  return new GeminiError(`Gemini ตอบกลับผิดพลาด (${status}): ${msg || 'ไม่ทราบสาเหตุ'}`);
}

/** How long Gemini asked us to wait, from its RetryInfo detail ("12s", "0.5s"). */
function retryDelayMs(body: any): number | null {
  const info = (body?.error?.details ?? []).find((d: any) => String(d?.['@type'] ?? '').includes('RetryInfo'));
  const m = /^([\d.]+)s$/.exec(String(info?.retryDelay ?? ''));
  return m ? Math.ceil(Number(m[1]) * 1000) : null;
}

/** Minimal Gemini API client: Files API upload, JSON generation with retries on the free tier's rate limits. */
export class Gemini {
  constructor(private key: string, readonly model: string, private base = process.env.GEMINI_BASE_URL || BASE, private pollMs = 2000,
    /** upload piece size: a multiple of 256 KB (Gemini's rule); small pieces survive slow or flaky connections */
    private chunkBytes = 8 * 1024 * 1024) {}

  private headers(extra: Record<string, string> = {}) { return { 'x-goog-api-key': this.key, ...extra }; }

  private async call(url: string, init: RequestInit, tries = 6): Promise<any> {
    for (let i = 0; ; i++) {
      let res: Response;
      try { res = await fetch(url, init); }
      catch (e: any) {
        const why = e?.cause?.code || e?.cause?.message || e?.message || String(e);
        console.error(`[gemini] ${init.method ?? 'GET'} ${url.split('?')[0]} failed:`, why, e?.cause ?? '');
        if (i + 1 >= tries) throw new GeminiError(`ต่อ Gemini ไม่ได้ (${why}) — เช็กอินเทอร์เน็ต แล้วลองกด "ทดสอบการเชื่อมต่อ" ในตั้งค่า`);
        await sleep(Math.min(30_000, this.pollMs * 2 ** i)); continue;
      }
      const body = await res.json().catch(() => ({}));
      if (res.ok) return { body, res };
      const transient = res.status === 429 || res.status >= 500;
      const daily = /PerDay|per day/i.test(JSON.stringify(body));
      if (!transient || daily || i + 1 >= tries) throw explain(res.status, body);
      await sleep(retryDelayMs(body) ?? Math.min(60_000, this.pollMs * 2 ** (i + 2)));
    }
  }

  /** Uploads a file and waits until Gemini has processed it. */
  async upload(path: string, mimeType: string): Promise<UploadedFile> {
    const size = (await stat(path)).size;
    const { res } = await this.call(`${this.base}/upload/v1beta/files`, {
      method: 'POST',
      headers: this.headers({ 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(size), 'X-Goog-Upload-Header-Content-Type': mimeType, 'Content-Type': 'application/json' }),
      body: JSON.stringify({ file: { display_name: basename(path) } }),
    });
    const session = res.headers.get('x-goog-upload-url');
    if (!session) throw new GeminiError('Gemini ไม่ให้ที่อัปโหลดไฟล์');
    const body = await this.sendPieces(session, path, size, mimeType);
    let file = body.file;
    for (let i = 0; file?.state === 'PROCESSING'; i++) {
      if (i > 300) throw new GeminiError('Gemini ประมวลผลวิดีโอนานเกินไป');
      await sleep(this.pollMs);
      file = (await this.call(`${this.base}/v1beta/${file.name}`, { headers: this.headers() })).body;
    }
    if (file?.state === 'FAILED' || !file?.uri) throw new GeminiError('Gemini อ่านวิดีโอนี้ไม่ได้');
    return { name: file.name, uri: file.uri, mimeType };
  }

  /** Sends the file piece by piece; after a failed piece, asks Gemini how much arrived and goes on from there. */
  private async sendPieces(session: string, path: string, size: number, mimeType: string): Promise<any> {
    const fh = await open(path, 'r');
    try {
      let offset = 0, failures = 0;
      for (;;) {
        const len = Math.min(this.chunkBytes, size - offset);
        const last = offset + len >= size;
        const buf = Buffer.alloc(len);
        await fh.read(buf, 0, len, offset);
        try {
          const res = await fetch(session, { method: 'POST', body: buf,
            headers: { 'Content-Type': mimeType, 'X-Goog-Upload-Offset': String(offset), 'X-Goog-Upload-Command': last ? 'upload, finalize' : 'upload' } });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) throw explain(res.status, body);
          if (last) return body;
          offset += len; failures = 0;
        } catch (e: any) {
          if (e instanceof GeminiError) throw e;
          const why = e?.cause?.code || e?.message;
          console.error(`[gemini] upload piece at ${offset} failed:`, why);
          if (++failures > 5) throw new GeminiError(`อัปโหลดคลิปไป Gemini ไม่สำเร็จ (${why}) — เน็ตอาจช้าหรือหลุด ลองใหม่อีกครั้ง`);
          await sleep(Math.min(30_000, this.pollMs * 2 ** failures));
          const q = await fetch(session, { method: 'POST', headers: { 'X-Goog-Upload-Command': 'query' } }).catch(() => null);
          const got = Number(q?.headers.get('x-goog-upload-size-received'));
          if (Number.isFinite(got) && got >= 0 && got <= size) offset = got;
        }
      }
    } finally { await fh.close(); }
  }

  /** Connection test: is Gemini reachable with this key, and does it offer the chosen model? */
  async check(): Promise<{ ok: true; modelFound: boolean }> {
    const { body } = await this.call(`${this.base}/v1beta/models?pageSize=1000`, { headers: this.headers() }, 2);
    const names: string[] = (body?.models ?? []).map((m: any) => String(m.name).replace(/^models\//, ''));
    return { ok: true, modelFound: names.includes(this.model) };
  }

  async remove(f: UploadedFile): Promise<void> {
    await fetch(`${this.base}/v1beta/${f.name}`, { method: 'DELETE', headers: this.headers() }).catch(() => {});
  }

  /** Asks the model and returns its answer parsed as JSON (shaped by the given schema). */
  async json(parts: Part[], schema: object): Promise<any> {
    const wire = parts.map(p => ('text' in p ? { text: p.text }
      : 'file' in p ? { file_data: { mime_type: p.file.mimeType, file_uri: p.file.uri } }
      : { inline_data: { mime_type: p.inline.mimeType, data: p.inline.data.toString('base64') } }));
    const { body } = await this.call(`${this.base}/v1beta/models/${this.model}:generateContent`, {
      method: 'POST', headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ contents: [{ role: 'user', parts: wire }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 } }),
    });
    const text = (body?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
    try { return JSON.parse(text); }
    catch { throw new GeminiError(`Gemini ตอบไม่เป็นรูปแบบที่อ่านได้${body?.candidates?.[0]?.finishReason ? ` (${body.candidates[0].finishReason})` : ''}`); }
  }
}
