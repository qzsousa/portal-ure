import type { VisitaWifiApi } from '@/api/wifi'

const TOM: Record<string, string> = {
  ok: 'bg-good/15 text-good',
  warn: 'bg-accent/20 text-accent-text',
  bad: 'bg-crit-soft text-crit-text',
  info: 'bg-blue-soft text-blue',
}

export function Selo({ tom, children }: { tom: 'ok' | 'warn' | 'bad' | 'info'; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${TOM[tom]}`}>{children}</span>
}

export const tomStatusAp = (s: string) => (s === 'ON' ? 'ok' : s === 'OFF' ? 'warn' : 'bad') as 'ok' | 'warn' | 'bad'
export const tomInfra = (i: string) => (i === 'SIM' ? 'ok' : i === 'PARCIAL' ? 'warn' : 'bad') as 'ok' | 'warn' | 'bad'
export const rotuloInfra = (i: string) => (i === 'SIM' ? 'Com infra' : i === 'PARCIAL' ? 'Parcial' : 'Sem infra')

export function formatarDataVisita(d: string | null | undefined) {
  if (!d) return ''
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? String(d) : dt.toLocaleDateString('pt-BR')
}

export default function DetalheVisitaWifi({ visita }: { visita: VisitaWifiApi }) {
  const dados: Array<[string, string | number]> = [
    ['Data', formatarDataVisita(visita.dataVisita)],
    ['Técnico', visita.tecnico],
    ['Salas', visita.salasTotal],
    ['Sem AP', visita.salasSemAp],
    ['APs', visita.totalAps],
    ['Rack', visita.rackCond || '—'],
  ]
  return (
    <div className="space-y-5 text-sm">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {dados.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl bg-[var(--campo-bg)] p-2.5">
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-faint">{rotulo}</dt>
            <dd className="mt-0.5 font-bold text-ink">{valor}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h3 className="mb-2 font-bold text-ink">Access Points instalados</h3>
        {!visita.aps?.length ? <p className="text-ink-faint">Nenhum AP registrado.</p> : (
          <ul className="space-y-2">
            {visita.aps.map((a) => (
              <li key={a.id} className="rounded-xl border border-[var(--card-borda)] p-2.5">
                <div className="flex items-center justify-between gap-2"><strong className="text-ink">{a.numero}</strong><Selo tom={tomStatusAp(a.status)}>{a.status}</Selo></div>
                <p className="text-xs text-ink-soft">{a.local}{a.bloco ? ` · ${a.bloco}` : ''}</p>
                {a.obs && <p className="mt-1 text-xs italic text-ink-faint">{a.obs}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-bold text-ink">Salas sem AP</h3>
        {!visita.salasSem?.length ? <p className="text-ink-faint">Nenhuma sala registrada.</p> : (
          <ul className="space-y-2">
            {visita.salasSem.map((s) => (
              <li key={s.id} className="rounded-xl border border-[var(--card-borda)] p-2.5">
                <div className="flex items-center justify-between gap-2"><strong className="text-ink">{s.sala}</strong><Selo tom={tomInfra(s.infra)}>{rotuloInfra(s.infra)}</Selo></div>
                {s.tipo && <p className="text-xs text-ink-soft">{s.tipo}{s.bloco ? ` · ${s.bloco}` : ''}</p>}
                {!!s.falta?.length && <p className="text-xs text-ink-soft">Falta: {s.falta.join(', ')}</p>}
                {s.obs && <p className="mt-1 text-xs italic text-ink-faint">{s.obs}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {visita.obs && (
        <div className="rounded-xl bg-[var(--campo-bg)] p-3">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-faint">Observações</span>
          <p className="mt-1 whitespace-pre-wrap text-ink">{visita.obs}</p>
        </div>
      )}
    </div>
  )
}
