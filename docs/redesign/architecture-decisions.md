# Architecture Decision Records

> ADR-01..14 เขียนใน Step 05 (2026-10-14) · อัปเดตสถานะตามของจริงใน Step 12 (2026-10-20, `v2.1.0`) · ADR-15..20 บันทึกการตัดสินใจระหว่าง Step 07–11
> รูปแบบ: Context → Decision → Consequences → **ผลจริง** · สถานะ: **Implemented** (ทำตามนั้น) · **Partial** (ทำบางส่วน/ต่างจากแผน) · **Superseded**

| ADR | หัวข้อ | สถานะ |
|---|---|---|
| ADR-01 | คง stack: Next.js App Router + Supabase + Vercel | Implemented |
| ADR-02 | DB เป็นเส้นแบ่งความปลอดภัย ไม่มี BFF สำหรับข้อมูลธุรกิจ | Implemented (มีข้อยกเว้น 1 จุด) |
| ADR-03 | ไม่เพิ่ม data-fetching library | Implemented |
| ADR-04 | Allowlist สมาชิก `app_members` + RLS | Implemented |
| ADR-05 | ยอดรวมด้วย RPC + pagination helper | Partial |
| ADR-06 | Asia/Bangkok ทั้ง client และ DB | Implemented |
| ADR-07 | `client_request_id` + optimistic concurrency ด้วย `updated_at` | Implemented |
| ADR-08 | Supabase CLI migrations ใน repo | Partial |
| ADR-09 | คง `services[]` แล้วย้ายเป็น column ภายหลัง | Implemented (ส่วนย้ายยังไม่ทำ) |
| ADR-10 | เลิก sanitize ตอนบันทึก | Implemented |
| ADR-11 | Observability แบบไม่เพิ่ม dependency | Implemented |
| ADR-12 | Environment guard กัน Preview ชี้ production | Implemented |
| ADR-13 | Route groups `(app)`/`(auth)` + server guard ชั้นที่ 2 | Implemented |
| ADR-14 | Dependency policy | Implemented (เพิ่ม dev tools ใน Step 08) |
| ADR-15 | `develop` เป็นที่รวมงาน · `main` รับเฉพาะ release/hotfix | Implemented (2026-10-19) |
| ADR-16 | ออกจากระบบเฉพาะเครื่องที่กด | Implemented (D-03) |
| ADR-17 | ฟอร์มที่ server render ต้องปลอดภัยก่อนหน้าพร้อม | Implemented (D-07 production · D-08 ใน `develop` #51) |
| ADR-18 | ไลบรารีหนักโหลดเมื่อใช้ และล้มได้โดยหน้าไม่พัง | Implemented (O-07, D-11) |
| ADR-19 | Test อัตโนมัติไม่แตะ production | Implemented |
| ADR-20 | CSP production ไม่มี `unsafe-eval` | Implemented (D-05) |
| ADR-28 | หน้าตาแบบกระจก (Glass) + ฟอนต์ Noto Sans Thai (ADR-21..27 อยู่ใน `docs/features/customer-directory.md`) | Accepted 2026-11-14 · PR 1/8 tokens |
| ADR-29 | ชั้นข้อมูลกลางในหน่วยความจำของแท็บ (`lib/data-store.ts`) + โหลดข้อมูลหน้าถัดไปล่วงหน้า | Implemented 2026-11-15 (v2.4.0, 3b · 3c) · 3c ปรับใหม่ 2026-12-30: โหลดทั้งหน้าของเมนูล่วงหน้า |
| ADR-30 | บันทึก/แก้/ลบ/เคลียร์ยอดขึ้นทันที (optimistic) + ป้าย "กำลังส่ง / ยังไม่ส่ง" | Implemented 2026-11-15 (v2.4.0, 3d) |
| ADR-31 | หน้าแรก ค้างชำระ ประวัติ (เดือนที่เปิด) ลูกค้า ดึงข้อมูลบน server มากับหน้า | Implemented 2026-11-16 (v2.4.0, 3e) · 2026-12-30: แสดงข้อมูลทันทีที่มาถึง |

---

## ADR-01 — คง stack เดิม
**Context:** ระบบใช้ Next.js 16 App Router, React 19, Supabase และ Vercel อยู่แล้ว และมีผู้ใช้จริง
**Decision:** ไม่เปลี่ยน framework, hosting หรือ DB · อัปเกรดเวอร์ชันเพื่อแก้ช่องโหว่
**ผลจริง:** `next 16.3.8`, `react 19.2.4`, `@supabase/ssr 0.10` · อัปเกรด dependency ที่มีช่องโหว่ใน D-04 (เลือกเวอร์ชันที่ออกมาแล้ว ≥ 2 สัปดาห์) · production audit High/Critical = 0 [V]

## ADR-02 — DB เป็นเส้นแบ่งความปลอดภัย
**Context:** anon key อยู่ใน bundle และ PostgREST เรียกตรงได้ · การ validate ใน Server Actions ถูกข้ามได้ถ้าตารางยังเขียนตรงได้
**Decision:** กฎทั้งหมด (สิทธิ์, validation, audit, seq, การแก้หลายแถว) อยู่ใน Postgres · client เรียก Supabase ตรง ไม่ใช้ Server Actions/Route Handlers เป็นทางผ่านข้อมูลธุรกิจ
**Consequences:** client เก่าและใหม่อยู่ร่วมกันได้ระหว่าง rollout · กฎธุรกิจต้องเขียน SQL พร้อม test
**ผลจริง:** ตามนั้น (M001–M009, SQL tests ใน CI) · ข้อยกเว้น: `app/(app)/layout.tsx` นับลูกค้าค้างชำระฝั่ง server สำหรับ badge (ใช้ session ของผู้ใช้ จึงยังผ่าน RLS)

## ADR-03 — ไม่เพิ่ม data-fetching library
**Decision:** hook เขียนเองบน `useState`/`useEffect` + `Result` · ไม่ใช้ React Query/SWR
**ผลจริง:** ตามนั้น · กันผลเก่าทับผลใหม่ด้วยตัวนับ request (`features/dashboard/hooks.ts`)

## ADR-04 — Allowlist สมาชิก
**Context:** ไม่รู้ว่าเปิด sign-up อยู่หรือไม่ และแอปไม่มี role · incident 2026-10-14 พบว่าตารางยังไม่จำกัดสิทธิ์
**Decision:** `app_members` + `is_app_member()` ใน RLS ทุกตาราง และปิด sign-up
**ผลจริง:** M001–M002 ขึ้น production 2026-10-15 · ทุกบัญชีจริงเป็นสมาชิก · anon ถูกปฏิเสธ · คนที่ login แต่ไม่ใช่สมาชิกเห็นผลว่าง (ทดสอบใน `e2e/security.spec.ts`) [V] · สถานะการปิด sign-up [U]

## ADR-05 — ยอดรวมด้วย RPC + pagination helper
**Context:** query ทั้งปีถูกตัดที่ max rows (ER-02) และหน้าแรกโหลดข้อมูล 1 ปีทุกครั้ง (ER-31)
**Decision:** ยอดรวมคำนวณใน DB · รายการแถวผ่าน `fetchAllPages` ที่ตรวจ count
**ผลจริง (Partial):** RPC 3 ตัวของหน้าแรก (`dashboard_today`, `daily_series`, `customer_breakdown`) + `settle_records` · `fetchAllPages` ใช้ทุกรายการ · **ไม่ได้ทำ** `debt_summary`, `period_summary`: ยอดค้างและสรุปประวัติคำนวณใน client จากรายการที่โหลดครบ · ผลข้างเคียง: หน้าประวัติโหลดทั้งปี (known-issues K-03)

## ADR-06 — Asia/Bangkok
**Decision:** `lib/time/bangkok.ts` ใช้ `Intl` (ไม่เพิ่ม library) · DB ใช้ `at time zone 'Asia/Bangkok'`
**ผลจริง:** ตามนั้น · test รันด้วย `TZ=Asia/Bangkok` และมี test เฉพาะที่ตั้งเขตอื่น [V]

## ADR-07 — Idempotency และ concurrency
**Decision:** `client_request_id` (unique, nullable) ต่อการบันทึก 1 ครั้ง · update พร้อมเงื่อนไข `updated_at` เดิม · ส่งเฉพาะ field ที่เปลี่ยน
**ผลจริง:** M004 + `features/records/api.ts` (`savedOnce`, `updateEntry`) · การบันทึกซ้ำนับเป็นสำเร็จ · การแก้ชนกันได้ `CONFLICT` [V]

## ADR-08 — Supabase CLI migrations
**Decision:** `supabase/migrations` + `rollback` + `tests` · ใช้ CLI ใน CI/เครื่อง dev · staging อัตโนมัติ · production ผ่าน workflow ที่ต้องอนุมัติ
**ผลจริง (Partial):** ไฟล์ใน repo + CI job `db` ทดสอบ migrations, SQL tests และ down scripts ทุก PR [V] · **workflow staging/production ไม่ได้สร้าง**: เจ้าของรัน SQL บน production เองก่อน merge (PR template บรรทัดแรก) · ประวัติ migration ใน CLI ของ production [U] (`database-migrations.md` §2)

## ADR-09 — คง `services[]`
**Decision:** MVP แปลงที่ขอบ data access · ย้ายเป็น `car_type`/`car_brand`/`note` หลัง v2.0.0 ด้วย expand/contract
**ผลจริง:** แปลงใน `features/records/editor.ts` · ยังไม่ย้าย (TD-06)

## ADR-10 — เลิก sanitize ตอนบันทึก
**Decision:** เก็บตามที่พิมพ์ (หลัง trim) · ป้องกันที่ output · ลบ `isomorphic-dompurify`
**ผลจริง:** ตามนั้น · ไม่มี `dangerouslySetInnerHTML` กับข้อมูลผู้ใช้ · Excel กัน formula injection (`lib/spreadsheet-text.ts`) [V]

## ADR-11 — Observability ไม่เพิ่ม dependency
**Decision:** `reportAppError` → `POST /api/client-errors` → Vercel runtime logs แบบ JSON ไม่มี PII
**ผลจริง:** ตามนั้น · ข้อจำกัด: Vercel Hobby ดู log ย้อนได้ 30 นาที ไม่มี alert (K-12) · ทบทวน Sentry หรือ plan ถ้าต้องการเฝ้าระวังจริงจัง

## ADR-12 — Environment guard
**Decision:** `NEXT_PUBLIC_APP_ENV` + `PRODUCTION_SUPABASE_PROJECT_REF` → build ล้มถ้า non-production ชี้ production · แสดงแถบ environment
**ผลจริง:** `lib/env-guard.ts` ใน `next.config.ts` + `StatusBar` · Preview ใช้ staging ตรวจแล้วใน Step 10 [V]

## ADR-13 — Route groups + server guard
**Decision:** `app/(app)/layout.tsx` (server) เรียก `getUser()` แล้ว redirect · `page.tsx` เป็น server shell ที่มี `metadata` · proxy refresh session + redirect
**ผลจริง:** ตามนั้น · `getSessionUser` ใช้ `cache()` ให้ layout และ page เรียก Auth ครั้งเดียวต่อ request · v2.4.0: proxy ใช้ `getClaims()` แทน `getUser()` (ตรวจลายเซ็นด้วย JWKS ที่ cache 10 นาที ยัง refresh session เหมือนเดิม) · session ที่ถูกเพิกถอนผ่าน proxy ได้จนกว่า token หมดอายุ แต่ layout ยังเรียก `getUser()` จึงถูก redirect ตามเดิม · RLS ไม่เปลี่ยน

## ADR-14 — Dependency policy
**Decision:** runtime ไม่เพิ่ม · ลบ `isomorphic-dompurify`
**ผลจริง:** runtime deps 7 ตัว (`architecture.md` §9) · Step 08 เพิ่ม dev tools `@playwright/test`, `@axe-core/playwright` · Supabase CLI ใช้เป็น binary ไม่อยู่ใน `package.json`

---

## ADR-15 — `develop` เป็นที่รวมงาน (2026-10-19, เจ้าของตัดสิน)
**Context:** `main` deploy production อัตโนมัติ · หลัง v2.0.0 PR #41–#46 ตั้ง base เป็น `main` จึงขึ้น production โดยไม่ผ่าน RC และทำให้ D-07 (High) ขึ้น production (S10-01)
**Decision:** งานปกติเข้า `develop` · `main` รับเฉพาะ `release/*` (merge commit) และ hotfix ที่เจ้าของอนุมัติ · back-merge หลัง release
**Consequences:** ทุกการเปลี่ยนผ่าน RC บน Preview + staging ก่อนถึงผู้ใช้ · ต้องทำ release บ่อยพอ ไม่งั้นการแก้ค้างใน `develop` · `develop` ควรมี ruleset (K-17)

## ADR-16 — ออกจากระบบเฉพาะเครื่องที่กด (D-03)
**Context:** ร้านใช้บัญชีเดียวกันหลายเครื่อง (tablet หน้าร้าน + มือถือ) · `signOut()` เดิมออกทุกเครื่อง
**Decision:** `signOut({ scope: 'local' })` · ถ้าเน็ตหลุดลบ cookie ในเครื่องเอง (D-06)
**Consequences:** session ของเครื่องอื่นยังอยู่ · ถ้าเครื่องหายต้องเปลี่ยนรหัสผ่านเพื่อเตะทุก session

## ADR-17 — ฟอร์มที่ server render ต้องปลอดภัยก่อนหน้าพร้อม (D-07, D-08)
**Context:** O-01 (Step 09) ทำให้ฟอร์ม login มาพร้อม HTML · กดส่งก่อน JavaScript โหลด เบราว์เซอร์ส่ง GET ทำให้รหัสผ่านอยู่ใน URL (D-07 High) · ข้อความที่พิมพ์ก่อนพร้อมในฟอร์มบันทึกถูกล้าง (D-08)
**Decision:** ทุกฟอร์มที่ server render: `method="post"` · ปุ่มส่งปิดจนหน้าพร้อม (`useHydrated`) · login ใช้ช่องแบบ uncontrolled · ฟอร์ม controlled เก็บค่าที่พิมพ์ก่อนพร้อมเข้า state (`useKeepEarlyTyping`)
**Consequences:** ปุ่มเป็นสีจางช่วงสั้น ๆ ตอนโหลด (axe บน WebKit นับเป็น contrast แต่ WCAG ยกเว้นปุ่มที่ใช้ไม่ได้) · ต้องทดสอบด้วยการกัน JavaScript และบน WebKit (`testing-guide.md` §4.4)

## ADR-18 — ไลบรารีหนักโหลดเมื่อใช้ และล้มได้โดยหน้าไม่พัง (O-07, D-11)
**Decision:** `recharts` โหลดหลังข้อมูลหน้าแรกมาถึง · `exceljs`/`jspdf` โหลดตอนกด · import ที่ล้มแสดงข้อความในกล่องของมัน (`.catch(() => ({ default: Fallback }))`)
**Consequences:** หน้าแรกเร็วขึ้น · เน็ตอ่อนแล้วไฟล์กราฟโหลดไม่ได้ หน้ายังใช้ได้ (เดิมทั้งหน้าเป็น error)

## ADR-19 — Test อัตโนมัติไม่แตะ production
**Decision:** CI และ E2E ใช้ Supabase ในเครื่อง (ปฏิเสธ host ที่ไม่ใช่ localhost) · RC test ใช้ Preview + staging (ปฏิเสธโดเมน production และตรวจว่าไม่มี request ไป production) · production ตรวจแบบอ่านอย่างเดียว ส่วนที่ต้อง login ให้เจ้าของทำ
**Consequences:** ไม่มีข้อมูลทดสอบในร้าน · การตรวจหลัง deploy ที่ต้อง login พึ่งเจ้าของ

## ADR-20 — CSP production ไม่มี `unsafe-eval` (D-05)
**Decision:** ใส่ `'unsafe-eval'` เฉพาะ `next dev` · ใช้ `zod/mini` (ผ่าน `lib/zod.ts`) ซึ่งไม่ต้อง eval · test ตรวจว่าไม่มี CSP violation ในทุกหน้าและทุก dialog
**Consequences:** ลดความเสียหายถ้ามี XSS · import zod ต้องผ่าน `lib/zod.ts` เท่านั้น

## ADR-28 — หน้าตาแบบกระจก (Glass) และฟอนต์ Noto Sans Thai (2026-11-14, เจ้าของเลือก)
**Context:** v2.2.2 แก้การใช้งานแต่คงหน้าตาเดิม เจ้าของต้องการหน้าตาใหม่ที่ทันสมัยแบบ SaaS dashboard (glassmorphism) โดยไม่ช้าลงบนมือถือ Android ราคาประหยัด · เทียบ mockup แบบ A/B/C แล้วเปลี่ยนเป็นแนวกระจกตาม prompt และรูปตัวอย่างของเจ้าของ
**Decision:** ระบบดีไซน์ `docs/design-system/car-care-glass/APP.md` (override ผลดิบของสกิล `MASTER.md`) · การ์ดกระจกโปร่งไม่มี blur · `backdrop-filter: blur(12px)` เฉพาะชิ้นที่ลอยทับ (แถบบน, เมนู, แถบปุ่มบันทึก, dialog, toast) พร้อม fallback พื้นทึบ (`@supports`, `prefers-reduced-transparency`) · แสงไล่สี 2 จุดเป็นชั้นตรึงหลังหน้า (`body::before`) · ฟอนต์ Noto Sans Thai variable 56 KB แทน Sarabun 84 KB (บิล PDF คง Sarabun) · ชื่อ token เดิมคงไว้ เพิ่ม `--color-glass*`, `--color-glow-*`, `--color-gradient-*`, `--color-action-primary-edge`, `--blur-float` · ไม่เพิ่มไลบรารี (ADR-14) · ทำทีละ PR 8 ชิ้น วัดแบบจับคู่ทุก PR
**Consequences:** contrast ต้องวัดบนสีที่ตาเห็นจริง (กระจกซ้อนบนแสงไล่สีจุดเข้มสุด) จึงเพิ่ม test ใน `tokens.test.ts` · ธีมสว่างตัวเลขรายรับ/รายจ่าย/ค้างชำระ/ล้างรถเข้มขึ้นหนึ่งระดับ · blur ทำงานบน GPU ถ้าวัดแล้วช้าลงให้ลดหรือใช้เฉพาะจอคอม (ถามเจ้าของ) · `manifest.json` theme color เปลี่ยนใน PR สุดท้าย

## ADR-29 — ชั้นข้อมูลกลางในหน่วยความจำของแท็บ (2026-11-15, v2.4.0 งานความเร็ว 3b)
**Context:** v2.2.1 ให้แต่ละหน้าจำข้อมูลล่าสุดของตัวเอง (`lib/screen-memory.ts`) แต่หน้าแรกกับค้างชำระโหลดรายการค้างชุดเดียวกันแยกกัน · สองหน้าที่ถามพร้อมกันส่ง request ซ้ำ · การโหลดล่วงหน้า (3c) ไม่มีที่ส่งข้อมูลให้หน้าที่กำลังจะเปิด · ADR-03 ห้ามเพิ่ม data-fetching library
**Decision:** `lib/data-store.ts` (~80 บรรทัด ไม่มีไลบรารี): `peek` (ของที่จำไว้) · `load` (ใครถาม key เดียวกันระหว่างรออยู่ใช้ request เดียวกัน · `fresh` ส่งใหม่หลังข้อมูลเปลี่ยน · คำตอบที่ช้ากว่าและเก่ากว่าไม่ทับของใหม่) · `put` · `forget(prefix)` · key บอกที่มา `records:…` (รายรับ/รายจ่าย) และ `customers:…` · รายการค้างใช้ key เดียว (`records:unpaid`) ทั้งหน้าแรกและค้างชำระ · ประวัติจำทั้งเดือนและทั้งปี · หลังกดบันทึกเริ่มโหลดหน้าแรกระหว่างเปลี่ยนหน้า
**Consequences:** อยู่ในหน่วยความจำของแท็บเท่านั้น ปิดแท็บแล้วหาย ไม่ลง storage (ADR-26) · ออกจากระบบล้างทั้งหมด · บันทึก/แก้/ลบ/เคลียร์ยอดลืมทุก key `records:` (หน้าไม่แสดงรายการที่ยังไม่มีการเปลี่ยนนั้น) แต่ไม่ลืมสมุดลูกค้า · ทุกหน้ายังขอสำเนาใหม่ทุกครั้งที่เปิด (แสดงของเดิมก่อน) · 3d จะแก้ข้อมูลใน store ตรง ๆ แทนการลืม
**3c โหลดล่วงหน้า (2026-11-15):** ตอนนิ้วแตะ/เมาส์ชี้/โฟกัสลิงก์ (`AppLink`, จังหวะเดียวกับ prefetch หน้า) เริ่มโหลดข้อมูลแรกของหน้านั้น (`lib/prefetch-data.ts` → `features/page-data.ts` แยก chunk โหลดตอนใช้ ไม่เพิ่ม JS ส่วนกลาง) · ตอนเครื่องว่าง (2 วินาทีหลังเปิดหน้า + `requestIdleCallback`) โหลดข้อมูลแรกของแท็บอื่นเฉพาะที่ยังไม่มีในหน่วยความจำ ไม่ทำบน /add (เน็ตไว้สำหรับบันทึก วัดแล้วบันทึกรถช้าลง ~80 ms ถ้าโหลดตอนนั้น) ไม่ทำเมื่อเปิดประหยัดเน็ต (Save-Data) หรือออฟไลน์ · ข้อมูลที่หน้าเปิดแรก: หน้าแรก = ภาพรวมวันนี้ · ค้างชำระ = รายการค้าง + สมุดลูกค้า · ประวัติ = เดือนนี้ (ทั้งปีตามมาเมื่อเปิดหน้า) · ลูกค้า = สมุดลูกค้า · `load()` ที่ไม่ใช่ `fresh` ใช้คำตอบที่มาถึงไม่เกิน 3 วินาที (`RECENT_MS`) โดยไม่ถามซ้ำ หน้าที่เปิดหลังโหลดล่วงหน้าจึงไม่ส่ง request เดิมอีกรอบ · ค่าใช้จ่าย: ข้อมูลของแท็บที่ยังไม่ได้เปิดโหลดครั้งละ 1 ชุดต่อการเปิดแอป และหลังบันทึก/แก้/ลบ (ซึ่งลืม `records:`) จะโหลดใหม่ตอนเครื่องว่างอีกครั้ง
**3c ปรับใหม่ (2026-12-30, เจ้าของขอให้กดเมนูแล้วเปิดใน 0.1 วินาที):** โหลดแค่ข้อมูลล่วงหน้ายังไม่พอ เพราะกดเมนูครั้งแรกต้องรอตัวหน้าจาก server อีก 1 รอบ (0.4–0.7 วินาทีบนมือถือช้า) · `IdlePrefetch` จึงโหลด**ทั้งหน้าพร้อมข้อมูล**ของ 6 หน้าในเมนู ด้วย `router.prefetch(path, { kind: 'full' })` 1 วินาทีหลังเปิดหน้า + `requestIdleCallback` · Next.js เก็บไว้ในหน่วยความจำ 30 นาที (`staleTimes.static: 1800`) และไม่ถามซ้ำระหว่างนั้น · ข้อมูลที่มากับหน้าแล้วไม่โหลดแยกอีก (`inPage` ใน `features/page-data.ts`)
- **ไม่ซ้ำรอย v2.2.1-rc.2** (พิมพ์ค้นหา 1 ครั้งเกิด ~40 request): โหลดเฉพาะ 6 หน้านี้ ครั้งเดียว ลิงก์ในรายการยังโหลดตอนแตะเท่านั้น · ไม่โหลดขณะช่องที่มีข้อความถูกโฟกัสอยู่ หรือ URL มี `?q=` (ADR-23) · ไม่โหลดบน /add, ออฟไลน์, Save-Data หรือแอปอยู่เบื้องหลัง · มี test คุมทุกข้อ (`idle-prefetch.test.tsx`, `e2e/instant.spec.ts`)
- **ตัวเลขไม่เก่า:** store จำเวลาที่ `forget` แต่ละ key ถูกเรียก · `upToDate(key, initial)` ไม่ยอมให้หน้าที่โหลดไว้ก่อนบันทึก/แก้/ลบ/เคลียร์ยอดแสดงยอดเก่า (แสดงโครงหน้าโหลดแทนจนกว่าของใหม่มา) · หลังบันทึก (`onForget`) โหลดเฉพาะข้อมูลใหม่ ไม่โหลดหน้าใหม่ · `router.refresh()` ทิ้งหน้าที่เก็บไว้ทั้งหมด แล้วโหลดใหม่ตอนเครื่องว่าง (`onInvalidate`) · แก้จากเครื่องอื่น: เห็นของเดิมชั่วครู่แล้วเปลี่ยนเป็นของใหม่ เหมือนเดิม เพราะทุกหน้ายังขอสำเนาใหม่ทุกครั้งที่เปิด
- **ค่าใช้จ่าย:** 5 หน้า × 2 request (~45 KB) ต่อการเปิดแอป 1 ครั้ง แทนการโหลดข้อมูลแยกแบบเดิม · ระหว่างกดเมนูไม่มี request หน้าเลย
- **งานในเครื่องที่ลดลงพร้อมกัน:** `CountUp` ไม่วัดขนาดหน้า (ที่ว่างของตัวเลขมาจาก CSS `data-room`) · `useLayouts` สร้างเฉพาะแบบมือถือหรือแบบจอกว้างที่เห็นอยู่ · หน้าภาพรวมบนมือถือวาดการ์ดที่อยู่ใต้จอทีหลัง · `--size-nav-bottom` ไม่เปลี่ยนไปมาตอนเข้า /add
- **วัดแล้ว** (CPU ช้า 4 เท่า + slow 4G, ค่ากลาง, v2.4.1 → ตอนนี้) กดเมนูครั้งแรก: ภาพรวม 518 → 293 ms · บันทึก 467 → 127 · ประวัติ 719 → 240 · ค้างชำระ 548 → 209 · ลูกค้า 460 → 190

## ADR-30 — บันทึกขึ้นทันที (optimistic) และป้ายสถานะการส่ง (2026-11-15, v2.4.0 งานความเร็ว 3d, เจ้าของเลือกหน้าตาและพฤติกรรม)
**Context:** กดบันทึกแล้วต้องรอเซิร์ฟเวอร์ตอบ (~0.3–1 วินาทีบนมือถือเน็ตช้า) ก่อนเปลี่ยนหน้า · เจ้าของต้องการให้บันทึก/แก้/ลบ/เก็บเงินขึ้นทันที มีป้ายบอกสถานะการส่ง และย้อนกลับถ้าล้ม โดยใช้ `client_request_id` เดิม (ADR-07) กันแถวซ้ำ · หน้าตาป้ายเลือกจากภาพแอปจริง (https://claude.ai/artifact/AuGcMTcRLDRGQ1t8VPD1Cw)
**Decision (3d-1 บันทึกรายรับ/รายจ่ายใหม่):** `features/records/outbox.ts` เก็บแถวที่กำลังส่งในหน่วยความจำของแท็บ · กดบันทึกแล้วฟอร์มไปต่อทันที (กลับหน้าแรก หรือฟอร์มว่างสำหรับ "บันทึกแล้วทำต่อ") · ทุกรายการ (หน้าแรก: รายการวันนี้ ยอดวันนี้ กราฟวันนี้ การ์ดสัปดาห์/เดือน ยอดค้าง · ประวัติ · ค้างชำระ) แสดงแถวนั้นพร้อมป้าย `Badge` "กำลังส่ง" (`Spinner` ขนาด xs) จนฐานข้อมูลตอบ แล้วโหลดสำเนาจริงมาแทน (แถวเดียวกันเทียบด้วย `client_request_id`) · แจ้งเตือน "บันทึก … แล้ว" ขึ้นเมื่อส่งสำเร็จจริง · เน็ตหลุด (NETWORK/TIMEOUT): ป้าย "ยังไม่ส่ง" (`Badge` danger + ไอคอนเตือน) + แจ้งเตือน "ส่ง … ไม่ได้ ไม่มีสัญญาณ · ส่งอีกครั้ง" · ส่งใหม่เองเมื่อเครื่องกลับมาออนไลน์และทุก 15 วินาที · แตะแถวที่ยังไม่ส่ง = ส่งอีกครั้ง · ส่งซ้ำด้วยเลขคำขอเดิม จึงไม่เกิดแถวซ้ำ · ฐานข้อมูลปฏิเสธด้วยเหตุอื่น: แถวหายจากรายการ + แจ้งเตือน "บันทึก … ไม่สำเร็จ · กลับไปแก้" ที่เปิดฟอร์มพร้อมข้อมูลเดิม · ขณะมีแถวรอส่ง เบราว์เซอร์ถามก่อนปิดแอป (`beforeunload`) · แถวที่ยังไม่อยู่ในฐานข้อมูลแก้ไม่ได้ (แตะแล้วไม่เปิดหน้าต่างแก้) · กดซ้ำทันทีบนฟอร์มที่เพิ่งส่ง (ยังไม่ได้พิมพ์อะไร) ไม่นับ (AC-06-1) · ปุ่มบันทึกยังปิดตอนออฟไลน์เหมือนเดิม
**Decision (แก้ ลบ เคลียร์ยอด):** `sendChange()` ใน outbox เดียวกัน · กดบันทึกการแก้ไข / ยืนยันลบ / ยืนยันเคลียร์ยอด แล้วหน้าต่างปิดทันที (กล่องยืนยันลบและเคลียร์ยอดยังอยู่เหมือนเดิม) · รายการแสดงผลทันที: แถวที่แก้แสดงค่าใหม่พร้อม "กำลังส่ง" (เฉพาะเมื่อรายการยังเป็นเวอร์ชันที่แก้ เทียบ `updated_at`) · แถวที่ลบหายไป · รายการที่เคลียร์ยอดเป็น "ชำระแล้ว" การ์ดหนี้หายไป · ยอดหน้าแรกขยับตาม (คิดเป็นส่วนต่าง จึงไม่นับซ้ำหลังโหลดใหม่) · ล้ม = ย้อนกลับ ไม่ใช้ "ยังไม่ส่ง" (ส่งซ้ำแล้วบอกไม่ได้ว่าครั้งแรกถึงหรือยัง): แก้ไม่สำเร็จ "แก้ … ไม่สำเร็จ ค่ากลับเป็นเดิมแล้ว · แก้อีกครั้ง" (เปิดหน้าต่างแก้พร้อมค่าที่แก้ไว้) · มีคนแก้จากเครื่องอื่นก่อน (CONFLICT) โหลดค่าล่าสุดมาแสดง + "แก้อีกครั้ง" · ลบไม่สำเร็จ "ลบ … ไม่สำเร็จ รายการกลับมาแล้ว · ลองอีกครั้ง" · เคลียร์ยอดไม่สำเร็จ "เคลียร์ยอด … ไม่สำเร็จ ยอดค้างกลับมาแล้ว · ลองอีกครั้ง" · เคลียร์ได้บางส่วน/ไม่ได้เลย (เครื่องอื่นเคลียร์ไปก่อน) แจ้งด้วยแจ้งเตือนแทนข้อความในหน้าต่าง · รายการที่ถูกลบไปแล้ว (NOT_FOUND) แจ้ง "รายการนี้ถูกลบไปแล้ว" เหมือนเดิม
**Consequences:** อยู่ในหน่วยความจำเท่านั้น (ADR-26): ปิดแอปตอนยังไม่ส่ง แถวนั้นหาย (เบราว์เซอร์ถามก่อน) · ออกจากระบบล้างแถวที่รอส่งและฟอร์มที่รอกลับไปแก้ · ยอดในหน้าแรกนับแถวที่รอส่งจนกว่าข้อมูลที่โหลด *หลัง* ฐานข้อมูลตอบจะมาถึง (`startedAt`) จึงไม่นับซ้ำ · ปุ่มบันทึกไม่หมุน "กำลังบันทึก…" แล้ว และแบนเนอร์ "บันทึกไม่สำเร็จ ข้อมูลยังอยู่ในฟอร์ม" ถูกแทนด้วยป้ายและแจ้งเตือน (AC-35-1 ปรับตาม) · ปุ่มในหน้าต่างแก้/ลบ/เคลียร์ยอดไม่หมุนแล้ว และแบนเนอร์ข้อผิดพลาดในหน้าต่างถูกแทนด้วยแจ้งเตือน · ระหว่างการแก้/ลบ/เคลียร์ยอดกำลังส่ง เบราว์เซอร์ก็ถามก่อนปิดแอปเช่นกัน

## ADR-31 — ดึงข้อมูลแรกของหน้าบน server (2026-11-16, v2.4.0 งานความเร็ว 3e)
**Context:** หลัง 3a ฟังก์ชันอยู่ sin1 ข้าง Supabase สิงคโปร์ · หน้าเปิดใหม่ (เปิดแอป, รีเฟรช, ลิงก์) ต้องรอ HTML → JavaScript → เบราว์เซอร์ถาม Supabase ผ่านเน็ตมือถือ แล้วจึงเห็นข้อมูล · ADR-02 ให้ฐานข้อมูลเป็นเส้นแบ่งความปลอดภัย (RLS) ไม่มี BFF สำหรับข้อมูลธุรกิจ
**Decision:** หน้าแรก (`loadDashboard`), ค้างชำระ (`listUnpaid`), ประวัติเฉพาะเดือนที่เปิด (`loadPeriod`, ไม่ทำกับ "ทั้งปี" `?m=0`) และลูกค้า (`listCustomers`) โหลดใน server component ด้วย client ของ request นั้น (`lib/server-data.ts` → `createSupabaseServerClient`, cookie ของผู้ใช้ RLS เหมือนในเบราว์เซอร์ จึงไม่ใช่ BFF) แล้วส่งให้หน้าจอเป็น `initial` พร้อมเวลาที่ถาม (`takenAt`) · ฟังก์ชันโหลดเดิมรับ client เป็นพารามิเตอร์ (ค่าเริ่มต้นคือ client ในเบราว์เซอร์) จึงใช้ query ชุดเดียวกัน · หน้าจอเก็บข้อมูลจาก server ลง store (`seed`) เฉพาะในเบราว์เซอร์ (บน server store ใช้ร่วมทุก request จึงต้องว่างเสมอ) และไม่ทับของที่มีอยู่ (หน้าจาก router cache อาจเก่าหลายนาที) · ถือว่าสดพอไม่ต้องถามซ้ำเฉพาะเมื่อถามไม่เกิน 5 วินาที (นาฬิกาเครื่องกับ server อาจต่างกัน) · โหลดบน server ล้ม = ส่ง null หน้าโหลดเองในเบราว์เซอร์เหมือนเดิม
**Consequences:** หน้าเปิดใหม่มีข้อมูลมากับ HTML · server ทำงานเพิ่มต่อคำขอหน้า (TTFB เพิ่มตามเวลา query) · ข้อมูลลูกค้า (ชื่อ เบอร์ ทะเบียน) อยู่ใน HTML/RSC ของคำขอที่ล็อกอินแล้ว ซึ่ง Next.js ส่งแบบ `private, no-cache, no-store` ทั้งหน้าและ RSC (ตรวจบน Preview 2026-11-16) และอยู่ในหน่วยความจำของ router เท่านั้น ไม่ลง storage (ADR-26) · วัดบน Preview มือถือช้า เปิดหน้าใหม่ ข้อมูลขึ้นจาก 3.3–4.8 s เหลือ 1.25–1.5 s ทั้ง 4 หน้า
**แสดงทันทีที่มาถึง (2026-12-30):** React 19.2 กั้นเนื้อหาที่ส่งตามมาไว้จนครบ 300 ms หลังภาพแรก (กันหน้ากะพริบเมื่อมีหลายส่วน) · หน้าของเรามีส่วนเดียวและเป็นส่วนที่คนเปิดมาดู จึงปิดการกั้นด้วยสคริปต์ 1 บรรทัดใน `<head>` (`lib/reveal-at-once.ts`) ที่ทำให้ `window.$RT` ไม่เป็นตัวเลข · React ไม่มีตัวเลือกให้ตั้ง จึงพึ่งรายละเอียดภายในของ React: ถ้าเวอร์ชันใหม่เปลี่ยนวิธี หน้ายังทำงานปกติแค่กลับไปรอเหมือนเดิม และ `reveal-at-once.test.ts` (รันโค้ดจริงของ React ที่ติดตั้งอยู่) จะไม่ผ่านเพื่อเตือน
