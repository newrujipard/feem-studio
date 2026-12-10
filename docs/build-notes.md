# Feem Studio — บันทึกการสร้าง (การตัดสินใจ + ข้อเล็กที่เลื่อนไว้)

สร้างเมื่อ 10 ธ.ค. 2026 · branch feem-studio · ทุกบรรทัด Ruling คือสิ่งที่ Claude ตัดสินใจแทนในระหว่างสร้าง พร้อมต้นทุนถ้าตัดสินใจผิด

- Setup: branch feem-studio (fresh repo, no main to protect; worktree not needed). Spec: docs/superpowers/specs/2026-12-06-feem-studio-design.md
- Pre-flight:
- - T1→T3: createProject consumes templateFor (T3) — plan stubs [] in T1, wired in T3. OK.
- - T3 Timeline → T5 FeemReel props {timeline}. Overlay lacks style; T7 says presets read project.style via props. Ruling: add `style: Project['style']` to Timeline (T3) — presets need font/accent at render time — cost if wrong: one extra field.
- - T4 PRESETS props → add `style` prop alongside fields/index/frame/durationInFrames (same ruling).
- - T2 Clip.normalizedPath/proxyPath are absolute file paths; T6 serves them via /media → srcFor maps to URL. OK.
- - T3 TransitionId defined in templates.ts; T5 registry keys must match. OK.
- Task 2: Ruling: files ffmpeg fails to decode are listed in 'ignored' instead of failing the import — one bad file shouldn't block a whole shoot — cost if wrong: user may miss a broken clip (it's still listed).
- Task 2: Ruling: HEIC decoded via macOS sips (ffmpeg HEIC support is unreliable); non-mac falls back to ffmpeg — cost if wrong: HEIC unsupported off-Mac.
- Task 3: Ruling: food 'dish' split into dish1..dish4 (3–4 optional) each with own name field, plus SectionDef.transitionBetween=whiteFlash between shots — one name per section can't label several dishes; spec wants a flash between dishes — cost if wrong: more sections in food UI.
- Task 3: Ruling: SectionDef gains `group` (look/dish) for 1..n numbering of enabled sections; Timeline gains `style` (pre-flight ruling) — cost: none.
- Task 3: Ruling: clinic transitions chosen: place/item slidePush, price pixelGlitch; fashion greet uses 'typewriter' preset, intro uses 'collage', outro default preset 'none' (style guide: no closing text) with closingCard available — spec lists these effects but not where — cost if wrong: re-pick defaults.
- Task 3: Ruling: stills are not capped by their nominal 1.5s; they take the section's default shot length — a photo has no real length — cost: none.
- Task 3: Ruling: required-field warnings suppressed when the section's preset is 'none' (text not shown) — cost: none.
- Task 4: Ruling: fonts taken from @fontsource npm packages (woff2, thai+latin subsets, OFL) — Google Fonts not reachable from build env; same files — cost: none.
- Task 4: Ruling: fitText takes optional opts.measure(text, px)=>width; browser default uses canvas measureText after fonts load (layout-utils measureText is DOM-only, can't run in Node tests); tests measure with fontkit on the real Mali font — cost: none.
- Task 4/5: Ruling: render tests use REMOTION_BROWSER=/usr/bin/google-chrome (Chrome for Testing in sandbox); installer runs ensureBrowser() on the Mac — cost: none.
- Task 4: Ruling: added presets 'collage' (fashion intro) and 'beforeAfter' (clinic hook) beyond the plan's file list, plus PresetPreview composition + src/server/bundle.ts (getBundle) now rather than T5 — templates reference them and stills test needs an entry — cost: none.
- Task 5: Ruling: transitions are TransitionDef {layer(p) style on the whole picture layer, backdrop, Decor} applied over the 15-frame window, rather than wrapping outgoing/incoming shots separately — simpler, single layer; slidePush is a blurred push (no simultaneous two-shot view) and pixelGlitch is RGB-split+slice jitter (CSS can't pixelate video) — cost if wrong: these two look less literal than named.
- Task 6: Ruling: render gets media from a private loopback server (mediaServer.ts) instead of the app's own /media route — the renderer must not depend on the UI server's port (and tests run the app without listening) — cost: one extra local port.
- Task 6: Ruling: GET /api/render/:jobId answers JSON when the client prefers application/json, SSE otherwise — tests and simple polling need a plain read — cost: none.
- Task 6: Ruling: export name keeps Unicode marks (\p{M}) besides letters/digits — Thai vowels are combining marks and would be stripped otherwise — cost: none.
- Task 6: Ruling: PUT also rejects id/reviewType changes and shots < 0.3s (Review Focus #4 server side) — cost: none.
- Task 7: Ruling: reorder within a section uses ‹ › buttons instead of drag-sort (dnd-kit sortable) — fewer moving parts, works on trackpad; drag from bin to section is real dnd-kit — cost if wrong: add @dnd-kit/sortable later.
- Task 7: Ruling: preview timeline built client-side with the shared buildTimeline (instant, no round-trip) instead of GET /timeline; added "▶ section" seek buttons and click-to-select + "ใส่ช็อตที่เลือก" as a non-drag path; audio keep/volume in the style popover — cost: none.
- Task 7: Ruling: e2e runs via `npx playwright test` (separate from vitest), using REMOTION_BROWSER as Chrome — cost: none.
- Task 8: Ruling: importer detects zscale and falls back to a matrix-only bt2020→bt709 conversion when ffmpeg lacks zimg (Homebrew build not verifiable from here) — tested via FEEM_NO_ZSCALE — cost if wrong: HDR clips slightly flatter on such builds.
- Task 8: Ruling: app installs to ~/Applications/Feem Studio/app (rsync), web UI pre-built into the zip, `npm ci --omit=dev` with tsx moved to dependencies; launcher runs local tsx — cost: none.
- Task 8: Ruling: shellcheck from PyPI (shellcheck-py) in this env; npm shellcheck binary download is blocked — cost: none.
- Task 8: Ruling: install.sh refuses non-mac unless --dry-run; FEEM_FORCE_PLATFORM only for tests — cost: none.
- Task 9: Ruling: import uses h264_videotoolbox on Macs that have it (libx264 fallback) — real House of Aren import (23 min of footage) is CPU-bound and slow; hardware encoder is several times faster on Apple Silicon — cost if wrong: slightly larger files (bitrate-based).
- Task 9: acceptance — House of Aren rebuilt from Feem's real footage (16 iPhone clips, 23 min). Import 28.5 min on the 2-core sandbox with libx264 (Mac will use VideoToolbox); render 5.7 min for 47.3 s. Export 1080×1920 30fps h264 bt709. Checklist: 47.3 s ✓, hook within 2 s (collage 1.5 s then hook) ✓, Look 1 Fig & Tonka / Look 2 Tartan / Look 3 OLV ✓, small top text ✓, 5 social transitions ✓, pop-up "ถึงวันที่ 28 ตุลาคม 2026" ✓, selfie outro needed ↔ mirror (used) ✓. ≤15-min hands-on not measurable here (needs Feem).
- Final review: fresh reviewer (Fable) — verdict "with fixes": 1 Critical, 5 Important, many Minor.
- Final: fixed C1 Homebrew ffmpeg lacks zscale → install ffmpeg-full, launcher sets FFMPEG_PATH/FFPROBE_PATH, install fails without zscale, HDR fallback clips carry a ⚠ warning — tests installer dry-run/launcher + importer warning RED→GREEN.
- Final: Ruling: C1 saturation-comparison test not added — a faithful HLG fixture can't be synthesized reliably with testsrc; guarded instead by the install-time zscale check + visible per-clip warning — cost if wrong: a regression in the tone-map chain itself would go unnoticed by tests.
- Final: fixed I1 float trim rejection (0.7−0.4) → frame-based compare; render blocked with message when the last save failed; render/SSE errors surface — test 'accepts a shot trimmed to exactly the 0.3s minimum' RED→GREEN.
- Final: fixed I2 export untagged bt601 → RENDER_OPTS colorSpace bt709 shared by service and test — render test colour-tag assertion RED→GREEN.
- Final: fixed I3 import as job with progress (x/y), one per project (second request joins), clips appended as they finish, reload resumes, PUT keeps server clips — 3 api tests RED→GREEN.
- Final: fixed I4 every typed field through Fit (typewriter via reveal) — 'long text stays inside the frame' still test RED→GREEN (10 presets overflowed before).
- Final: fixed I5 quarantine xattr removal, web-build presence check, osascript `activate` for folder dialog, README macOS 15 Gatekeeper path — installer tests RED→GREEN (osascript focus untestable here: Ruling — verify on the Mac; cost: dialog may still open behind browser).
- Final: Ruling: e2e failed once (brand field empty) when run immediately after the full suite under heavy CPU; 6/6 passes on rerun, root cause not reproduced, no speculative fix — cost if wrong: a rare lost keystroke race in the editor.
- Final: minor (deferred): render button stuck states beyond those fixed; Player premountFor at short cuts; OffthreadVideo copies masters per render; mediaServer malformed URL/range robustness + no Host check; pick-folder Origin check; thin PUT validation / last-write-wins; failed clips mixed into 'ignored'; HDR filter before scale; no media cleanup/delete project; launcher pid file unused & old server survives reinstall; package.sh GNU cp --parents; test-results committed; unused @remotion/fonts & layout-utils; same-minute export overwrite; no beforeunload flush / Home error handling; on/off switch only on optional sections; style guide not copied into repo; fitText can exceed maxLines at minPx.

## รอบ 2 (10 ธ.ค. 2026): เพิ่มประเภท "สินค้าแบรนด์ออนไลน์" และ "ไลฟ์สไตล์ / Vlog"
- Ruling: เพิ่ม 2 ประเภทตามที่คุณนิวให้เลือกเอง — product (จากคลิปเสื้อ CuteVery × TOOGTONS) และ lifestyle (Reels ส่วนตัว 10–16 วิ ในสไตล์ไกด์หัวข้อ 8) — cost if wrong: ประเภทที่ไม่ได้ใช้แค่ซ่อนได้
- Ruling: ความยาวเป้าหมายแยกตามประเภท (fashion 40–60, clinic/food 35–60, product 25–40, lifestyle 10–20) — คลิปเสื้อยาว 31 วิ จะโดนเตือนผิด ๆ ถ้าใช้ 40–60
- Ruling: ช่วง "พูดหน้ากล้อง" ใช้ความยาวคลิปจริง (สูงสุด 20 วิ) และเสียงเต็ม 100% แทนค่าเสียงของโปรเจกต์ — เพราะเป็นช่วงที่ฟีมพูดจริง
- Ruling: ลุคของ product ช็อตละ 1 วิ (ฟีมสับเร็วในคลิปเสื้อ), ป้ายลุคแบบ "LOOK N + With …" เป็นค่าเริ่มต้น แต่เปลี่ยนเป็นป้าย Look แบบเดิมได้
- Preset ใหม่: productTitle, caption, lookWith, neonFrame, buyChannels · ทรานซิชันใหม่: heartWipe, pipCursor
- ยังไม่ได้ทดสอบกับฟุตเทจดิบของคลิปเสื้อ (ยังไม่มีไฟล์ดิบ)
- Ruling (รอบ 3): e2e 'makes a fashion reel' ล้มอีก 1 ครั้งตอนรันทั้งชุด (ช่องแบรนด์ว่าง) แต่รันซ้ำผ่าน 4/4 — ยังหาสาเหตุไม่เจอ

## รอบ 4 (10 ธ.ค. 2026): Autocut แบบ A + หน้าจอแบบ CapCut
- Autocut วัดทุกช่วง 3 วิของฟุตเทจ (สีกลางภาพแบบ median, "ผืนสีเดียว" dom, ความคม, ความสั่น, ความดัง) → ลุค/Hook เลือกจากช็อตที่สีชุดเป็นผืน, พาชมร้าน/ข้อดีจากช็อตสีหลากหลาย, ช็อตเบลอถูกตัด, ช่วงพูดเลือกช็อตเสียงดัง
- Ruling: Hook ใช้ช็อตซ้ำกับลุคได้ (ฟีมทำแบบนี้ใน House of Aren) — ฟุตเทจน้อยจะได้ไม่แย่งช็อตจากลุค
- ผลกับฟุตเทจจริง House of Aren: วิเคราะห์ 23 นาทีใน 52 วิ (เครื่องทดสอบ 2 คอร์); ราวเสื้อผ้าไปลงพาชมร้าน/ข้อดีถูก, ชุดชมพูเข้าลุค 1 ได้ แต่ลุค 2/3 ยังปนช็อตไม่ใช่ชุด → ต้องแบบ B (AI ดูภาพ) ถึงจะเลือกลุคได้ดีจริง
- หน้าจอใหม่: พื้นมืด พรีวิวกลาง ไทม์ไลน์ 3 แทร็ก (วิดีโอ/ตัวหนังสือ/เสียง) ลากขอบตัด ลากย้าย แตะแล้วเปลี่ยนช็อต (แนะนำช็อตสีใกล้กันก่อน) สลับลุคทั้งชุด ย้อนกลับ/ทำซ้ำ, ปุ่มส่วนต่าง ๆ ใต้เวลา (ลากช็อตจากฟุตเทจมาวางได้)
- เทสต์: vitest 96/96, e2e 3/3

## รอบ 5 (10 ธ.ค. 2026): สคริปต์คุมโครงคลิป + หน้าจอขาวชมพูหน้าเดียว
- สคริปต์ = โครงคลิป: ทุก 🎬 ฉาก และ LOOK กลายเป็นท่อนบนไทม์ไลน์ตามลำดับในสคริปต์ ฉากแรก = Hook, ฉากสุดท้าย = ปิดท้าย, ฉากกลางจับคู่จากคำในโน้ตภาพ (ร้าน → พาชมร้าน, พูดหน้ากล้อง → ช็อตเสียงดัง …) ไม่เข้าอะไรเลย = "ฉาก n" ใหม่; ลุคเกิน 3 ก็สร้างเพิ่มได้; ท่อนที่สคริปต์ไม่มีจะถูกปิด (เปิดเองได้ทุกท่อน)
- Ruling: Autocut แบบ "ตัดใหม่ทั้งหมด" จัดโครงตามสคริปต์ใหม่ทุกครั้ง (ท่อนที่เปิดเองจะถูกปิด) — ยึดสคริปต์เป็นหลักตามที่คุณนิวสั่ง — cost if wrong: ต้องเปิดท่อนพิเศษใหม่หลังตัดใหม่
- Ruling: สคริปต์ที่ขึ้นต้นด้วย LOOK เลย (ไม่มีฉากเปิด) จะไม่มี Hook — ทำตามสคริปต์ตรง ๆ — cost if wrong: ต้องเปิด Hook เอง
- Ruling: ฉาก "พูดหน้ากล้อง" ใช้ช็อตเสียงดังและยาวตามบทพากย์ (ไม่ตัดที่ 3 วิ); ฉาก "รวมช็อตโพส" ใช้ช็อตชุดสวยสุดและซ้ำกับลุคได้
- หน้าจอ: แผงขาว/ชมพู, พื้นที่พรีวิวดำ, พอดีหน้าเดียว (ทดสอบที่ 1280×700) — แต่ละแผงเลื่อนในตัวเอง
- เทสต์: vitest 101/101, e2e 4/4

## รอบ 6 (10 ธ.ค. 2026): แบบ B — ให้ Gemini "ดู" คลิปก่อนเลือกช็อต
- ฟีดแบ็กจากฟีม: Autocut แบบ A "ไม่มีตา" เลือกมั่ว → ใช้ Gemini Flash (แบบฟรีตามที่คุณนิวเลือก; ฟุตเทจรีวิวเป็นของสาธารณะอยู่แล้ว)
- ขั้น 1 ดู: อัปโหลด proxy ของแต่ละคลิปขึ้น Gemini Files API → ได้รายการช็อต (ช่วงเวลา, เห็นอะไร, ชุด, ชนิดภาพ, ท่าทาง, ฟีมอยู่ในภาพไหม, สวย 1–5, คำพูด) → จำไว้ในคลิป (ดูครั้งเดียว) แล้วลบไฟล์ออกจาก Google
- ขั้น 2 เลือก: ส่งโครงสคริปต์ (ภาพ/ช็อตที่ต้องมี/บทพากย์/ความยาว) + รายการช็อตทั้งหมดเป็นข้อความ → โมเดลเลือกช็อตและช่วงที่สวยที่สุดให้แต่ละท่อน พร้อมเหตุผล → ตรวจ id/ช่วงเวลา แล้ววางลงไทม์ไลน์; ท่อนที่ว่างเติมด้วยแบบ A
- Ruling: key เก็บใน ~/Feem Studio/settings.json สิทธิ์อ่านเฉพาะเจ้าของเครื่อง หน้าจอเห็นแค่ 4 ตัวท้าย — cost if wrong: ไม่มี
- Ruling: key ผิด/โควตาหมด → ตัดแบบ A ให้ก่อนและบอกเหตุผล (ไม่ค้าง) — cost if wrong: ได้ร่างแบบเดิมพร้อมข้อความเตือน
- Ruling: โมเดลเริ่มต้น gemini-3.8-flash (มีแบบฟรีตามหน้า pricing ณ 1 พ.ย. 2026) เปลี่ยนเป็น 3.6-flash / 3.5-flash-lite ได้ในหน้าตั้งค่า
- ยังไม่ได้ทดสอบกับ Gemini จริง (เครื่องทดสอบต่อ Google ไม่ได้และไม่ควรถือ key) — ทดสอบกับ Gemini จำลองครบทุกขั้น; ต้องลองบน Mac ของคุณนิว
- เทสต์: vitest 114/114, e2e 5/5

## รอบ 7 (10 ธ.ค. 2026): ติดตั้งจาก GitHub + อัปเดตอัตโนมัติ
- ติดตั้งครั้งเดียว: `curl -fsSL https://raw.githubusercontent.com/newrujipard/feem-studio/main/install/bootstrap.sh | bash` → โหลดโค้ดจาก GitHub (repo public) ไป ~/Applications/Feem Studio/app แล้ว build ในเครื่อง
- ทุกครั้งที่ดับเบิลคลิกไอคอน: เช็ก GitHub → มีใหม่ก็ปิดเซิร์ฟเวอร์เก่า ดึงโค้ด ติดตั้งแพ็กเกจเฉพาะตอน package-lock เปลี่ยน build หน้าเว็บ อัปเดตไอคอนบนเดสก์ท็อปเอง; build พัง → ย้อนกลับเวอร์ชันเดิม; ไม่มีเน็ต → เปิดเวอร์ชันเดิม
- Ruling: แอปเก่าที่ติดตั้งจาก zip ถูกย้ายไป app-old-<วันที่> ไม่ลบ — cost if wrong: เปลืองพื้นที่เล็กน้อย
- Ruling: ปล่อยอัปเดตโดย push เข้า main ตรง ๆ (ไม่มี release แยก) — ทุกเครื่องได้ทันทีที่เปิดครั้งถัดไป — cost if wrong: ถ้าผม push ของพัง เครื่องจะย้อนกลับเองเฉพาะกรณี build ไม่ผ่าน (บั๊กตอนใช้งานจะไปถึงทุกเครื่อง) จึงต้องรันเทสต์ครบก่อน push ทุกครั้ง
- เทสต์: vitest 122/122, e2e 5/5

## รอบ 8 (11 ธ.ค. 2026): เครื่องมือตัดต่อแบบโปร + ฟอนต์ของฉัน + จัดการงานเก่า
- เครื่องมือ (อิง CapCut desktop): แยก, ลบซ้าย/ขวา, ลบ, ทำซ้ำ, ค้างภาพ, กลับภาพ, ซูม/เลื่อน, ฟิลเตอร์ 8 แบบ + ปรับสี + ใช้กับทุกช็อต, ความเร็ว 0.25–4×, เสียงต่อช็อต, ทรานซิชันต่อรอยต่อ, ข้อความอิสระ (ฟอนต์/สี/ขนาด/แบบ/ตำแหน่ง/เวลา, ลากย้ายบนไทม์ไลน์), คีย์ลัดแบบ CapCut
- Ruling: ฟอนต์ที่คุณนิวให้มา (flower and love — รุ่น commercial) ไม่ใส่ในโค้ด เพราะ repo เป็น public จะเท่ากับแจกฟอนต์ที่มีลิขสิทธิ์ → ทำปุ่ม "เพิ่มฟอนต์จากเครื่อง" เก็บใน ~/Feem Studio/Media/_fonts เฉพาะเครื่อง — cost if wrong: ต้องเพิ่มฟอนต์เองทุกเครื่อง
- Ruling: ยังไม่ทำ keyframe, เพลงประกอบ, เล่นย้อนกลับ (reverse) — งานรีวิวของฟีมพากย์/ใส่เพลงต่อใน CapCut อยู่แล้ว; reverse ต้องแปลงไฟล์ใหม่ — cost if wrong: ทำเพิ่มรอบหน้า
- Ruling: ลบงาน = ลบไฟล์โปรเจกต์ + ฟุตเทจที่แปลงไว้ (กู้ไม่ได้, มีหน้าต่างยืนยัน); ไฟล์ต้นฉบับและไฟล์ Export ไม่แตะ; ทำสำเนาใช้ hard link ไม่กินพื้นที่เพิ่ม
- แก้ระหว่างทาง: ฟอนต์ของผู้ใช้โหลดไม่ได้ตอน Export (เซิร์ฟเวอร์ส่งไฟล์ภายในไม่มี CORS) — เทสต์ RED→GREEN
- เทสต์: vitest 143/143, e2e 7/7

## รอบ 9 (11 ธ.ค. 2026): แก้ "ต่อ Gemini ไม่ได้ (fetch failed)" บน Mac
- อาการ: Autocut ขึ้นว่า "ต่อ Gemini ไม่ได้ (fetch failed)" แล้วถอยไปตัดแบบดูสี — เครื่องทดสอบต่อ Google ไม่ได้ จึงจำลองไม่ได้ตรง ๆ
- แก้: อัปโหลดคลิปทีละชิ้น 8 MB (เดิมส่งทั้งไฟล์ในครั้งเดียว อาจเกินเวลาที่ Node รอ) ชิ้นไหนหลุดจะถาม Gemini ว่ารับไปถึงไหนแล้วส่งต่อจากตรงนั้น; ข้อความ error บอกสาเหตุจริง (เช่น ECONNREFUSED, ETIMEDOUT); เพิ่มปุ่ม "ทดสอบการเชื่อมต่อ" ในตั้งค่า; ถ้าต่อไม่ได้ 2 คลิปติดกันจะหยุดทันทีแทนการลองทุกคลิป; บันทึกรายละเอียดลง ~/Feem Studio/server.log
- เทสต์: vitest 147/147, e2e 7/7
