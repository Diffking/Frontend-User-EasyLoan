import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// รหัสรุ่นของ build นี้ — ฝังในโค้ด (__BUILD_ID__) และเขียนเป็น dist/version.json
// แอปจะเทียบสองค่านี้เพื่อรู้ว่ามีเวอร์ชันใหม่ (ดู src/utils/autoUpdate.js)
const buildId = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)

const versionFile = () => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ build: buildId }),
    })
  },
})

export default defineConfig({
  plugins: [react(), versionFile()],
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
  },
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false
  }
})
