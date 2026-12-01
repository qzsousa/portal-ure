import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, ClipboardList, Clock, Hourglass, RefreshCw, Star } from 'lucide-react'
import { rotuloStatusChamado } from '@/api/chamados'
import { getDashboardMatriz, type DashboardMatriz } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import BarChartCard from '@/components/publico/BarChartCard'
import PublicoLayout from '@/components/publico/PublicoLayout'
import DonutCard from '@/components/ui/DonutCard'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'

const STATUS_ORDEM = ['ABERTO', 'ENCAMINHADO', 'ANDAMENTO', 'COMUNICADO', 'AGUARDANDO_CONFERENCIA', 'RESOLVIDO'] as const
const CORES_STATUS_COD: Record<string, string> = { ABERTO: '#dc2626', ENCAMINHADO: '#d97706', ANDAMENTO: '#2563eb', COMUNICADO: '#9333ea', AGUARDANDO_CONFERENCIA: '#7c3aed', RESOLVIDO: '#16a34a' }
const CORES_STATUS_ROTULO: Record<string, string> = { Aberto: '#dc2626', Encaminhado: '#d97706', 'Em atendimento': '#2563eb', 'Aguardando resposta': '#9333ea', 'Aguardando conferência': '#7c3aed', 'Concluído': '#16a34a' }

const truncar = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1)}…` : t)

function formatarData(ts: string) {
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? '—' : `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

