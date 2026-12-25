// node deck/art/post.mjs <address of the running app> [name on the pictures] → docs/post/*.png: pictures for a Facebook post, 1080 x 1350.
// Real screens of the app on a plain card: post.mjs https://khmer.example.com, or post.mjs http://localhost:8787 khmer.example.com. The
// drawings and numbers come from app/content. Run it again when the app or the words change, and look at every picture.
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
if (!process.argv[2]) throw new Error('Name the address of the running app, like http://localhost:8787')
const BASE = process.argv[2].replace(/\/$/, '')
const SHOWN = process.argv[3] ?? new URL(BASE).host
const OUT = fileURLToPath(new URL('../../docs/post/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const app = (f) => new URL('../../app/' + f, import.meta.url)
const read = (f) => JSON.parse(readFileSync(app('content/' + f), 'utf8'))
const data = (f, type) => `data:${type};base64,${readFileSync(app(f)).toString('base64')}`

const COURSES = {
  km: {
    host: BASE, lang: 'en', name: 'Say Khmer', icon: 'favicon.svg', foot: SHOWN, free: 'Free. No account. No ads.',
    first: async (p) => { await p.getByText('baat', { exact: true }).click(); await p.getByText(/^How much Khmer/).waitFor(); await p.getByRole('button', { name: 'Next', exact: true }).click(); await p.getByText('Teaching').first().waitFor(); for (const t of ['Teaching', 'Host family & village', 'Renting a home']) await p.getByRole('button', { name: new RegExp(t.split(' ')[0]) }).first().click() },
    phrase: '/phrases/too-expensive', talk: ['/phrases/dlg-mango-haggle', 1],
    cards: [['phrase', 'Everyday spoken Khmer, a few minutes a day'], ['topics', 'Tell it what you need Khmer for'], ['talk', 'Short conversations. Tap a line to see every word.']],
    grid: ['eaten-yet', 'class-hello-teacher', 'landlord', 'come-up-to-the-house', 'one-ticket-to-siem-reap', 'work-great-job', 'too-expensive', 'learning-khmer', 'khmer-new-year', 'try-on', 'call-an-ambulance', 'one-more-beer'],
    gridTitle: (n) => `More than ${n.toLocaleString('en-US')} phrases, each with its own picture`, caption: (n) => [n.r, n.en], deck: 'deck.json', art: 'art.json',
  },
  en: {
    host: BASE.replace('://', '://en.'), lang: 'km', name: 'Say English', icon: 'favicon-en.svg', foot: `en.${SHOWN}`, free: 'ឥតគិតថ្លៃ។ មិនបាច់មានគណនី។',
    first: null,
    phrase: '/phrases/en-nice-to-meet-you', talk: ['/phrases/en-dlg-check-in', 1],
    cards: [['phrase', 'រៀនអង់គ្លេសប្រចាំថ្ងៃ មួយថ្ងៃតែប៉ុន្មាននាទី'], ['talk', 'ការសន្ទនាខ្លីៗ ចុចលើប្រយោគ ដើម្បីមើលន័យពាក្យនីមួយៗ']],
    grid: ['en-nice-to-meet-you', 'en-ride-keep-going', 'en-hotel-wake-us-up', 'en-office-any-update', 'en-dlg-check-in', 'en-shop-allergic-to-medicine', 'en-basics-ill-try', 'en-from-here', 'en-tour-one-hour-here'],
    gridTitle: () => 'រូបមួយ សម្រាប់ប្រយោគនីមួយៗ', caption: (n) => [n.en ?? n.r, ''], deck: 'deck-en.json', art: 'art-en.json',
  },
}
const b = await chromium.launch()
const css = `@font-face{font-family:Km;src:url(${data('src/web/assets/NotoSansKhmer.woff2', 'font/woff2')});unicode-range:U+1780-17FF,U+200B-200D}
*{box-sizing:border-box;margin:0}body{--ink:#1c1a17;--you:#c2410c;--soft:#fde9dc;--paper:#fbf8f3;--tint:#e9e1d5;width:1080px;height:1350px;background:var(--paper);color:var(--ink);font-family:Km,system-ui;overflow:hidden;position:relative}
.top{padding:64px 72px 0}.n{display:flex;align-items:center;gap:18px;font-size:34px;font-weight:700}.n img{width:64px}h1{font-size:74px;line-height:1.08;font-weight:800;letter-spacing:-.025em;margin-top:34px;text-wrap:balance}[lang=km] h1{font-size:62px;line-height:1.45;letter-spacing:0;margin-top:20px}
.phone{position:absolute;left:50%;transform:translateX(-50%);width:640px;border:14px solid var(--ink);border-bottom:0;border-radius:72px 72px 0 0;overflow:hidden;background:var(--paper);box-shadow:0 24px 70px rgb(28 26 23/.16)}.phone img{display:block;width:100%}
.foot{position:absolute;left:0;right:0;bottom:0;background:var(--you);color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 72px;height:112px;font-size:36px;font-weight:600}.foot b{font-size:42px;font-weight:800}
.grid{display:grid;gap:16px 18px;padding:34px 48px 0}.grid div{text-align:center;font-weight:700;font-size:25px;line-height:1.18}.grid svg{width:164px;display:block;margin:0 auto 4px}.grid.three svg{width:214px}.grid span{display:block;color:#6b6459;font-weight:500;font-size:21px;margin-top:2px}`
const page = await b.newPage({ viewport: { width: 1080, height: 1350 } })
async function card(file, c, title, inner) {
  await page.setContent(`<!doctype html><html lang="${c.lang}"><style>${css}</style><body><div class="top"><div class="n"><img src="${data('public/' + c.icon, 'image/svg+xml')}">${c.name}</div><h1>${title}</h1></div>${inner}<div class="foot"><b>${c.foot}</b><span>${c.free}</span></div></body></html>`)
  await page.evaluate(() => document.fonts.ready)
  // The phone starts right under the headline, however many lines that has.
  await page.evaluate(() => { const p = document.querySelector('.phone'); if (p) p.style.top = document.querySelector('.top').getBoundingClientRect().bottom + 48 + 'px' })
  const over = await page.evaluate(() => { const g = document.querySelector('.grid'); return g ? Math.round(g.getBoundingClientRect().bottom - (1350 - 112)) : -1 })
  await page.screenshot({ path: `${OUT}${file}.png` })
  console.log(file, over > 0 ? `TOO TALL by ${over}px` : 'ok')
}
for (const [key, c] of Object.entries(COURSES)) {
  const deck = read(c.deck), art = read(c.art), N = new Map(deck.notes.map((n) => [n.id, n]))
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, timezoneId: 'Asia/Phnom_Penh', colorScheme: 'light', locale: c.lang === 'km' ? 'km-KH' : 'en-US' })
  // Nobody to count: these visits aren't people.
  await ctx.route('**/api/stats/**', (r) => r.abort())
  const p = await ctx.newPage(), shots = {}
  const shot = async (n) => { await p.waitForTimeout(700); shots[n] = 'data:image/png;base64,' + (await p.screenshot()).toString('base64') }
  await p.goto(c.host + '/'); await p.waitForTimeout(1500)
  if (c.first) { await c.first(p); await shot('topics') }
  const skip = p.getByRole('button', { name: /^(Skip|រំលង)$/ }); if (await skip.count()) await skip.first().click()
  // The word "Ready to work offline" goes away by itself.
  await p.waitForTimeout(6000)
  await p.goto(c.host + c.phrase); await p.waitForTimeout(600); await shot('phrase')
  await p.goto(c.host + c.talk[0]); await p.locator('ol button[aria-expanded]').nth(c.talk[1]).click()
  await p.locator('ol').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 6)); await shot('talk')
  let i = 0
  for (const [what, title] of c.cards) await card(`${key}-${++i}-${what}`, c, title, `<div class="phone"><img src="${shots[what]}"></div>`)
  const cols = c.grid.length > 9 ? 4 : 3
  await card(`${key}-${++i}-pictures`, c, c.gridTitle(Math.floor(deck.notes.filter((n) => !n.lines && !n.adult).length / 100) * 100), `<div class="grid ${cols === 3 ? 'three' : ''}" style="grid-template-columns:repeat(${cols},1fr)">${c.grid.map((id) => { const n = N.get(id); if (!n || !art.svg[id]) throw new Error(`no phrase or drawing: ${id}`); const [r, e] = c.caption(n); return `<div><svg viewBox="0 0 120 120" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${art.svg[id]}</svg>${r}<span>${e}</span></div>` }).join('')}</div>`)
  await ctx.close()
}
await b.close()
