import { Fragment, type ReactNode } from 'react'
import { useT } from '../lib/i18n'
import type { Work } from '../lib/work'

const SORTS = ['new', 'say', 'review', 'practice'] as const

/** What a session is made of, in words: promised (`left`) or `done`. Zeros are left out; the first one says "phrases". */
export function useWorkWords(work: Work, tense: 'left' | 'done'): { sort: keyof Work; words: string }[] {
  const t = useT('counts')[tense]
  return SORTS.filter((sort) => work[sort] > 0).map((sort, i) => ({ sort, words: t[sort](work[sort], i === 0) }))
}

/** Several short things in one line. Each stays whole where it fits (Khmer could break anywhere), and no line starts with a dot. */
export function DotLine({ parts }: { parts: ReactNode[] }) {
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="inline-block">
        {p}
        {i < parts.length - 1 && ' ·'}
      </span>
    </Fragment>
  ))
}
