import type { ReactNode } from 'react'
import { useFocusFirst } from './useFocusFirst'

/** The end of a session or a round: what happened in the middle, what's next at the thumb. */
export function EndLayout({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pt-safe pb-safe">
      <div className="flex flex-1 flex-col items-center justify-center py-5 text-center animate-rise short:py-3">{children}</div>
      <div className="flex flex-col gap-2 pb-6 short:gap-1 short:pb-3">{actions}</div>
    </div>
  )
}

export const EndTitle = ({ children }: { children: ReactNode }) => (
  <h1 ref={useFocusFirst()} tabIndex={-1} className="outline-none text-[28px] font-bold leading-tight tracking-tight text-balance short:text-[24px]">{children}</h1>
)
