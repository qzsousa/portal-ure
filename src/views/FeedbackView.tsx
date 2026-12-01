import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, Heart, Lightbulb, MessageSquareQuote, Star } from 'lucide-react'
import { getFeedbackStats, listarAvaliacoes, listarFeedbacks, type AvaliacaoItem, type FeedbackItem, type FeedbackStats, type TipoFeedback } from '@/api/feedback'
import { Reveal } from '@/components/motion/Reveal'
import DonutCard from '@/components/ui/DonutCard'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import { AUTO_REFRESH_MS, useAutoRefresh } from '@/composables/useAutoRefresh'
import { useUiStore } from '@/stores/ui'

const PAGE_SIZE = 10
const CORES_NOTAS: Record<string, string> = { 'Nota 1': '#dc2626', 'Nota 2': '#f59e0b', 'Nota 3': '#eab308', 'Nota 4': '#2563eb', 'Nota 5': '#16a34a' }
const corDaNota = (n: number) => CORES_NOTAS[`Nota ${n}`] || '#94a3b8'

function formatarData(ts: string | null | undefined) {
  if (!ts) return '—'
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function Estrelas({ nota }: { nota: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${nota} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="h-3 w-3" fill={i <= nota ? corDaNota(nota) : 'none'} color={i <= nota ? corDaNota(nota) : '#cbd5e1'} />)}
    </span>
  )
}

