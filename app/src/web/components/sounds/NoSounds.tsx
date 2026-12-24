import { useNavigate } from 'react-router'
import { useDeck } from '../../lib/content'
import { useT } from '../../lib/i18n'
import { Waiting } from '../play/PlayGate'
import { Button } from '../ui/Button'

/** No guides: the deck is still on its way (or can't be had), or it's an older one without them. */
export function NoSounds() {
  const navigate = useNavigate()
  const { deck } = useDeck()
  const { missing } = useT('enapp').sounds
  const { backToToday } = useT('study')
  if (!deck) return <Waiting />
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-bg px-8 text-center">
      <p className="max-w-xs text-[16px] text-muted">{missing}</p>
      <Button variant="secondary" onClick={() => navigate('/')}>
        {backToToday}
      </Button>
    </div>
  )
}
