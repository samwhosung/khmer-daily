// Prints the phrasebooks for export.py:  node pdf.mjs '[{"html":"…","pdf":"…"}]'
// Twice each: a page can't know its own page numbers, so the first print tells where every theme starts, and the second
// one has the numbers in its table of contents (<span data-page="id of the theme">).
import { writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

/** {id: page number} of everything the PDF links to, and how many pages it has. Chromium leaves the outline of the file readable. */
function pageNumbers(pdf) {
  const text = pdf.toString('latin1')
  const objects = new Map([...text.matchAll(/(?:^|\n)(\d+) 0 obj\s([\s\S]*?)\sendobj/g)].map((m) => [m[1], m[2]]))
  const pages = []
  const walk = (id) => {
    const o = objects.get(id) ?? ''
    if (/\/Type\s*\/Pages\b/.test(o)) for (const m of (/\/Kids\s*\[([^\]]*)\]/.exec(o)?.[1] ?? '').matchAll(/(\d+) 0 R/g)) walk(m[1])
    else pages.push(id)
  }
  walk(/\/Pages (\d+) 0 R/.exec(text)?.[1])
  return { count: pages.length, at: Object.fromEntries([...text.matchAll(/\/(t\d+)\s*\[(\d+) 0 R/g)].map((m) => [m[1], pages.indexOf(m[2]) + 1])) }
}

const browser = await chromium.launch()
for (const { html, pdf } of JSON.parse(process.argv[2])) {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(html).href)
  await page.evaluate(() => document.fonts.ready)
  const print = () => page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 0 })
  const first = pageNumbers(await print())
  const missing = await page.evaluate((at) => [...document.querySelectorAll('[data-page]')].filter((s) => !(s.textContent = at[s.dataset.page] || '')).length, first.at)
  const bytes = await print(), second = pageNumbers(bytes)
  if (missing || JSON.stringify(first) !== JSON.stringify(second)) throw new Error(`${pdf}: couldn't work out the page numbers for the contents`)
  writeFileSync(pdf, bytes)
  console.log(`${basename(pdf)}: ${second.count} pages`)
  await page.close()
}
await browser.close()
