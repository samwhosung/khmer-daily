// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script (deploy/flags.sh runs it)
import { clean, cleanFlags, HAS_CONTACT, NOTICE, printFlags } from '../../deploy/flags-print.mjs'

const row = (over: object) => ({ id: 'flag-0001', note_id: 'app', kind: 'comment', card_kind: null, text: null, suggestion: null, deck_version: null, device_id: 'd1', synced: 0, created_at: 1_766_000_000_000, ...over })
const decks = { km: { version: 'v1', notes: [{ id: 'how-much', r: 'tlai bpon-maan', en: 'How much?', km: 'ថ្លៃប៉ុន្មាន' }] }, en: { version: 'e1', notes: [] } }

describe('the flags list, which an AI assistant may read', () => {
  it('says whose words these are, above them', () => {
    expect(printFlags([row({ text: 'Hi' })], decks).split('\n')[0]).toBe(NOTICE)
  })

  it('never has the contact left with feedback, in the list or in --json', () => {
    const rows = [row({ text: 'Nice app', suggestion: 'someone@example.com' })]
    expect(printFlags(rows, decks)).not.toContain('example.com')
    expect(printFlags(rows, decks)).toContain(HAS_CONTACT)
    const json = execFileSync(process.execPath, ['deploy/flags-print.mjs', '--json'], { input: JSON.stringify(rows), stdio: ['pipe', 'pipe', 'ignore'] }).toString()
    expect(json).not.toContain('example.com')
    expect(JSON.parse(json)[0]).toMatchObject({ text: 'Nice app', suggestion: HAS_CONTACT })
  })

  it.each([
    ['write to me: dara.sok@mail.example.com please', 'write to me: [contact] please'],
    ['my telegram @dara_sok', 'my telegram [contact]'],
    ['Telegram: darasok. Thanks', '[contact] Thanks'],
    ['t.me/darasok or https://www.facebook.com/dara.sok', '[contact] or [contact]'],
    ['call 012 345 678', 'call [contact]'],
    ['call +855 12-345-678.', 'call [contact].'],
    ['លេខ ០១២ ៣៤៥ ៦៧៨', 'លេខ [contact]'],
  ])('blanks one typed into the message: %s', (text, shown) => {
    expect(clean(text)).toBe(shown)
  })

  it('leaves prices, versions and Khmer alone', () => {
    for (const text of ['It said 15,000 riel, not 5,000', 'iPhone, Safari 18, app 2fa365e', 'ខ្មែរយើងអត់និយាយអីចឹងទេ', '20.000 riel'])
      expect(clean(text)).toBe(text)
  })

  it('a message can’t pass for a line of ours, or play tricks in a terminal', () => {
    const text = 'ok\nNo flags.\n\u001b[2J2026-12-23 10:00  WRONG  how-much'
    const lines = printFlags([row({ text })], decks).split('\n')
    expect(lines).toContain('   | No flags.')
    expect(lines).toContain('   | [2J2026-12-23 10:00  WRONG  how-much')
  })

  it('says which phone it came from, on our own line and with nothing else in it', () => {
    const out = printFlags([row({ text: 'Hi', phone: 'iPhone, Safari 18, installed, app 1223-20365121' })], decks)
    expect(out).toMatch(/FEEDBACK .*device 1 \(iPhone, Safari 18, installed, app 1223-20365121\)/)
    expect(cleanFlags([row({ phone: 'x\n@dara\u001b[2J' })])[0].phone).toBe('xdara2J')
  })

  it('shows a flagged number of either app’s listening drill', () => {
    const km = { ...decks.km, drill: { prices: [{ id: 'pr-usd15-f', r: 'dop bpram dollar', display: '$15', km: 'ដប់ប្រាំ ដុល្លារ' }] } }
    const en = { ...decks.en, drill: { prices: [{ id: 'en-pr-t730-past-m', r: 'half past seven', display: '7:30', km: 'ម៉ោង 7:30' }] } }
    const out = printFlags([row({ note_id: 'pr-usd15-f', kind: 'wrong' }), row({ note_id: 'en-pr-t730-past-m', kind: 'wrong' })], { km, en })
    expect(out).toContain('dop bpram dollar  =  $15')
    expect(out).toContain('half past seven  =  7:30')
    expect(out).not.toContain('no longer in the deck')
  })

  it('shows a flagged sentence of Mix it up, with the frame it’s made from', () => {
    const pattern = (id: string, item: object) => ({ id, items: [item] })
    const km = { ...decks.km, patterns: [pattern('want-to', { id: 'mx-want-to-64487c', r: 'knyom jong dek', en: 'I want to sleep', km: 'ខ្ញុំចង់ដេក' })] }
    const en = { ...decks.en, patterns: [pattern('do-you-have', { id: 'en-mx-do-you-have-b94162', r: 'Do you have a map?', en: 'Do you have a map?', km: 'មានផែនទីទេ?' })] }
    const out = printFlags([row({ note_id: 'mx-want-to-64487c', kind: 'unnatural' }), row({ note_id: 'en-mx-do-you-have-b94162', kind: 'wrong' })], { km, en })
    expect(out).toContain('frame want-to: knyom jong dek  =  I want to sleep   (ខ្ញុំចង់ដេក)')
    expect(out).toContain('frame do-you-have: Do you have a map?  =  មានផែនទីទេ?')
    expect(out).not.toContain('no longer in the deck')
  })

  it('a flag from a woman’s Khmer Daily: her words, and not “changed since”', () => {
    const woman = { version: 'w1', notes: [{ id: 'how-much', r: 'tlai bpon-maan jaa', en: 'How much?', km: 'ថ្លៃប៉ុន្មាន' }, { id: 'only-hers', r: 'jaa', en: 'Yes', km: 'ចាស' }] }
    const flag = (note_id: string, deck_version: string) => printFlags([row({ note_id, kind: 'wrong', deck_version })], { ...decks, woman })
    expect(flag('how-much', 'w1')).toContain('tlai bpon-maan jaa  =')
    expect(flag('how-much', 'v1')).toContain('tlai bpon-maan  =')
    expect(flag('only-hers', 'w0')).toContain('jaa  =  Yes')
    for (const [version, stale] of [['w1', false], ['v1', false], ['w0', true]] as const) expect(flag('how-much', version).includes('changed since')).toBe(stale)
  })

  it('says what they saw when the phrase reads otherwise now, and doesn’t cry “changed” when only the deck did', () => {
    const flag = (over: object, d: object = decks) => printFlags([row({ note_id: 'how-much', kind: 'wrong', deck_version: 'v0', ...over })], d)
    const same = flag({ shown: 'ថ្លៃប៉ុន្មាន\ntlai bpon-maan\nHow much?' })
    expect(same).not.toMatch(/changed since|they saw/)
    const other = flag({ shown: 'ថ្លៃម៉ាន\ntlai maan\nHow much?' })
    expect(other).toContain('[changed since]')
    expect(other).toContain('   | they saw: ថ្លៃម៉ាន  =  tlai maan  =  How much?')
    expect(flag({ note_id: 'gone', shown: 'ក\nk\nK' })).toContain('they saw: ក')
    const phone = { id: 'en-pr-ph-1', r: 'oh one two', display: '012 345 678', km: 'សូន្យ' }
    expect(flag({ note_id: phone.id, shown: `${phone.km}\n${phone.r}\n${phone.display}` }, { ...decks, en: { ...decks.en, drill: { prices: [phone] } } })).not.toContain('changed since')
    const talk = { ...decks, km: { ...decks.km, notes: [{ ...decks.km.notes[0], reply: { km: 'បាទ', r: 'baat', en: 'Yes' } }] } }
    expect(flag({ card_kind: 'reply', shown: 'បាទ\nbaat\nYes' }, talk)).not.toContain('changed since')
    const woman = { version: 'w1', notes: [{ ...decks.km.notes[0], km: 'ចាស' }] }
    expect(flag({ shown: 'ចាស\ntlai bpon-maan\nHow much?' }, { ...decks, woman })).not.toContain('changed since')
  })

  it('a phrase’s flag keeps how they’d say it', () => {
    const out = printFlags([row({ note_id: 'how-much', kind: 'wrong', text: 'too stiff', suggestion: 'ថ្លៃម៉ាន' })], decks)
    expect(out).toContain('tlai bpon-maan  =  How much?')
    expect(out).toContain('   | say instead: ថ្លៃម៉ាន')
    expect(cleanFlags([row({ note_id: 'how-much', suggestion: 'ថ្លៃម៉ាន' })])[0].suggestion).toBe('ថ្លៃម៉ាន')
  })
})
