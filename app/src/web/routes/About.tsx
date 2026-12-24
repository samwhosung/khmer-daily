// /about and /privacy, linked at the bottom of Settings. Their own chunk: the texts are long.
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { HelpLink } from '../components/help/HelpLink'
import { IconButton } from '../components/ui/IconButton'
import { useLeave } from '../components/ui/useLeave'
import { useScrollToTop } from '../components/ui/useScrollToTop'
import { currentLang, useT } from '../lib/i18n'
import texts, { type PageText } from '../lib/i18n/about'

const link = 'inline-flex min-h-11 items-center font-medium text-accent underline-offset-2 hover:underline'

function Page({ text, children }: { text: PageText; children: React.ReactNode }) {
  useScrollToTop()
  const c = useT('common')
  const leave = useLeave('/settings')
  return (
    <article className="mx-auto max-w-xl animate-rise pb-6">
      <div className="-mx-2 pt-3">
        <IconButton label={c.back} onClick={leave}>
          <ArrowLeft size={22} />
        </IconButton>
      </div>
      <h1 className="pt-1 text-[28px] font-bold tracking-tight text-balance">{text.title}</h1>
      <p className="mt-3 text-[16px] leading-relaxed">{text.intro}</p>
      {text.sections.map((s) => (
        <section key={s.title} className="mt-7">
          <h2 className="text-[18px] font-semibold">{s.title}</h2>
          {s.parts.map((p, i) =>
            typeof p === 'string' ? (
              <p key={i} className="mt-2 text-[16px] leading-relaxed text-fg/85">
                {p}
              </p>
            ) : (
              <ul key={i} className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[16px] leading-relaxed text-fg/85 marker:text-faint">
                {p.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ),
          )}
          {/* A file or another site: in a tab of its own, so that an installed app isn't stuck on a page without Back. */}
          {s.link && (
            <a href={s.link.href} target="_blank" rel="noopener" className={`${link} mt-1 text-[16px]`}>
              {s.link.text}
            </a>
          )}
        </section>
      ))}
      <div className="mt-6 flex flex-col items-start border-t border-line pt-3 text-[15px]">{children}</div>
    </article>
  )
}

const Write = () => (
  <Link to="/settings#feedback" className={link}>
    {texts[currentLang()].write}
  </Link>
)

export default function About() {
  const t = texts[currentLang()]
  return (
    <Page text={t.about}>
      <HelpLink className={link} />
      <Write />
      <Link to="/privacy" className={link}>
        {t.privacy.title}
      </Link>
      <a href="/licenses.txt" target="_blank" rel="noopener" className={link}>
        {t.licenses}
      </a>
      <p className="mt-1 text-[13px] text-muted">{t.licensesAlso}</p>
    </Page>
  )
}

export function Privacy() {
  const t = texts[currentLang()]
  return (
    <Page text={t.privacy}>
      <Write />
      <Link to="/about" className={link}>
        {t.about.title}
      </Link>
      <p className="mt-1 text-[13px] text-muted">{t.changed}</p>
    </Page>
  )
}
