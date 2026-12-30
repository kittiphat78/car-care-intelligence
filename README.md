# ล้างขัด (Car Care Intelligence)

ระบบบันทึกรายรับ รายจ่าย สมุดลูกค้า และยอดค้างชำระของร้านคาร์แคร์ (ล้างรถ / ขัดสี) ใช้บนมือถือ tablet และ PC โดยคนในร้าน ออกแบบให้กดน้อย ตัวอักษรใหญ่ และอ่านง่ายสำหรับผู้ใช้ทุกวัย

**เวอร์ชันปัจจุบัน:** `v2.4.0` · ขึ้น production `2026-11-16` · ประวัติ release ล่าสุดดู [`release-2.4.0.md`](docs/redesign/release-2.4.0.md) (รวมถึง [`v2.3.0`](docs/redesign/release-2.3.0.md), [`v2.2.0`](docs/redesign/release-2.2.0.md), [`v2.1.0`](docs/redesign/release-record.md) และ [`git-workflow.md`](docs/redesign/git-workflow.md))

## หน้าจอและฟีเจอร์

| หน้า | ทำอะไรได้ |
|---|---|
| **ภาพรวม** `/` | เงินสดสุทธิวันนี้ · รถของวันนี้จอดอยู่ในลานหน้าร้าน (สีส้มคือค้างชำระ) · ยอดค้างชำระ · รายการวันนี้ กดเพื่อแก้ไข · รายรับวันนี้ / สัปดาห์นี้ / เดือนนี้ และเทียบเมื่อวาน · กราฟ 7/30 วันพร้อมตาราง · รายรับตามลูกค้า · สภาพอากาศและคุณภาพอากาศ |
| **บันทึก** `/add` | รายรับ (ล้างรถ/ขัดสี, ทะเบียน, ประเภทรถ, ราคา, ชำระแล้ว/ค้างชำระ, ลูกค้า, ยี่ห้อ, หมายเหตุ) และรายจ่าย (ปุ่มลัดรายการที่ใช้บ่อย) · บันทึกต่อเนื่องด้วยคีย์บอร์ดได้ทั้งวัน เห็นรายการของวันอยู่ข้าง ๆ · "บันทึกแล้วทำต่อ" · แสดงชื่อลูกค้าประจำจากทะเบียนและเชื่อมสมุดลูกค้า ("ใช้ชื่อ …" / "เพิ่มเป็นลูกค้าใหม่") · ข้อมูลที่กรอกค้างไม่หายเมื่อรีเฟรช · กันบันทึกซ้ำ · ส่งแบบ optimistic (ขึ้นหน้าแรกทันที พร้อมป้าย "กำลังส่ง" / "ยังไม่ส่ง" และส่งซ้ำอัตโนมัติเมื่อเน็ตกลับมา) |
| **ค้างชำระ** `/debts` | รายลูกค้า ค้างกี่วัน ยอดเท่าไร · ปุ่มโทรลูกค้า (หรือ "เพิ่มเบอร์" เข้าสมุดลูกค้าจากการ์ด) · สร้างใบแจ้งยอด PDF (มือถือเปิดหน้าแชร์ คอมดาวน์โหลด) · เคลียร์ยอดแบบ optimistic พร้อมยืนยันจำนวนรายการและยอด |
| **ประวัติ** `/history` | เลือกเดือนหรือทั้งปี · ปฏิทินที่มียอดทุกวัน · รายรับตามลูกค้าของแต่ละเดือน · ค้นหาทะเบียน/ลูกค้า/หมายเหตุ และบอกว่าเดือนอื่นมีอีกกี่รายการ · กรองวันที่และประเภท · แก้ไข/ลบแบบ optimistic · ส่งออก Excel (ฉบับธนาคาร / ฉบับภายใน) |
| **สมุดลูกค้า** `/customers`, `/customers/[id]` | เก็บชื่อ เบอร์ (หลายเบอร์) และรถหลายคัน (ยี่ห้อ/รุ่น/สี/ทะเบียน) · ค้นด้วยชื่อ/เบอร์/ทะเบียนบางส่วน · โทรทันทีหรือคัดลอกเบอร์ · หน้าโปรไฟล์ดูจำนวนครั้งที่มาใช้บริการ ยอดรวม ยอดค้าง และ 10 รายการล่าสุด |
| **เพิ่มเติม** `/more` | บัญชี · ธีมมืด/สว่าง · เวอร์ชันและ environment · ออกจากระบบ (เฉพาะเครื่องนี้) |
| **เข้าสู่ระบบ** `/login` | ล็อกอินด้วยอีเมล/รหัสผ่าน · จำอีเมลได้ |

