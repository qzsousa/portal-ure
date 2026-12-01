import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, RefreshCw } from 'lucide-react'
import { getDashboardMatriz, type DashboardMatriz } from '@/api/publico'
import { rotuloStatusChamado } from '@/api/chamados'
import { Reveal } from '@/components/motion/Reveal'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import PublicoLayout from '@/components/publico/PublicoLayout'
import BarChartCard from '@/components/publico/BarChartCard'
import DonutCard from '@/components/ui/DonutCard'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'

const CORES_STATUS: Record<string, string> = {
  Aberto: '#dc2626', Encaminhado: '#d97706', 'Em atendimento': '#2563eb', 'Aguardando resposta': '#9333ea', 'Aguardando conferência': '#7c3aed', 'Concluído': '#16a34a',
}
const CORES_URGENCIA: Record<string, string> = {
  Alta: '#dc2626', Média: '#d97706', Baixa: '#16a34a',
}

function formatarData(ts: string) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
function truncar(t: string, max: number) { return t && t.length > max ? t.slice(0, max) + '…' : (t ?? '') }

export default function DashboardPublicoView() {
  const [dados, setDados] = useState<DashboardMatriz | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [atualizadoEm, setAtualizadoEm] = useState('')

  const carregar = async (silencioso = false) => {
    if (!silencioso) { setCarregando(true); setErro('') }
    try {
      const d = await getDashboardMatriz()
      setDados(d)
      setAtualizadoEm(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    } catch {
      if (!silencioso) setErro('Não foi possível carregar o painel.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => { carregar(false) }, [])
  useAutoRefresh(() => carregar(true), AUTO_REFRESH_MS.rapido, true)

  const porStatusRotulado = useMemo(() => {
    const r: Record<string, number> = {}
    if (dados) for (const k in dados.graficos.porStatus) r[rotuloStatusChamado(k)] = dados.graficos.porStatus[k]
    return r
  }, [dados])
  const porUrgencia = useMemo(() => dados?.graficos.porUrgencia ?? {}, [dados])
  const resolvidosPorTecnico = useMemo(() => {
    const entries = Object.entries(dados?.graficos.resolvidosPorTecnico ?? {}).sort((a, b) => b[1] - a[1])
    return { labels: entries.map(([k]) => k), series: [{ label: 'Resolvidos', data: entries.map(([, v]) => v), cor: '#16a34a' }] }
  }, [dados])
  const ultimos = useMemo(() => (dados?.chamados ?? []).slice(0, 10), [dados])

  return (
    <PublicoLayout wide>
      <Reveal>
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-ink-primary">Painel geral de chamados</h1>
            <p className="text-ink-muted mt-1">Visão geral da rede de escolas</p>
          </div>
          <div className="flex items-center gap-3">
            {atualizadoEm && <span className="text-xs text-ink-muted">Atualizado às {atualizadoEm}</span>}
            <button onClick={() => carregar(false)} className="btn-ghost" disabled={carregando}>
              <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} /> Atualizar
            </button>
          </div>
        </div>
      </Reveal>

      {erro && (
        <div className="card p-6 text-center mb-6">
          <p className="text-red mb-3">{erro}</p>
          <button onClick={() => carregar(false)} className="btn-primary">Tentar novamente</button>
        </div>
      )}

      {!erro && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            <StatCard label="Total" value={dados?.kpis.total ?? '—'} tone="slate" />
            <StatCard label="Abertos" value={dados?.kpis.abertos ?? '—'} tone="red" />
            <StatCard label="Em andamento" value={dados?.kpis.andamento ?? '—'} tone="blue" />
            <StatCard label="Aguardando escola" value={dados?.kpis.comunicado ?? '—'} tone="purple" />
            <StatCard label="Resolvidos" value={dados?.kpis.resolvidos ?? '—'} tone="green" />
            <StatCard label="Alta prioridade" value={dados?.kpis.altaPrioridade ?? '—'} tone="yellow" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <DonutCard titulo="Por status" fatias={porStatusRotulado} cores={CORES_STATUS} centerLabel={String(dados?.kpis.total ?? '')} />
            <DonutCard titulo="Por urgência" fatias={porUrgencia} cores={CORES_URGENCIA} />
            <BarChartCard titulo="Resolvidos por técnico" labels={resolvidosPorTecnico.labels} series={resolvidosPorTecnico.series} horizontal />
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="font-semibold text-ink-primary">Últimos chamados</h2>
              <Link to="/chamado/novo" className="text-sm text-blue hover:underline">Abrir um chamado</Link>
            </div>
            {carregando && !dados && (
              <div className="flex items-center justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>
            )}
            {!carregando && ultimos.length === 0 && (
              <div className="p-10 text-center text-ink-muted">Nenhum chamado.</div>
            )}
            {ultimos.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted text-ink-secondary">
                    <tr>
                      <th className="text-left p-3">Protocolo</th>
                      <th className="text-left p-3">Urgência</th>
                      <th className="text-left p-3">Unidade</th>
                      <th className="text-left p-3">Tipo</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-left p-3">Aberto em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ultimos.map((c) => (
                      <tr key={c.id ?? c.protocolo} className="border-t border-border hover:bg-surface-muted/50">
                        <td className="p-3 font-mono text-xs">{c.protocolo}</td>
                        <td className="p-3">{truncar(c.urgencia, 12)}</td>
                        <td className="p-3">{truncar(c.unidade ?? '', 28)}</td>
                        <td className="p-3">{truncar(c.tipo ?? '', 34)}</td>
                        <td className="p-3"><StatusPill status={rotuloStatusChamado(c.status)} /></td>
                        <td className="p-3 text-ink-muted">{formatarData(c.timestamp ?? '')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </PublicoLayout>
  )
}