export default function DashboardDirigenteView() {
  const [dados, setDados] = useState<DashboardMatriz | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [atualizadoEm, setAtualizadoEm] = useState('')

  async function carregar() {
    setCarregando(true)
    setErro('')
    try {
      setDados(await getDashboardMatriz())
      setAtualizadoEm(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    } catch {
      setErro('Não foi possível carregar os dados do painel. Verifique sua conexão e tente novamente.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => { void carregar() }, [])

  const kpis = dados?.kpis
  const emAtendimento = kpis ? kpis.andamento + kpis.comunicado + kpis.aguardandoConferencia : 0
  const taxa = kpis && kpis.total > 0 ? Math.round((kpis.resolvidos / kpis.total) * 100) : 0
  const totalAval = dados?.avaliacoes?.total ?? 0
  const nota = typeof dados?.avaliacoes?.media === 'number' ? `${dados.avaliacoes.media.toFixed(1).replace('.', ',')}/5` : '—'

  const graficos = useMemo(() => {
    const chamados = dados?.chamados || []
    const porTipo = new Map<string, Record<string, number>>()
    const porUnidade = new Map<string, number>()
    const porTecnico = new Map<string, number>()
    for (const c of chamados) {
      const linha = porTipo.get(c.tipo || 'Outros') ?? Object.fromEntries(STATUS_ORDEM.map((s) => [s, 0]))
      linha[c.status] = (linha[c.status] || 0) + 1
      porTipo.set(c.tipo || 'Outros', linha)
      porUnidade.set(c.unidade, (porUnidade.get(c.unidade) || 0) + 1)
      const tecnico = (c.responsavel || '').trim()
      if (c.status === 'RESOLVIDO' && tecnico) porTecnico.set(tecnico, (porTecnico.get(tecnico) || 0) + 1)
    }
    const topTipos = [...porTipo.entries()].map(([tipo, cont]) => ({ tipo, cont, total: Object.values(cont).reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total).slice(0, 6)
    const topUnidades = [...porUnidade.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    const fonteTecnicos = porTecnico.size ? porTecnico : new Map(Object.entries(dados?.graficos.resolvidosPorTecnico || {}))
    const topTecnicos = [...fonteTecnicos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
    const situacao: Record<string, number> = {}
    for (const [status, qtd] of Object.entries(dados?.graficos.porStatus || {})) {
      const rotulo = rotuloStatusChamado(status)
      situacao[rotulo] = (situacao[rotulo] || 0) + qtd
    }
    return {
      categoria: { labels: topTipos.map((t) => truncar(t.tipo, 30)), series: STATUS_ORDEM.map((s) => ({ label: rotuloStatusChamado(s), data: topTipos.map((t) => t.cont[s] || 0), cor: CORES_STATUS_COD[s] })) },
      unidade: { labels: topUnidades.map(([u]) => truncar(u, 32)), series: [{ label: 'Chamados', data: topUnidades.map(([, n]) => n), cor: '#081a33' }] },
      tecnico: { labels: topTecnicos.map(([t]) => t), series: [{ label: 'Resolvidos', data: topTecnicos.map(([, n]) => n), cor: '#2563eb' }] },
      situacao,
      ultimos: chamados.slice(0, 5),
    }
  }, [dados])

  return (
    <PublicoLayout wide>
      <div className="space-y-5">
        <Reveal>
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="eyebrow">Unidade Regional de Ensino — Leste 3</span>
              <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Painel do Setor</h1>
              <p className="mt-1 text-sm text-ink-soft">Resumo geral dos chamados de tecnologia.{atualizadoEm && ` Atualizado às ${atualizadoEm}.`}</p>
            </div>
            <button type="button" disabled={carregando} onClick={() => void carregar()} className="btn btn-outline"><RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} /> Atualizar</button>
          </header>
        </Reveal>

        {erro ? (
          <div role="alert" className="card flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-crit-text">{erro}</p>
            <button type="button" onClick={() => void carregar()} className="btn btn-primary">Tentar novamente</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <StatCard label="Total de chamados" value={kpis?.total ?? '—'} tone="slate" detail="todos os registros"><ClipboardList className="h-5 w-5" /></StatCard>
              <StatCard label="Aguardando atendimento" value={kpis?.abertos ?? '—'} tone="yellow" detail="chamados em aberto"><Hourglass className="h-5 w-5" /></StatCard>
              <StatCard label="Em atendimento" value={emAtendimento} tone="blue" detail="andamento + aguardando"><Clock className="h-5 w-5" /></StatCard>
              <StatCard label="Taxa de resolução" value={`${taxa}%`} tone="green" detail={`${kpis?.resolvidos ?? 0} chamados resolvidos`}><CheckCircle2 className="h-5 w-5" /></StatCard>
              <StatCard label="Nota de atendimento" value={nota} tone="purple" detail={totalAval === 1 ? '1 chamado avaliado' : `${totalAval} chamados avaliados`}><Star className="h-5 w-5" /></StatCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <BarChartCard titulo="Chamados por categoria" sub="Distribuição por categoria e situação" empilhado labels={graficos.categoria.labels} series={graficos.categoria.series} />
              <DonutCard titulo="Situação geral" fatias={graficos.situacao} cores={CORES_STATUS_ROTULO} centerLabel="chamados" />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <BarChartCard titulo="Chamados por unidade" sub="Unidades com mais chamados" horizontal labels={graficos.unidade.labels} series={graficos.unidade.series} />
              <BarChartCard titulo="Resolvidos por técnico" sub="Chamados concluídos por cada técnico" horizontal labels={graficos.tecnico.labels} series={graficos.tecnico.series} />
            </div>

            <section className="card space-y-3 p-5">
              <h2 className="font-bold text-ink">Últimos chamados recebidos</h2>
              {graficos.ultimos.length === 0 && !carregando ? <p className="text-sm text-ink-faint">Nenhum chamado registrado até o momento.</p> : (
                <ul className="divide-y divide-line">
                  {graficos.ultimos.map((c) => (
                    <li key={c.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="rounded-lg bg-blue-soft px-2 py-1 font-mono text-[11px] font-bold text-blue">{c.protocolo}</span>
                        <div><p className="text-sm font-semibold text-ink">{c.unidade}</p><p className="text-xs text-ink-soft">{c.tipo}</p></div>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusPill status={rotuloStatusChamado(c.status)} />
                        <span className="text-xs text-ink-faint">{formatarData(c.timestamp)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </PublicoLayout>
  )
}