ข้อมูลเห็นได้เฉพาะบัญชีที่เป็นสมาชิกร้าน (บังคับที่ฐานข้อมูลด้วย Row Level Security) · หน้าตาวาดเป็นร้านล้างรถ (ระบบดีไซน์: [`docs/design-system/APP.md`](docs/design-system/APP.md)) ฟอนต์ IBM Plex Sans Thai Looped · ติดตั้งเป็นแอปบนหน้าจอโฮมได้ (PWA manifest)

## Tech stack

- **Next.js 16** (`16.4.3`, App Router, `proxy.ts`) · **React 19** (`19.2.4`) · **Tailwind CSS 4** (design tokens ใน `app/styles/tokens.css`) · TypeScript 5
- **Supabase**: Postgres (RLS, constraints, triggers, RPC, migrations `M000`–`M014`) + Auth (อีเมล/รหัสผ่าน)
- **Vercel**: hosting (functions รันที่ `sin1` สิงคโปร์ ใน `vercel.json` · `main` = production, branch อื่น = Preview ใช้ฐานข้อมูล staging)
- `exceljs` (Excel), `jspdf` (บิล PDF), `zod` (`zod/mini` เลี่ยง `eval` เพื่อ CSP) · Open-Meteo (อากาศ ไม่ต้องใช้ key)
- **Test & CI**: Vitest 4 + Testing Library · Playwright + axe-core (desktop/mobile และ `test:e2e:device`) · SQL tests + rollback checks ด้วย Supabase CLI · GitHub Actions (`ci.yml` 8 jobs + `pr-title.yml`)

## โครงสร้างโค้ดหลัก (สำหรับอ่าน / รีวิวโค้ด)

```text
app/                         Next.js App Router (server shells, loading states, /api/client-errors)
  (auth)/login/              หน้าเข้าสู่ระบบ
  (app)/                     หน้าที่ต้อง login: /, /add, /debts, /history, /customers, /customers/[id], /more
proxy.ts                     ตรวจ/refresh session ด้วย getClaims() และ redirect (Next.js 16 proxy)
features/<domain>/           โค้ดแยกตามโดเมน: auth, customers, dashboard, debts, history, records
  components/                UI ของหน้านั้น (Client Components)
  api.ts                     data access ผ่าน Supabase คืน Result<T>
  logic.ts / editor.ts       pure functions (ไม่มี React / Supabase, test ตรงได้)
  hooks.ts, schema.ts        state + Zod validation
components/
  ui/                        primitives กลาง (Button, Dialog, TextInput, ChoiceGroup, Toast, ...)
  patterns/                  layout & patterns (AppShell, BottomNav/SideNav, StatusBar, FormField, theme)
  shop/                      ของที่วาด (ร้าน กันสาด รถ ป้ายทะเบียน ลานจอด)
lib/                         data-store.ts (in-memory store), server-data.ts, prefetch-data.ts,
                             env-guard.ts, supabase/, time/bangkok.ts, export/, bill/, shop.ts
supabase/                    migrations/ (M000–M014), rollback/, tests/, checks/, seed.sql
e2e/ & e2e-preview/          Playwright E2E + accessibility (local Supabase และ Preview/staging)
```

แนวทางการแยกชั้นโค้ด: UI ใน `features/*/components/` ไม่เรียก Supabase โดยตรง (ผ่าน `api.ts` และ `hooks.ts`), pure business logic อยู่ใน `logic.ts`, และคำสั่งฝั่ง server อยู่ใน `app/` + `lib/supabase/server.ts`

## เริ่มต้น (ทดสอบ & พัฒนาในเครื่อง)

### 1) รันเฉพาะตรวจโค้ด / Unit Test (ไม่ต้องใช้ Docker หรือ Supabase)

```bash
git clone https://github.com/kittiphat78/car-care-intelligence.git
cd car-care-intelligence && git switch develop
npm ci
npm run lint
npm run type-check
npm test
```

> หมายเหตุ: `npm run build` ต้องการค่า `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY` (สามารถใช้ค่า placeholder แบบใน `.github/workflows/ci.yml` เพื่อตรวจ build ได้)

### 2) รันแอปเต็มระบบ + ฐานข้อมูลในเครื่อง + E2E

ต้องมี **Node 22**, **Docker Desktop** และ **Supabase CLI `2.118.0`** · ขั้นตอนเต็มใน [`docs/redesign/development-guide.md`](docs/redesign/development-guide.md)

