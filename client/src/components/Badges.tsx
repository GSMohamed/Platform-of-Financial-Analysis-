import { t as i18nT, useI18n } from '../i18n'

export function VarianceBadge({ status }: { status: string }) {
  const { lang } = useI18n()
  const cls = status === 'favorable' ? 'ok' : status === 'unfavorable' ? 'bad' : 'neutral'
  const key = status === 'favorable' ? 'favorable' : status === 'unfavorable' ? 'unfavorable' : 'neutral'
  return <span className={`badge ${cls}`}>{i18nT(key, lang)}</span>
}

export function StatusBadge({ ok, okText, badText }: { ok: boolean; okText?: string; badText?: string }) {
  const { lang } = useI18n()
  return (
    <span className={`badge ${ok ? 'ok' : 'bad'}`}>
      {ok ? okText || i18nT('active', lang) : badText || i18nT('inactive', lang)}
    </span>
  )
}

export function RoleBadge({ role }: { role: string }) {
  const { lang } = useI18n()
  const cls = role === 'manager' ? 'gold' : role === 'analyst' ? 'blue' : 'neutral'
  return <span className={`badge ${cls}`}>{i18nT(role, lang)}</span>
}
