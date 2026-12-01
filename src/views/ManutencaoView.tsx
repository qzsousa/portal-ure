import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, Clock, Eye, Inbox, Loader2, Wrench } from 'lucide-react'
import { historicoEquipamento, listarEquipamentosDaFilial, type HistoricoItem } from '@/api/sce'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import { AUTO_REFRESH_MS, useAutoRefresh } from '@/composables/useAutoRefresh'
import { formatDateTime } from '@/utils/format'
import { classeLinhaManutencao } from '@/utils/linhaStatus'
import type { Equipamento } from '@/types'

const PAGE_SIZE = 10
const STATUS_OPCOES = ['Pendente', 'Em andamento', 'Concluído']

export default function ManutencaoView() {
  const reduzirMovimento = useReducedMotion()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [todos, setTodos] = useState<Equipamento[]>([])
  const [filtroStatus, setFiltroStatus] = useState('')
  const [page, setPage] = useState(1)
  const [detalhe, setDetalhe] = useState<Equipamento | null>(null)
  const [historico, setHistorico] = useState<HistoricoItem[]>([])

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true)
    try {
      setTodos(await listarEquipamentosDaFilial())
      setErro('')
    } catch {
      if (!silencioso) setErro('Não foi possível carregar os equipamentos em manutenção.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])
  useAutoRefresh(() => carregar(true), AUTO_REFRESH_MS.normal)

  const emManutencao = useMemo(() => todos.filter((e) => e.status === 'Manutenção' || !!e.statusManutencao), [todos])
  const filtrados = useMemo(
    () => (filtroStatus ? emManutencao.filter((e) => (e.statusManutencao || (e.status === 'Manutenção' ? 'Manutenção' : '')) === filtroStatus) : emManutencao),
    [emManutencao, filtroStatus],
  )
  const pagina = filtrados.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const kpis = {
    emManutencao: todos.filter((e) => e.status === 'Manutenção').length,
    pendente: emManutencao.filter((e) => e.statusManutencao === 'Pendente').length,
    andamento: emManutencao.filter((e) => e.statusManutencao === 'Em andamento').length,
    concluido: emManutencao.filter((e) => e.statusManutencao === 'Concluído').length,
  }

  async function abrirDetalhe(item: Equipamento) {
    setDetalhe(item)
    setHistorico([])
    setHistorico(await historicoEquipamento(item.id).catch(() => []))
  }

  const cartoes = [
    { rotulo: 'Equipamentos em manutenção', valor: kpis.emManutencao, tom: 'yellow' as const, icone: Wrench, status: '' },
    { rotulo: 'Pendente', valor: kpis.pendente, tom: 'red' as const, icone: Clock, status: 'Pendente' },
    { rotulo: 'Em atendimento', valor: kpis.andamento, tom: 'blue' as const, icone: Loader2, status: 'Em andamento' },
    { rotulo: 'Concluídos', valor: kpis.concluido, tom: 'green' as const, icone: CheckCircle2, status: 'Concluído' },
  ]

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header>
          <span className="eyebrow"><Wrench className="h-3.5 w-3.5" /> Inventário</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Manutenção</h1>
          <p className="mt-1 text-sm text-ink-soft">Equipamentos em manutenção e o andamento de cada serviço.</p>
        </header>
      </Reveal>

      {erro && <div className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{erro}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cartoes.map((c, i) => {
          const ativo = !!c.status && filtroStatus === c.status
          return (
            <motion.button
              key={c.rotulo}
              type="button"
              aria-pressed={ativo}
              disabled={!c.status}
              onClick={() => { setFiltroStatus(ativo ? '' : c.status); setPage(1) }}
              initial={reduzirMovimento ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: i * 0.05 }}
              className={`rounded-[22px] text-left disabled:cursor-default ${ativo ? 'ring-2 ring-accent/70' : ''}`}
            >
              <StatCard label={c.rotulo} value={carregando ? '…' : c.valor} tone={c.tom}><c.icone className="h-5 w-5" /></StatCard>
            </motion.button>
          )
        })}
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-3">
        <label htmlFor="filtro-man" className="text-sm font-semibold text-ink-soft">Status:</label>
        <select id="filtro-man" value={filtroStatus} onChange={(e) => { setFiltroStatus(e.target.value); setPage(1) }} className="input w-auto">
          <option value="">Todos</option>
          {STATUS_OPCOES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <section className="card overflow-hidden">
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[860px]">
            <thead>
              <tr><th>Data</th><th>Equipamento</th><th>Patrimônio</th><th>Unidade escolar</th><th>Descrição</th><th>Status</th><th className="text-right">Ações</th></tr>
            </thead>
            <tbody>
              {carregando && Array.from({ length: 5 }).map((_, i) => <tr key={`sk-${i}`}><td colSpan={7}><div className="skeleton h-6" /></td></tr>)}
              {!carregando && pagina.length === 0 && (
                <tr><td colSpan={7}>
                  <div className="flex flex-col items-center gap-2 py-12 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Inbox className="h-6 w-6" /></span>
                    <p className="font-bold text-ink">Nenhum equipamento em manutenção.</p>
                  </div>
                </td></tr>
              )}
              {!carregando && pagina.map((item) => (
                <tr key={item.id} className={classeLinhaManutencao(item.statusManutencao)}>
                  <td className="whitespace-nowrap">{formatDateTime(item.dataUltimaAtualizacao)}</td>
                  <td>
                    <strong className="block text-ink">{item.modelo}</strong>
                    <span className="text-[11px] text-ink-faint">{item.categoria} · {item.marca}</span>
                  </td>
                  <td className="font-mono text-[12.5px]">{item.patrimonio || '—'}</td>
                  <td className="text-ink">{item.unidade}</td>
                  <td className="max-w-[260px] truncate" title={item.descricaoQuebrado || undefined}>{item.descricaoQuebrado || '—'}</td>
                  <td><StatusPill status={item.statusManutencao || 'Manutenção'} /></td>
                  <td className="text-right">
                    <button type="button" onClick={() => void abrirDetalhe(item)} className="icon-button h-8 min-h-0 w-8" title="Ver detalhes e histórico" aria-label={`Ver detalhes de ${item.modelo}`}><Eye className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3">
          <PaginationBar page={page} pageSize={PAGE_SIZE} total={filtrados.length} onChange={setPage} />
        </div>
      </section>

      <BaseModal titulo={detalhe ? `${detalhe.modelo} — ${detalhe.unidade}` : 'Detalhes'} aberto={!!detalhe} fechar={() => setDetalhe(null)} largura="max-w-xl">
        {detalhe && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-3">
              {([
                ['Patrimônio', detalhe.patrimonio], ['Nº de série', detalhe.numeroSerie],
                ['Status manutenção', detalhe.statusManutencao], ['Chamado vinculado', detalhe.numeroChamadoManutencao],
              ] as Array<[string, string | null | undefined]>).map(([dt, dd]) => (
                <div key={dt}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{dt}</dt>
                  <dd className="mt-0.5 text-ink">{dd || '—'}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h4 className="mb-2 font-bold text-ink">Histórico de alterações</h4>
              {historico.length === 0 ? <p className="text-ink-faint">Nenhuma alteração registrada.</p> : (
                <ol className="space-y-2.5 border-l border-line pl-4">
                  {historico.map((h, i) => (
                    <li key={i}>
                      <p className="text-ink"><strong>{h.campo}</strong>: <span className="text-ink-faint">{h.valor_antigo || '—'}</span> → <span className="font-semibold">{h.valor_novo || '—'}</span></p>
                      <small className="text-ink-faint">{h.autor} · {formatDateTime(h.data)}</small>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </BaseModal>
    </div>
  )
}