```bash
# 1. สตาร์ต Supabase ในเครื่อง (รัน migrations + seed ข้อมูลสมมติ ~1,260 รายการให้อัตโนมัติ)
supabase start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
supabase status -o env

# 2. สร้างไฟล์ .env.local จาก .env.example แล้วใส่ API_URL และ ANON_KEY จากคำสั่งด้านบน
#    (ดูรายละเอียดใน docs/redesign/environment-setup.md §4.1)

# 3. รัน dev server
npm run dev                       # http://localhost:3000
```

**บัญชีสำหรับ login ทดสอบในเครื่อง:** ผู้ใช้ต้องมีรายชื่อในตาราง `app_members` จึงจะเห็นข้อมูลร้าน วิธีที่เร็วที่สุดคือดูวิธีสร้างบัญชีใน [`docs/redesign/environment-setup.md`](docs/redesign/environment-setup.md) §4.1 หรือรัน E2E (`npm run test:e2e`) ซึ่งจะสร้างบัญชีสมาชิก `e2e-member@example.com` (รหัส `e2e-password-123` ใน `e2e/global-setup.ts`) บน Supabase ในเครื่องให้อัตโนมัติ

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `npm run validate` | `lint` + `type-check` + `test` + `build` (รันก่อน push) |
| `npm test` | unit / component tests (Vitest) |
| `npm run test:e2e` | Playwright E2E + accessibility บน Chromium กับ Supabase ในเครื่อง ([`testing-guide.md`](docs/redesign/testing-guide.md)) |
| `npm run test:e2e:device` | Playwright E2E บนอุปกรณ์อื่น เช่น `DEVICE=iphone`, `ipad`, `android-small`, `laptop` |
| `supabase db reset` | ล้างฐานข้อมูลในเครื่องแล้วรัน migrations + seed ใหม่ |
| `supabase stop` | ปิด Supabase ในเครื่อง |

**ห้าม** ชี้ `.env.local` ไปฐานข้อมูล production และห้าม commit ไฟล์ `.env*` (ยกเว้น `.env.example`) · `lib/env-guard.ts` จะกันไม่ให้ build ที่ไม่ใช่ production ชี้ไปยัง production project ref

## เอกสาร

| เรื่อง | ไฟล์ |
|---|---|
| Release ล่าสุด (v2.2.0 – v2.4.0) | [`release-2.4.0.md`](docs/redesign/release-2.4.0.md), [`release-2.3.0.md`](docs/redesign/release-2.3.0.md), [`release-2.2.0.md`](docs/redesign/release-2.2.0.md) |
| ออกแบบฟีเจอร์สมุดลูกค้า | [`customer-directory.md`](docs/features/customer-directory.md) |
| สถาปัตยกรรม, auth, สิทธิ์, data flow | [`architecture.md`](docs/redesign/architecture.md), [`architecture-decisions.md`](docs/redesign/architecture-decisions.md) |
| เตรียมเครื่อง, โครงโฟลเดอร์, วิธีเพิ่มฟีเจอร์ | [`development-guide.md`](docs/redesign/development-guide.md) |
| ตัวแปร environment (placeholder) | [`environment-setup.md`](docs/redesign/environment-setup.md) |
| ฐานข้อมูลและ migration | [`database-migrations.md`](docs/redesign/database-migrations.md), [`database-schema.md`](docs/redesign/database-schema.md) |
| การทดสอบ | [`testing-guide.md`](docs/redesign/testing-guide.md) |
| Branch และ release | [`git-workflow.md`](docs/redesign/git-workflow.md), [`release-checklist.md`](docs/redesign/release-checklist.md) |
| Deploy บน Vercel และ rollback | [`deployment-guide.md`](docs/redesign/deployment-guide.md), [`rollback-plan.md`](docs/redesign/rollback-plan.md) |
| ปัญหาที่รู้และหนี้ทางเทคนิค | [`known-issues.md`](docs/redesign/known-issues.md) |
| สรุปส่งมอบโปรเจกต์ redesign (ฐาน v2.1.0) | [`handover-report.md`](docs/redesign/handover-report.md) |

เอกสาร Step 00–12 ใน `docs/redesign/` เป็นบันทึกจากช่วง redesign `v2.1.0` ส่วนการเปลี่ยนแปลงถัดมาบันทึกไว้ใน `release-2.2.0.md` ถึง `release-2.4.0.md` · `PROJECT_AUDIT.md` เป็นการตรวจเดิมก่อน redesign (ล้าสมัย)

## ความปลอดภัย

พบช่องโหว่หรือข้อมูลรั่ว แจ้งเจ้าของ repo โดยตรง (ไม่เปิด issue สาธารณะ) · การจัดการ key ที่รั่ว: [`environment-setup.md`](docs/redesign/environment-setup.md) §7
