import type { ReactNode } from 'react'

/** One step of a how-to, numbered. Goes in an `<ol>` with room for the number on the left (`pl-7` or more). */
export function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="relative leading-snug">
      <span
        aria-hidden
        className="absolute -left-7 top-px flex size-5 items-center justify-center rounded-full bg-accent-soft text-[12px] font-bold text-accent"
      >
        {n}
      </span>
      {children}
    </li>
  )
}
