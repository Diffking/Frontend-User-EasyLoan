# CLAUDE.md — Frontend User (EasyLoan / SPSC loanEasy)

คู่มือนี้สรุปการทำงานของเว็บฝั่งสมาชิก ให้ AI ที่เข้ามาทำงานต่ออ่านแล้วเริ่มงานได้ทันที
อัปเดตล่าสุด: 2026-12-05 (branch `v7`) — ย้ายจาก Hostinger มา on-prem + โดเมน easyloanspsc.org

> ภาพรวมทั้งระบบ + กฎของโปรเจกต์: `../CLAUDE.md` · Backend/API: `../backend-vps/CLAUDE.md` ·
> Hosting/Deploy/Ops: `../backend-vps/HOSTING.md` · เว็บเจ้าหน้าที่: `../frontend_admin/CLAUDE.md`
> `FRONTEND_USER_HANDOFF.md` เป็นเอกสารเก่า (ก.พ. 2569, v9) — ใช้ดูประวัติ/รายละเอียด UI เท่านั้น ข้อมูลที่ขัดกันให้ยึดไฟล์นี้

## 1. ระบบนี้คืออะไร

เว็บ **user.easyloanspsc.org** สำหรับสมาชิกสหกรณ์ เปิดผ่าน **LINE LIFF** (ใช้ในแอป LINE เป็นหลัก เปิดในเบราว์เซอร์ก็ได้)
สมาชิกผูก LINE กับเลขสมาชิกครั้งแรก แล้วดูสถานะคำขอกู้ของตัวเอง, นัดหมาย, เอกสารที่ต้องเตรียม
กรรมการสหกรณ์ (ที่ Admin เพิ่มไว้) จะเห็นเมนู "รายชื่อผู้กู้" เพิ่ม

- Static SPA (Vite + React) เสิร์ฟโดย nginx (container `easyloan-web`) บนเครื่อง REMOT ผ่าน Cloudflare Tunnel
- เรียก API ที่ `https://api.easyloanspsc.org/api/v1`
- ADMIN/OFFICER ที่เข้ามาหน้านี้จะเห็นหน้า Login พร้อมข้อความให้ไปใช้ admin.easyloanspsc.org

| | |
|---|---|
| Repo | `https://github.com/Diffking/Frontend-User-EasyLoan.git` |
| Branch ที่ใช้งานจริง | `v7` (ก่อนหน้า: `v5`; `main` เคยล้าหลังหลายเดือน — อย่าเชื่อว่า main = production) |
| package name | `spsc-liff` |
| LIFF ID (user) | `2008944602-ovZffDV8` (ค่าเริ่มต้นใน `src/context/AuthContext.jsx`, ทับได้ด้วย `VITE_LIFF_ID`; ตัวเก่า `…9ZeFomU2` ถูกลบแล้ว) |

## 2. Tech stack

React 18.2 · Vite 7 · react-router-dom 6 · Tailwind 3.3 (ฟอนต์ Sarabun) · axios · `@line/liff` 2.32 ·
react-hot-toast · date-fns · lucide-react

## 3. คำสั่ง

```bash
npm install
cp .env.example .env   # ไม่บังคับ — ไม่ตั้งค่าใด = ชี้ระบบจริง (.env ไม่ถูก track)
npm run dev            # http://localhost:5173
npm run build          # → dist/  (ขึ้นจริงทันที — ดูข้อ 8)
```

