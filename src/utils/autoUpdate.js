// ============================================================
// อัปเดตเวอร์ชันอัตโนมัติ — สมาชิกไม่ต้องกดล้างแคชเอง
//
// ทุก build มีรหัสรุ่น (__BUILD_ID__) ฝังในโค้ด และไฟล์ /version.json บนเซิร์ฟเวอร์
// (nginx ตั้ง no-store) ถ้าสองค่านี้ไม่ตรงกัน = แอปที่เปิดอยู่เป็นรุ่นเก่า → ล้างแคชแล้วโหลดใหม่
//
// เช็กเมื่อ: เปิดแอป, กลับเข้าแอปจากพื้นหลัง (LINE เก็บหน้าไว้ในหน่วยความจำ), ทุก 5 นาที
// และถ้าโหลดไฟล์ JS ไม่ขึ้น (ไฟล์รุ่นเก่าถูกลบไปแล้ว) ก็โหลดใหม่ทันที
//
// ไม่ล้าง localStorage / ไม่ logout — สมาชิกยังอยู่ในระบบตามเดิม
// ============================================================

const BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev'
const RELOAD_KEY = 'easyloan_reloaded_for'
const CHECK_EVERY_MS = 5 * 60 * 1000

// หน้าที่สมาชิกอาจกรอกข้อมูลค้างอยู่ — ไม่โหลดใหม่ระหว่างอยู่หน้านี้ (รอบถัดไปค่อยโหลด)
const NO_AUTO_RELOAD_PATHS = ['/register']

async function fetchLatestBuild() {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return typeof data?.build === 'string' ? data.build : null
  } catch {
    return null
  }
}

// ระหว่าง LINE ส่งกลับมาจากหน้า login (?code=... / liff.state) ห้ามโหลดใหม่ — login จะพัง
function isSafeToReload() {
  const params = new URLSearchParams(window.location.search)
  if (params.has('code') || params.has('liff.state') || params.has('liffClientId')) return false
  if (NO_AUTO_RELOAD_PATHS.some((p) => window.location.pathname.startsWith(p))) return false
  return true
}

async function clearBrowserCaches() {
  try {
    if ('caches' in window) {
      const names = await caches.keys()
      await Promise.all(names.map((n) => caches.delete(n)))
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.unregister()))
    }
  } catch {
    // ไม่สำคัญ — โหลดใหม่ต่อได้
  }
}

// โหลดใหม่ได้ครั้งเดียวต่อรุ่น (กันวนไม่รู้จบถ้าเซิร์ฟเวอร์/CDN ยังส่งของเก่า)
async function reloadFor(tag) {
  if (sessionStorage.getItem(RELOAD_KEY) === tag) return
  sessionStorage.setItem(RELOAD_KEY, tag)
  await clearBrowserCaches()
  const url = new URL(window.location.href)
  url.searchParams.set('_v', tag)
  window.location.replace(url.toString())
}

let checking = false
async function checkForUpdate() {
  if (checking) return
  checking = true
  try {
    const latest = await fetchLatestBuild()
    if (latest && latest !== BUILD_ID && isSafeToReload()) {
      console.log('[AutoUpdate] มีเวอร์ชันใหม่', BUILD_ID, '→', latest)
      await reloadFor(latest)
    }
  } finally {
    checking = false
  }
}

export function startAutoUpdate() {
  if (import.meta.env.DEV) return

  // ไฟล์ JS ย่อยโหลดไม่ขึ้น (index เก่าชี้ไฟล์ที่ถูกแทนแล้ว) → โหลดใหม่ แทนที่จะค้างหน้าขาว
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    reloadFor(`chunk-${BUILD_ID}`)
  })

  checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  })
  setInterval(checkForUpdate, CHECK_EVERY_MS)
}
