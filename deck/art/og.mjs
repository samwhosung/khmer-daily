// node deck/art/og.mjs  → app/public/og.png and og-en.png: the picture under a link to either app on Facebook or in a chat.
// And docs/social.png (1280 x 640), the one under a link to the repository: GitHub wants it uploaded by hand, in its settings.
// Run it again only when the words or the drawing change (Facebook keeps its copy: paste the address into its Sharing Debugger
// and tap Scrape Again). Unlike the cards, these have words in them. 1200 x 630, and chats cut a square out of the middle.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { bean, bubble, ground, I, P, thing, S, Y } from './kit.mjs'
const app = (f) => new URL('../../app/' + f, import.meta.url)
const data = (f, type) => `data:${type};base64,${readFileSync(app(f)).toString('base64')}`

// What the solid orange bean says (he's always the learner), big in his bubble, with what it means.
const words = (s, x, y, size, fill = Y) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${fill}" stroke="none">${s}</text>`
const market =
  ground(163, 4, 184) + bean('you', 42, 163, { w: 52, h: 62, mouth: 'open' }) + bean('vendor', 138, 137, { w: 52, h: 62, dir: -1, eyes: 'happy', mouth: 'grin' }) +
  `<rect x="96" y="124" width="84" height="39" rx="4" fill="${S}"/>` + thing('mango', 139, 143, .56, 0, P) +
  bubble(6, 6, 130, 58, 42, 44, 90, true) + words('pon-maan?', 71, 34, 21) + words('How much?', 71, 52, 12.5, I)
const tuktuk =
  ground(163, 4, 184) + thing('tuktuk', 44, 128, 1.28) + bean('you', 113, 163, { w: 44, h: 56, mouth: 'open' }) + bean('any', 160, 163, { w: 44, h: 60, dir: -1, eyes: 'happy', mouth: 'smile' }) +
  bubble(18, 6, 160, 58, 109, 113, 97, true) + words('Where to?', 98, 34, 23) + words('ទៅណា?', 98, 54, 14, I)
// Both apps: two learners, each saying the other's hello.
const both =
  ground(163, 4, 344) + bean('you', 122, 163, { w: 54, h: 66, mouth: 'open' }) + bean('vendor', 226, 163, { w: 54, h: 66, dir: -1, eyes: 'happy', mouth: 'open' }) +
  bubble(4, 14, 148, 58, 108, 86, 92, true) + words('suo-sdei!', 78, 51, 25) + bubble(196, 14, 148, 58, 240, 262, 88) + words('Hello!', 270, 51, 27, I)

const PICTURES = {
  'og.png': { lang: 'en', icon: 'favicon.svg', name: 'Khmer Daily', line: 'Everyday spoken Khmer, a few minutes a day', small: 'Free. No account.', size: 58, scene: market },
  'og-en.png': { lang: 'km', icon: 'favicon-en.svg', name: 'English Daily', line: 'រៀនអង់គ្លេស<br>ប្រចាំថ្ងៃ', small: 'មួយថ្ងៃតែប៉ុន្មាននាទី។<br>ឥតគិតថ្លៃ មិនបាច់មានគណនី។', size: 68, scene: tuktuk },
}
const css = `@font-face{font-family:Km;src:url(${data('src/web/assets/NotoSansKhmer.woff2', 'font/woff2')});unicode-range:U+1780-17FF,U+200B-200D}
*{box-sizing:border-box;margin:0}body{--ink:#1c1a17;--you:#c2410c;--soft:#fde9dc;--paper:#fbf8f3;--tint:#e9e1d5;width:1200px;height:630px;background:var(--paper);color:var(--ink);font-family:Km,system-ui;display:flex;align-items:center;gap:20px;padding:0 44px 0 64px}
.t{width:530px;flex:none}.n{display:flex;align-items:center;gap:18px;font-size:38px;font-weight:700}.n img{width:76px}h1{font-weight:800;letter-spacing:-.02em;line-height:1.12;margin:34px 0 26px}[lang=km] h1{letter-spacing:0;line-height:1.5;margin:18px 0 12px}p{font-size:32px;font-weight:600;color:var(--you)}svg{flex:1;font-family:Km,ui-rounded,system-ui}`
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1200, height: 630 } })
for (const [file, { lang, icon, name, line, small, size, scene }] of Object.entries(PICTURES)) {
  await page.setContent(`<!doctype html><html lang="${lang}"><style>${css}</style><body><div class="t"><div class="n"><img src="${data('public/' + icon, 'image/svg+xml')}">${name}</div><h1 style="font-size:${size}px">${line}</h1><p>${small}</p></div>
    <svg viewBox="0 0 188 170" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${scene}</svg></body></html>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: fileURLToPath(app('public/' + file)) })
  console.log(`app/public/${file}`)
}
const name = (icon, text) => `<div class="n"><img src="${data('public/' + icon, 'image/svg+xml')}">${text}</div>`
await page.setViewportSize({ width: 1280, height: 640 })
await page.setContent(`<!doctype html><html lang="en"><style>${css}
  body{width:1280px;height:640px;display:grid;grid-template:420px 1fr/1fr 1fr;gap:0;padding:26px 90px;justify-items:center}svg{grid-column:1/3;width:870px;height:420px}.n{font-size:52px}.n img{width:88px}p{grid-column:1/3;font-size:34px}</style>
  <body><svg viewBox="0 0 352 170" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${both}</svg>${name('favicon.svg', 'Khmer Daily')}${name('favicon-en.svg', 'English Daily')}
  <p>Everyday phrases, both ways. Free and open.</p></body></html>`)
await page.screenshot({ path: fileURLToPath(new URL('../../docs/social.png', import.meta.url)) })
console.log('docs/social.png')
await b.close()