ทดสอบ login จริงต้องเปิดผ่าน LIFF URL (endpoint ของ LIFF ตั้งไว้ที่ https://user.easyloanspsc.org ใน LINE Developers)
— localhost login ด้วย LINE ไม่ได้เต็มรูปแบบ. ไม่มี test อัตโนมัติ

## 4. โครงสร้างโค้ด (~4,000 บรรทัด)

```
src/
├── main.jsx                 # BrowserRouter + AuthProvider + Toaster
├── App.jsx                  # Routes + LoadingScreen (progress bar, ปุ่ม retry หลัง 12 วิ) + route guards
├── api/axios.js             # instance + cookie session + refresh + API modules
├── context/AuthContext.jsx  # (~980 บรรทัด) LIFF init/login, OTP, register, device id, network type, committee/PDPA flags
├── hooks/useAutoRefresh.js  # poll 15 วิ, หยุดเมื่อแท็บไม่ active, รู้สถานะ online/offline
├── components/
│   ├── Layout.jsx           # header + side menu + bottom nav (เมนูเปลี่ยนตาม isCommitteeMember / pdpaInfoPageEnabled)
│   ├── ConsentPopup.jsx     # PDPA: ขอความยินยอมให้กรรมการดูข้อมูลคำขอกู้ (ทีละรายการ)
│   ├── PullToRefresh.jsx, OfflineIndicator.jsx, Icons.jsx (SVG icons รวมศูนย์)
└── pages/
    ├── Login.jsx            # ปุ่ม LINE Login, เตือน WiFi, ล้าง cache
    ├── Register.jsx         # 3 ขั้น: เลขสมาชิก+เบอร์+4 หลักท้ายบัตร → OTP → สำเร็จ
    ├── MyLoans.jsx          # สินเชื่อของฉัน: progress ตาม step, นัดหมาย, เอกสารที่ต้องเตรียม, timeline
    ├── CommitteeBorrowers.jsx # รายชื่อผู้กู้รายเดือน (เฉพาะกรรมการ)
    ├── PDPAInfo.jsx         # บทความ PDPA (ดึงจาก backend)
    └── Profile.jsx          # ข้อมูลสมาชิก + ล้าง cache + logout
```

## 5. Routes

| Path | หน้า | เงื่อนไข |
|---|---|---|
| `/` | Login | login แล้วเป็น USER → `/my-loans`; ยังไม่ลงทะเบียน → `/register` |
| `/register` | Register | เฉพาะตอน `needsRegistration` (LINE ยังไม่ผูกเลขสมาชิก) |
| `/my-loans` | MyLoans | ต้อง login |
| `/profile` | Profile | ต้อง login |
| `/committee-borrowers` | CommitteeBorrowers | ต้อง login; เมนูโผล่เฉพาะ `isCommitteeMember` (backend ตรวจสิทธิ์อีกชั้น) |
| `/pdpa-info` | PDPAInfo | ต้อง login; เมนูโผล่เฉพาะ `pdpaInfoPageEnabled` |
| `*` | → `/` | |

## 6. Login / ลงทะเบียน / session

```
LIFF init (timeout 8 วิ) → liff.login() → getProfile
  → POST /auth/liff/check { line_user_id }
      ├─ ผูกแล้ว → POST /auth/liff/login → backend ตั้ง httpOnly cookie → /my-loans
      └─ ยังไม่ผูก → needsRegistration → /register
           → POST /auth/liff/otp/request { memb_no, phone, card_last4 }
           → POST /auth/liff/otp/verify → POST /auth/liff/register → auto-login
หลัง login: GET /committee/me (is_committee_member), GET /committee/pdpa-status (consent_required, info_page_enabled)
```

- Session = httpOnly cookie (access 15 นาที / refresh 7 วัน rotate) เหมือนฝั่ง admin: `withCredentials: true`,
  access token สำรองในหน่วยความจำ (`setSessionToken`), เจอ 401 → refresh ครั้งเดียวพร้อมกัน → retry
- localStorage เก็บแค่ `user` (ข้อมูลแสดงผล), `device_id`, flag `just_logged_out` — **ห้ามเก็บ token**
- timeout: LIFF init 8 วิ, API call 10 วิ, poll network 3 วิ
- **OTP แสดงบนหน้าจอ** (`otp_code` ใน response ของ `/otp/request`, Register.jsx แสดงให้เห็น) —
  ผู้ใช้ตัดสินใจคงไว้ (2026-09-22) แม้รู้ว่าทำให้ OTP ไม่มีผลด้านความปลอดภัย. **อย่าเอาออกโดยไม่ถาม**
  SMS (SMSMKT) มีโค้ดแต่ปิดอยู่
- device id ยังสร้างเก็บไว้ แต่ backend ไม่บังคับ match แล้ว (เคยทำให้ login พัง)
- brute-force: backend ล็อก 30 นาทีหลังกรอกเลขบัตรผิด 5 ครั้ง + rate limit endpoint OTP/register

## 7. ฟีเจอร์หลัก

- **MyLoans** — `GET /mortgages/my` refresh ทุก 15 วิ + pull-to-refresh
  step: `DRAFT(20%) → RECEIVED(40%) → SURVEY(60%) → PENDING_APPROVE(80%) → APPROVED(100%)`, `REJECTED` = แถบแดง
  นัดหมาย + "เอกสารที่ต้องเตรียม" (array `REQUIRED_DOCS` ใน MyLoans.jsx) แสดงเฉพาะ step `APPROVED`
  เบอร์ติดต่อสหกรณ์ 074-313-229
- **PDPA consent** — ถ้า Admin เปิด `consent_required`: คำขอกู้ที่ `committee_consent === null` จะเด้ง
  `ConsentPopup` ทีละรายการ → `PUT /mortgages/:id/consent { consent }`. ไม่ยินยอม = backend ตั้ง `Consented=false` ในรายการของกรรมการ (ไม่เปิดเผยรายละเอียดผู้กู้)
- **PDPA info** — `PDPAInfo.jsx` ดึงหัวข้อ/เนื้อหาบทความจาก `/committee/pdpa-status` (Admin แก้ได้ในหน้า Committee)
- **Committee borrowers** — `GET /committee/borrowers?year&month` ฟิลด์ที่เห็นขึ้นกับ visibility ที่ Admin ตั้ง
- `axios.js` ยังมี module `mortgageAPI.list/approve`, `userAPI`, `masterAPI` ที่ติดมาจากสมัยรวมกับ admin —
  ฝั่ง user ไม่ได้ใช้ และ backend กันสิทธิ์ไว้แล้ว

## 8. Deploy (on-prem REMOT — ตั้งแต่ 2026-12-05)

```bash
npx vite build    # → dist/ ซึ่งถูก mount เข้า container easyloan-web ตรง → ขึ้นจริงทันที
```

- ไม่ต้องตั้ง env — ค่าเริ่มต้นในโค้ดชี้ระบบจริง (API `https://api.easyloanspsc.org`, LIFF `2008944602-ovZffDV8`)
- ไม่มีอัปโหลด Hostinger / Purge cache อีกแล้ว
- build เขียน `dist/version.json` → แอปที่เปิดค้างในมือถือเห็นรุ่นใหม่แล้ว**โหลดใหม่เอง** (`src/utils/autoUpdate.js`:
  เช็กตอนเปิดแอป / กลับเข้าแอป / ทุก 5 นาที; ไม่โหลดระหว่าง LINE login callback และหน้า /register). ปุ่ม "ล้าง cache"
  ในหน้า Login/Profile ยังมีไว้กรณีพิเศษ (ล้าง localStorage + logout)
- LIFF login บังคับ `redirectUri = origin/` — Callback URL ใน LINE Developers มีแค่ root ของโดเมน (หน้าย่อย → LINE ตอบ 400)
- rich menu ของ LINE OA ชี้ `https://liff.line.me/2008944602-ovZffDV8`
- รายละเอียดเต็ม: `../backend-vps/HOSTING.md`

## 9. ธีม

USER = teal/cyan gradient (`from-teal-500 to-cyan-500`), พื้น teal-50/cyan-50, ยอดเงิน emerald, ฟอนต์ Sarabun
mobile-first (`max-w-lg mx-auto`, bottom nav) — ทดสอบบนมือถือในแอป LINE เสมอ