export default function FeedbackView() {
  const ui = useUiStore()
  const [stats, setStats] = useState<FeedbackStats | null>(null)
  const [fb, setFb] = useState({ loading: true, erro: '', items: [] as FeedbackItem[], total: 0 })
  const [pageFb, setPageFb] = useState(1)
  const [filtroTipo, setFiltroTipo] = useState<'' | TipoFeedback>('')
  const [aval, setAval] = useState({ loading: true, erro: '', items: [] as AvaliacaoItem[], total: 0 })
  const [pageAval, setPageAval] = useState(1)
  const [filtroNota, setFiltroNota] = useState<'' | number>('')
  const [somenteComentarios, setSomenteComentarios] = useState(true)

  const carregarFb = useCallback(async (silencioso = false) => {
    if (!silencioso) setFb((s) => ({ ...s, loading: true }))
    try {
      const r = await listarFeedbacks({ tipo: filtroTipo || undefined, page: pageFb, limit: PAGE_SIZE })
      setFb({ loading: false, erro: '', items: r.data, total: r.meta.total })
    } catch {
      setFb((s) => ({ ...s, loading: false, erro: silencioso ? s.erro : 'Não foi possível carregar os feedbacks.' }))
    }
  }, [filtroTipo, pageFb])

  const carregarAval = useCallback(async (silencioso = false) => {
    if (!silencioso) setAval((s) => ({ ...s, loading: true }))
    try {
      const r = await listarAvaliacoes({ nota: filtroNota === '' ? undefined : filtroNota, somenteComentarios, page: pageAval, limit: PAGE_SIZE })
      setAval({ loading: false, erro: '', items: r.data, total: r.meta.total })
    } catch {
      setAval((s) => ({ ...s, loading: false, erro: silencioso ? s.erro : 'Não foi possível carregar as avaliações.' }))
    }
  }, [filtroNota, somenteComentarios, pageAval])

  const carregarStats = useCallback(async (silencioso = false) => {
    try {
      setStats(await getFeedbackStats())
    } catch {
      if (!silencioso) { setStats(null); ui.error('Não foi possível carregar os indicadores de avaliação.') }
    }
  }, [])

  useEffect(() => { void carregarFb() }, [carregarFb])
  useEffect(() => { void carregarAval() }, [carregarAval])
  useEffect(() => { void carregarStats() }, [carregarStats])
  useAutoRefresh(async () => { await Promise.all([carregarFb(true), carregarStats(true), carregarAval(true)]) }, AUTO_REFRESH_MS.normal)

  const porNota = stats?.avaliacoes.porNota || {}
  const fatias = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`Nota ${n}`, porNota[String(n)] || 0]))
  const media = typeof stats?.avaliacoes.media === 'number' ? `${stats.avaliacoes.media.toFixed(1)}/5` : '—'

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header>
          <span className="eyebrow"><Star className="h-3.5 w-3.5" /> Satisfação</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Elogios e avaliações</h1>
          <p className="mt-1 text-sm text-ink-soft">Como as escolas avaliam o atendimento e o que enviam para a caixa de retorno.</p>
        </header>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Média de avaliação" value={media} tone="yellow"><Star className="h-5 w-5" /></StatCard>
        <StatCard label="Avaliações recebidas" value={stats?.avaliacoes.total ?? '—'} tone="slate"><ClipboardList className="h-5 w-5" /></StatCard>
        <StatCard label="Elogios" value={stats?.feedback.elogios ?? '—'} tone="green"><Heart className="h-5 w-5" /></StatCard>
        <StatCard label="Sugestões" value={stats?.feedback.sugestoes ?? '—'} tone="blue"><Lightbulb className="h-5 w-5" /></StatCard>
      </div>

      {stats && <div className="max-w-xl"><DonutCard titulo="Distribuição das notas" fatias={fatias} cores={CORES_NOTAS} /></div>}

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 font-bold text-ink"><MessageSquareQuote className="h-4 w-4" /> Avaliações do atendimento</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" checked={somenteComentarios} onChange={(e) => { setSomenteComentarios(e.target.checked); setPageAval(1) }} className="h-4 w-4 accent-[#F5B921]" />
              Somente com comentário
            </label>
            <select value={filtroNota} onChange={(e) => { setFiltroNota(e.target.value === '' ? '' : Number(e.target.value)); setPageAval(1) }} className="input w-auto" aria-label="Filtrar por nota">
              <option value="">Todas as notas</option>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} estrela{n > 1 ? 's' : ''}</option>)}
            </select>
          </div>
        </div>
        {aval.erro && <p className="px-4 pb-3 text-sm text-crit-text">{aval.erro}</p>}
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <thead><tr><th>Nota</th><th>Comentário da escola</th><th>Chamado</th><th>Unidade</th><th>Atendente</th><th>Data</th></tr></thead>
            <tbody>
              {aval.loading && <tr><td colSpan={6}><div className="skeleton h-6" /></td></tr>}
              {!aval.loading && aval.items.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-ink-faint">Nenhuma avaliação encontrada com esses filtros.</td></tr>}
              {!aval.loading && aval.items.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">
                    <span className="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold text-white" style={{ background: corDaNota(a.nota) }}>{a.nota}</span>
                    <Estrelas nota={a.nota} />
                  </td>
                  <td className="max-w-[340px]">{a.comentario ? <span className="text-ink">{a.comentario}</span> : <em className="text-ink-faint">Sem comentário</em>}</td>
                  <td className="whitespace-nowrap"><strong className="block text-ink">#{a.protocolo}</strong><span className="text-[11px] text-ink-faint">{a.tipo}</span></td>
                  <td>{a.unidade}</td>
                  <td>{a.tecnico || '—'}</td>
                  <td className="whitespace-nowrap">{formatarData(a.criadoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3"><PaginationBar page={pageAval} pageSize={PAGE_SIZE} total={aval.total} onChange={setPageAval} /></div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-4">
          <h2 className="font-bold text-ink">Elogios e sugestões</h2>
          <select value={filtroTipo} onChange={(e) => { setFiltroTipo(e.target.value as '' | TipoFeedback); setPageFb(1) }} className="input w-auto" aria-label="Filtrar por tipo">
            <option value="">Todos</option><option value="ELOGIO">Elogios</option><option value="SUGESTAO">Sugestões</option>
          </select>
        </div>
        {fb.erro && <p className="px-4 pb-3 text-sm text-crit-text">{fb.erro}</p>}
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead><tr><th>Tipo</th><th>Nome</th><th>Unidade</th><th>Mensagem</th><th>Data</th></tr></thead>
            <tbody>
              {fb.loading && <tr><td colSpan={5}><div className="skeleton h-6" /></td></tr>}
              {!fb.loading && fb.items.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-ink-faint">Nenhum registro encontrado.</td></tr>}
              {!fb.loading && fb.items.map((f) => (
                <tr key={f.id}>
                  <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${f.tipo === 'ELOGIO' ? 'bg-good/15 text-good' : 'bg-blue-soft text-blue'}`}>{f.tipo === 'ELOGIO' ? 'Elogio' : 'Sugestão'}</span></td>
                  <td>{f.nome || '—'}</td>
                  <td>{f.unidade || '—'}</td>
                  <td className="max-w-[380px] whitespace-pre-wrap text-ink">{f.mensagem}</td>
                  <td className="whitespace-nowrap">{formatarData(f.criadoEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3"><PaginationBar page={pageFb} pageSize={PAGE_SIZE} total={fb.total} onChange={setPageFb} /></div>
      </section>
    </div>
  )
}
