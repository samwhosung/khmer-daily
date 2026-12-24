import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { isMissingCode, trouble } from './lib/trouble'
import './styles/app.css'

// A screen that breaks while it's drawn, whether or not something on it catches that (trust/Broken shows it).
const broken = (e: unknown) => trouble(isMissingCode(e) ? 'code' : 'crash', e)

const root = document.getElementById('root')!
// The start screen (index.html) goes for good once app.css has hidden it under the app. A screen whose code is
// still on its way draws nothing for a moment, and would bring it back.
const hello = document.getElementById('hello')
if (hello)
  new MutationObserver((_, watching) => {
    if (getComputedStyle(hello).display !== 'none') return
    watching.disconnect()
    hello.remove()
  }).observe(root, { childList: true })

createRoot(root, { onCaughtError: broken, onUncaughtError: broken }).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
