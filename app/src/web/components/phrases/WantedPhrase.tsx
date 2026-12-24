import { useState } from 'react'
import { APP_FEEDBACK_ID, WANTED } from '@shared/api'
import { APP_COURSE } from '../../lib/app'
import { sendFlag } from '../../lib/flags'
import { useT } from '../../lib/i18n'
import { Button } from '../ui/Button'

/**
 * When the phrase isn't there: one tap sends what he typed to the feedback list (like Settings →
 * Feedback). Only ever on that tap: what people search for is their own business. Give it the
 * query as `key`, so a new search asks again.
 */
export function WantedPhrase({ query, deckVersion }: { query: string; deckVersion: string }) {
  const t = useT('phrases').search
  const { waits } = useT('trust')
  const [state, setState] = useState<'ask' | 'sending' | 'sent' | 'waiting' | 'failed'>('ask')

  const send = async () => {
    setState('sending')
    try {
      const sent = await sendFlag({ noteId: APP_FEEDBACK_ID[APP_COURSE], kind: 'comment', text: `${WANTED}${query}`.slice(0, 2000), deckVersion })
      setState(sent ? 'sent' : 'waiting')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      {state === 'sent' || state === 'waiting' ? (
        <p role="status" className="flex min-h-11 items-center text-[15px] font-semibold">
          {state === 'sent' ? t.needSent : waits}
        </p>
      ) : (
        <>
          <Button variant="secondary" loading={state === 'sending'} onClick={() => void send()}>
            {t.need}
          </Button>
          <p role={state === 'failed' ? 'alert' : undefined} className={state === 'failed' ? 'text-[13px] text-again' : 'text-[13px] text-muted'}>
            {state === 'failed' ? t.needFailed : t.needSub}
          </p>
        </>
      )}
    </div>
  )
}
