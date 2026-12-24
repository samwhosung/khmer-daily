// The sound buttons, his or her voice, and Print (all of it, or one part), on the pages of deck/publish/pages.py. Everything else works without this.
// One <audio> for all of them: a phone lets it go on by itself (the next line of a conversation) after one tap.
const audio = new Audio()
const VOICE = 'kd-pages-voice'
let playing = null // { button, files, at }

const voice = () => document.querySelector('input[name=voice]:checked')?.value ?? 'his'

function stop() {
  if (!playing) return
  playing.button.classList.remove('on')
  playing.button.setAttribute('aria-pressed', 'false')
  for (const line of document.querySelectorAll('.line.now')) line.classList.remove('now')
  playing = null
  audio.pause()
}

function next() {
  const { button, files, at } = playing
  if (at === files.length) return stop()
  // A conversation: the line that is being said.
  const lines = button.closest('.p').nextElementSibling?.querySelectorAll('.line') ?? []
  lines.forEach((line, i) => line.classList.toggle('now', i === at))
  playing.at++
  audio.src = `/content/audio/${files[at]}`
  // Refused because another sound was asked for meanwhile: nothing went wrong.
  audio.play().catch((e) => e.name !== 'AbortError' && failed())
}

function failed() {
  if (!playing) return
  stop()
  let p = document.querySelector('.say')
  if (!p) {
    p = document.createElement('p')
    p.className = 'say'
    p.setAttribute('role', 'alert')
    document.body.append(p)
  }
  p.textContent = document.body.dataset.noSound
  clearTimeout(failed.timer)
  failed.timer = setTimeout(() => p.remove(), 4000)
}

audio.addEventListener('ended', () => playing && next())
audio.addEventListener('error', failed)

document.addEventListener('click', (e) => {
  const button = e.target.closest('.play')
  if (button) {
    const again = playing?.button === button
    stop()
    if (again) return
    const { his, hers } = button.dataset
    playing = { button, files: (voice() === 'hers' && hers ? hers : his).split(' '), at: 0 }
    button.classList.add('on')
    button.setAttribute('aria-pressed', 'true')
    next()
    return
  }
  const print = e.target.closest('[data-print]')
  if (!print) return
  // On paper there's only the part the address leads to (pages.css); without one, all of them.
  location.replace(`#${print.dataset.print}`)
  window.print()
})

/** From here on this one, also on the next page. */
function keep(value) {
  try {
    localStorage.setItem(VOICE, value)
  } catch {
    // Storage switched off: then it's his again on the next page.
  }
}

/** The app's printer says whose voice it is: /khmer/kids?voice=hers. Kept, and out of the address again. */
const asked = new URLSearchParams(location.search).get('voice')
if (asked === 'his' || asked === 'hers') {
  keep(asked)
  history.replaceState(null, '', location.pathname + location.hash)
}
const kept = (() => {
  try {
    return localStorage.getItem(VOICE)
  } catch {
    return null
  }
})()
/** On paper only his or her version of a phrase that has both (pages.css). */
const onPaper = () => (document.body.dataset.paper = voice())
for (const input of document.querySelectorAll('input[name=voice]')) {
  if (input.value === (asked ?? kept)) input.checked = true
  input.addEventListener('change', () => {
    stop()
    keep(input.value)
    onPaper()
  })
}
onPaper()

// Facebook's and other apps' own browsers have no printing: no button there.
const inApp = /FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(navigator.userAgent)
if (window.print && !inApp) for (const b of document.querySelectorAll('[data-print], [data-prints]')) b.hidden = false
