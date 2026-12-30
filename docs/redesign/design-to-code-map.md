# Design-to-Code Map

> เขียนใหม่ 2026-12-30 (ADR-32) · ของเดิม (แผนย้ายจาก v1) ดูได้ที่ tag `v2.4.1`

## 1. Token → class

1. ค่าอยู่ที่ `app/styles/tokens.css` ใน `@theme static` · `[data-theme="dark"]` ทับชื่อเดิม
2. `app/globals.css` ให้ชื่อสั้น (`bg-primary`, `text-link`, `ring-focus`), การเคลื่อนไหว, utility ของแอป (`on-wall`, `iron`, `plate-frame`, `plate-entry`, `press`, `focus-ring`) และ variant (`short`, `pc-short`, `mouse`)
3. component ใช้ utility เท่านั้น: `bg-surface text-text-secondary border-border-strong` · ห้าม hex, `rgb()`, `var()` ใน class และสีของ Tailwind (ESLint)
4. Tailwind อ่าน class จาก `app/`, `components/`, `features/` เท่านั้น (`source(none)` + `@source`) เอกสารและ test จึงไม่เพิ่มอะไรเข้า CSS ของแอป

## 2. ธีม

`data-theme` บน `<html>` จำใน localStorage `car-care-theme` ตั้งก่อนวาดหน้าด้วยสคริปต์ใน `app/layout.tsx` · สว่างเป็นค่าเริ่มต้น · `<meta name="theme-color">` และ manifest ตามสีผนัง (test คุม)

## 3. Component → ไฟล์

| อยากแก้ | ไฟล์ |
|---|---|
| ปุ่ม ช่องกรอก กล่อง ข้อความแจ้ง | `components/ui/*` |
| หัวหน้า เมนู แถบบันทึก หน้าว่าง | `components/patterns/*` |
| ร้าน กันสาด รถ ป้ายทะเบียน ลานจอด | `components/shop/*` |
| การจัดวางของหน้า | `features/<domain>/components/*Frame.tsx` (ใช้ทั้งหน้าจริงและหน้าโหลด) |
| ข้อมูลและปุ่มทำอะไร | `features/<domain>/components/*Screen.tsx` |

## 4. Route → ไฟล์ และกล่องใน URL

| Route | ไฟล์ | กล่องและมุมมอง |
|---|---|---|
| `/login` | `app/(auth)/login/page.tsx` | `?next` |
| `/` | `app/(app)/page.tsx` | `?edit=income:<id>` |
| `/add` | `app/(app)/add/page.tsx` | `?type` |
| `/debts` | `app/(app)/debts/page.tsx` | `?sort` `?settle` `?edit` |
| `/history` | `app/(app)/history/page.tsx` | `?m` `?y` `?tab` `?q` `?from` `?to` `?job` `?day` `?view` `?edit` `?export` |
| `/customers` | `app/(app)/customers/page.tsx` | `?q` `?who` `?new` `?edit=customer:<id>` |
| `/customers/<id>` | `app/(app)/customers/[id]/page.tsx` | `?edit` |
| `/more` | `app/(app)/more/page.tsx` | |
| ทุกหน้า | `app/(app)/layout.tsx` | `?logout=1` |
| ไม่พบ, ผิดพลาด | `app/not-found.tsx`, `app/error.tsx` | |

กล่องอยู่ใน URL เพื่อให้ปุ่มย้อนกลับของเครื่องปิดกล่องก่อนออกจากหน้า และรีเฟรชแล้วอยู่ที่เดิม
