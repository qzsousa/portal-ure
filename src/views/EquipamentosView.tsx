import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle, ArrowLeftRight, CheckCircle2, ChevronDown, ChevronUp, CornerUpLeft, Download, Eye, FileText, Inbox,
  Loader2, Monitor, Pencil, Plus, Printer, RefreshCw, School, Search, Trash2, Wrench, X,
} from 'lucide-react'
import { atualizarEquipamento, exportarCsv, exportarPdf, historicoEquipamento, listarEquipamentosGlobal, removerEquipamento, type HistoricoItem } from '@/api/sce'
import EquipamentoFormModal from '@/components/equipamentos/EquipamentoFormModal'
import GraficoCategorias from '@/components/equipamentos/GraficoCategorias'
import ManutencaoModal from '@/components/equipamentos/ManutencaoModal'
import MovimentacaoModal from '@/components/equipamentos/MovimentacaoModal'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import { AUTO_REFRESH_MS, useAutoRefresh } from '@/composables/useAutoRefresh'
import { useEquipamentos, type EquipFiltros, type OrdemEquipamento } from '@/composables/useEquipamentos'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDate, formatDateTime } from '@/utils/format'
import { classeLinhaStatus } from '@/utils/linhaStatus'
import type { Equipamento } from '@/types'
import { iconeCategoria } from '@/utils/iconeCategoria'

function IconeCategoria({ categoria }: { categoria: string }) {
  const Icone = iconeCategoria(categoria)
  return (
    <span title={categoria} aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-blue-soft text-blue">
      <Icone className="h-[18px] w-[18px]" />
    </span>
  )
}

const STATUS_CONHECIDOS = ['Disponível', 'Manutenção', 'Quebrado', 'Extraviado', 'Emprestado', 'Inservível', 'Em verificação']
const STATUS_LOTE = ['Disponível', 'Manutenção', 'Quebrado', 'Extraviado']
const OPCOES_PAGINA = [10, 25, 50, 100]
const CHAVES_URL: Array<keyof EquipFiltros> = ['busca', 'status', 'unidade', 'categoria', 'marca', 'modelo']

function semAcentos(v: string) {
  return v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function normalizarStatus(valor: string | null) {
  if (!valor) return ''
  return STATUS_CONHECIDOS.find((s) => semAcentos(s) === semAcentos(valor)) ?? valor
}

function CabecalhoOrdenavel({ rotulo, coluna, ordem, direcao, alternar }: { rotulo: string; coluna: OrdemEquipamento; ordem: OrdemEquipamento; direcao: 'asc' | 'desc'; alternar: (c: OrdemEquipamento) => void }) {
  const ativo = ordem === coluna
  return (
    <th aria-sort={ativo ? (direcao === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => alternar(coluna)} className={`inline-flex min-h-0 items-center gap-1 uppercase tracking-[0.08em] transition-colors ${ativo ? 'text-accent-text' : 'hover:text-ink'}`}>
        {rotulo}
        {ativo ? (direcao === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />) : <ChevronDown className="h-3.5 w-3.5 opacity-25" />}
      </button>
    </th>
  )
}

export default function EquipamentosView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const [params, setParams] = useSearchParams()
  const eq = useEquipamentos({
    pageSize: 10,
    filtros: Object.fromEntries(CHAVES_URL.map((k) => [k, k === 'status' ? normalizarStatus(params.get(k)) : params.get(k) ?? ''])),
  })

  const nivel = auth.user?.nivel || ''
  const somenteLeitura = auth.somenteLeituraEquipamentos
  const podeGerenciar = !somenteLeitura && ['ADMIN', 'GESTOR'].includes(nivel)
  const podeMovimentar = podeGerenciar
  const ehGestor = nivel === 'GESTOR'
  const irmaDoGrupo = (() => {
    const g = auth.user?.grupo
    if (!g || !g.includes('/')) return ''
    const partes = g.split('/').map((s) => s.trim()).filter(Boolean)
    if (partes.length < 2) return ''
    return auth.user?.papelUnidade === 'FILHA' ? partes[0] : partes.slice(1).join(' / ')
  })()

  const [busca, setBusca] = useState(eq.filtros.busca)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [statusLote, setStatusLote] = useState('')
  const [aplicandoLote, setAplicandoLote] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const [impressoEm, setImpressoEm] = useState('')
  const [categoriaAberta, setCategoriaAberta] = useState<string | null>(null)
  const [form, setForm] = useState<{ aberto: boolean; item: Equipamento | null }>({ aberto: false, item: null })
  const [detalhe, setDetalhe] = useState<Equipamento | null>(null)
  const [historico, setHistorico] = useState<HistoricoItem[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)
  const [movimentacao, setMovimentacao] = useState<{ aberto: boolean; modo: 'emprestar' | 'devolver'; itens: Equipamento[] }>({ aberto: false, modo: 'emprestar', itens: [] })
  const [manutencao, setManutencao] = useState<Equipamento | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { if (busca !== eq.filtros.busca) { setSelecionados(new Set()); eq.aplicarFiltros({ busca }) } }, 400)
    return () => clearTimeout(t)
  }, [busca])

  useEffect(() => {
    setParams((atual) => {
      const p = new URLSearchParams(atual)
      for (const k of CHAVES_URL) { const v = eq.filtros[k]; if (v) p.set(k, v); else p.delete(k) }
      return p
    }, { replace: true })
  }, [eq.filtros])

  useAutoRefresh(async () => { await eq.carregar({ silencioso: true, atualizarCache: true }) }, AUTO_REFRESH_MS.rapido)

  function filtrar(parcial: Partial<EquipFiltros>) {
    setSelecionados(new Set())
    eq.aplicarFiltros(parcial)
  }

  function trocarMarca(marca: string) {
    filtrar({ marca, modelo: '' })
  }

  const idsPagina = eq.items.map((i) => i.id)
  const marcadosPagina = idsPagina.filter((id) => selecionados.has(id))
  const todosMarcados = idsPagina.length > 0 && marcadosPagina.length === idsPagina.length
  const itensSelecionados = eq.items.filter((i) => selecionados.has(i.id))

  function marcarPagina(marcar: boolean) {
    setSelecionados((s) => { const n = new Set(s); idsPagina.forEach((id) => (marcar ? n.add(id) : n.delete(id))); return n })
  }
  function marcarItem(id: string) {
    setSelecionados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  async function recarregar() {
    await eq.recarregarAposMudanca()
  }

  async function atualizar() {
    setAtualizando(true)
    try { await eq.carregar({ atualizarCache: true }) } finally { setAtualizando(false) }
  }

  async function remover(item: Equipamento) {
    if (!window.confirm(`Remover o equipamento ${item.modelo} (${item.patrimonio || 's/ patrimônio'})?`)) return
    try {
      await removerEquipamento(item.id)
      ui.success('Equipamento removido.')
      await recarregar()
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível remover o equipamento.'))
    }
  }

  const equipamentoDaUrl = params.get('equipamento')
  useEffect(() => {
    if (!equipamentoDaUrl) return
    listarEquipamentosGlobal({ id: equipamentoDaUrl, limite: 1 })
      .then((r) => {
        const item = r.data?.find((e) => e.id === equipamentoDaUrl)
        if (item) void abrirDetalhe(item)
        else ui.error('Equipamento não encontrado ou já removido.')
      })
      .catch((e) => ui.error(apiError(e, 'Equipamento não encontrado.')))
      .finally(() => setParams((atual) => { const novo = new URLSearchParams(atual); novo.delete('equipamento'); return novo }, { replace: true }))
  }, [equipamentoDaUrl])

  async function abrirDetalhe(item: Equipamento) {
    setDetalhe(item)
    setHistorico([])
    setCarregandoHistorico(true)
    try { setHistorico(await historicoEquipamento(item.id)) } catch { setHistorico([]) } finally { setCarregandoHistorico(false) }
  }

  async function exportar(tipo: 'csv' | 'pdf') {
    setExportando(true)
    try {
      await (tipo === 'csv' ? exportarCsv() : exportarPdf())
      ui.success(`${tipo.toUpperCase()} exportado com sucesso.`)
    } catch {
      ui.error(`Não foi possível exportar o ${tipo.toUpperCase()}.`)
    } finally {
      setExportando(false)
    }
  }

  function imprimir() {
    setImpressoEm(new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }))
    setTimeout(() => window.print(), 50)
  }

  async function aplicarStatusLote() {
    const itens = itensSelecionados
    if (!statusLote || itens.length === 0) return
    if (!window.confirm(`Alterar o status de ${itens.length} equipamento(s) para "${statusLote}"?`)) return
    setAplicandoLote(true)
    try {
      const resultados = await Promise.allSettled(itens.map((i) => atualizarEquipamento(i.id, { status: statusLote })))
      const ok = resultados.filter((r) => r.status === 'fulfilled').length
      const falhas = resultados.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      if (ok === 0) ui.error(falhas[0] ? apiError(falhas[0].reason, 'Não foi possível alterar o status.') : 'Não foi possível alterar o status.')
      else if (falhas.length) ui.error(`${ok} de ${itens.length} atualizados. ${apiError(falhas[0].reason, 'Falhou.')}`)
      else ui.success(`Status alterado para ${itens.length} equipamento(s).`)
      setStatusLote('')
      setSelecionados(new Set())
      await recarregar()
    } finally {
      setAplicandoLote(false)
    }
  }

  async function excluirSelecionados() {
    const itens = itensSelecionados
    if (!itens.length) return
    const pergunta = itens.length === 1
      ? 'Tem certeza que deseja excluir o equipamento selecionado? Esta ação não pode ser desfeita.'
      : `Tem certeza que deseja excluir ${itens.length} equipamento(s) selecionado(s)? Esta ação não pode ser desfeita.`
    if (!window.confirm(pergunta)) return
    const resultados = await Promise.allSettled(itens.map((i) => removerEquipamento(i.id)))
    const ok = resultados.filter((r) => r.status === 'fulfilled').length
    if (ok > 0) ui.success(`${ok} equipamento(s) excluído(s).`)
    const falhas = resultados.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (falhas.length) {
      const motivo = apiError(falhas[0].reason, 'Falha ao excluir.')
      ui.error(falhas.length === 1 ? motivo : `${falhas.length} não puderam ser excluídos. ${motivo}`)
    }
    setSelecionados(new Set())
    await recarregar()
  }

  const detalheModelos = useMemo(() => {
    if (!categoriaAberta) return []
    const mapa = new Map<string, number>()
    for (const m of eq.porModelo) {
      if (m.categoria !== categoriaAberta) continue
      const rotulo = [m.marca, m.modelo].map((s) => (s || '').trim()).filter(Boolean).join(' ') || 'Sem marca/modelo'
      mapa.set(rotulo, (mapa.get(rotulo) || 0) + m.qtd)
    }
    return [...mapa.entries()].map(([rotulo, qtd]) => ({ rotulo, qtd })).sort((a, b) => b.qtd - a.qtd)
  }, [categoriaAberta, eq.porModelo])

  const statusDisponiveis = Object.keys(eq.porStatusGeral)
  const colunas = somenteLeitura ? 5 : 6
  const emprestados = eq.porStatusGeral['Emprestado'] || 0

  return (
    <div className="space-y-5 pb-28">
      <div className="so-impressao">
        <h2 className="text-lg font-bold">PORTAL URE LESTE 3 — Relação de equipamentos</h2>
        {impressoEm && <p className="text-sm">Gerado em {impressoEm}</p>}
      </div>

      <Reveal>
        <header className="no-print flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow"><Monitor className="h-3.5 w-3.5" /> Inventário</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Equipamentos</h1>
            {eq.isGlobal && <p className="mt-1 text-sm text-ink-soft">Parque de equipamentos de toda a rede.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={atualizando} onClick={() => void atualizar()} className="btn btn-outline" title="Atualizar a lista"><RefreshCw className={`h-4 w-4 ${atualizando ? 'animate-spin' : ''}`} /> Atualizar</button>
            <button type="button" onClick={imprimir} className="btn btn-outline" title="Imprimir a relação"><Printer className="h-4 w-4" /> Imprimir</button>
            <button type="button" disabled={exportando} onClick={() => void exportar('csv')} className="btn btn-outline"><Download className="h-4 w-4" /> CSV</button>
            <button type="button" disabled={exportando} onClick={() => void exportar('pdf')} className="btn btn-outline"><FileText className="h-4 w-4" /> PDF</button>
            {!somenteLeitura && (
              <button type="button" onClick={() => setForm({ aberto: true, item: null })} className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Adicionar equipamento</button>
            )}
          </div>
        </header>
      </Reveal>

      {somenteLeitura && (
        <div className="no-print card flex items-start gap-3 border-blue/30 p-4 text-sm text-ink-soft">
          <Eye className="mt-0.5 h-5 w-5 flex-none text-blue" />
          <span>Equipamentos compartilhados com {irmaDoGrupo || 'a escola principal do grupo'} — sua unidade tem acesso <strong className="text-ink">somente de visualização</strong>. Para cadastrar, alterar ou remover, fale com a escola principal.</span>
        </div>
      )}

      <div className="no-print grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[
          { rotulo: 'Total filtrado', valor: eq.total, tom: 'blue' as const, icone: Monitor, status: '' },
          { rotulo: 'Disponíveis', valor: eq.stats.disponiveis, tom: 'green' as const, icone: CheckCircle2, status: 'Disponível' },
          { rotulo: 'Em manutenção', valor: eq.stats.emManutencao, tom: 'yellow' as const, icone: Wrench, status: 'Manutenção' },
          { rotulo: 'Quebrados', valor: eq.stats.quebrados, tom: 'red' as const, icone: AlertTriangle, status: 'Quebrado' },
          { rotulo: 'Emprestados', valor: emprestados, tom: 'purple' as const, icone: ArrowLeftRight, status: 'Emprestado' },
        ].map((c, i) => {
          const ativo = !!c.status && eq.filtros.status === c.status
          return (
            <motion.button
              key={c.rotulo}
              type="button"
              aria-pressed={ativo}
              onClick={() => filtrar({ status: ativo ? '' : c.status })}
              initial={reduzirMovimento ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className={`rounded-[22px] text-left ${ativo ? 'ring-2 ring-accent/70' : ''}`}
            >
              <StatCard label={c.rotulo} value={eq.loading && !eq.statsCarregadas ? '…' : c.valor} tone={c.tom}><c.icone className="h-5 w-5" /></StatCard>
            </motion.button>
          )
        })}
      </div>

      <Reveal>
        <div className="no-print card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,1fr)]">
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10 pr-9" placeholder="Buscar equipamento, patrimônio, nº de série..." aria-label="Buscar equipamento" />
            {busca && <button type="button" onClick={() => setBusca('')} className="absolute right-2 top-1/2 flex h-7 min-h-0 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-faint hover:bg-[var(--campo-bg)]" aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
          </label>
          <select value={eq.filtros.marca} onChange={(e) => trocarMarca(e.target.value)} className="input" aria-label="Marca">
            <option value="">Marca: Todas</option>
            {eq.marcasOpcoes.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={eq.filtros.modelo} onChange={(e) => filtrar({ modelo: e.target.value })} className="input" aria-label="Modelo">
            <option value="">Modelo: Todos</option>
            {eq.modelosOpcoes.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={eq.filtros.status} onChange={(e) => filtrar({ status: e.target.value })} className="input" aria-label="Status">
            <option value="">Status: Todos</option>
            {[...new Set([...statusDisponiveis, ...(eq.filtros.status ? [eq.filtros.status] : [])])].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {!ehGestor ? (
            <select value={eq.filtros.unidade} onChange={(e) => filtrar({ unidade: e.target.value })} className="input" aria-label="Unidade">
              <option value="">Unidade: Todas</option>
              {[...new Set([...eq.unidadesOpcoes, ...(eq.filtros.unidade ? [eq.filtros.unidade] : [])])].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          ) : <span />}
        </div>
      </Reveal>

      {statusDisponiveis.length > 0 && (
        <LayoutGroup id="chips-status-equip">
          <div className="no-print flex flex-wrap gap-1.5">
            {['', ...statusDisponiveis].map((s) => {
              const ativo = eq.filtros.status === s
              return (
                <button key={s || 'todos'} type="button" aria-pressed={ativo} onClick={() => filtrar({ status: ativo && s ? '' : s })} className={`relative min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${ativo ? 'text-[#081A33]' : 'text-ink-soft hover:text-ink'}`}>
                  {ativo && <motion.span layoutId="chip-equip-ativo" className="absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_6px_16px_-6px_rgba(245,185,33,0.7)]" style={{ background: 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  <span className="relative">{s ? `${s} (${(eq.porStatusGeral[s] || 0).toLocaleString('pt-BR')})` : 'Todos'}</span>
                </button>
              )
            })}
          </div>
        </LayoutGroup>
      )}

      {eq.erro && <div className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{eq.erro}</div>}

      <div className="no-print grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {eq.statsCarregadas && (
          <Reveal className={eq.filtros.modelo ? '' : 'xl:col-span-2'}>
            <GraficoCategorias fatias={eq.porCategoria} aberta={categoriaAberta} detalhe={detalheModelos} selecionar={(c) => setCategoriaAberta((a) => (a === c ? null : c))} />
          </Reveal>
        )}
        <AnimatePresence>
          {eq.filtros.modelo && (
            <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="card p-5 sm:p-6">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <span className="eyebrow"><School className="h-3.5 w-3.5" /> Distribuição</span>
                  <h2 className="mt-2 text-base font-extrabold text-ink">Escolas que possuem o modelo {eq.filtros.modelo}</h2>
                </div>
                <button type="button" onClick={() => filtrar({ modelo: '' })} className="btn btn-ghost min-h-9 px-3 text-xs"><X className="h-3.5 w-3.5" /> Limpar modelo</button>
              </div>
              {eq.loading ? <div className="skeleton h-24" /> : eq.escolasDoModelo.length === 0 ? <p className="text-sm text-ink-faint">Nenhuma escola tem equipamentos deste modelo.</p> : (
                <ul className="thin-scrollbar max-h-72 divide-y divide-line overflow-y-auto">
                  {eq.escolasDoModelo.map((e) => (
                    <li key={e.nome} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="text-ink">{e.nome}</span>
                      <span className="rounded-full bg-blue-soft px-2.5 py-0.5 text-xs font-bold tabular-nums text-blue">{e.qtd}</span>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <Reveal>
        <section className="card overflow-hidden">
          <div className="thin-scrollbar overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  {!somenteLeitura && (
                    <th className="no-print w-10">
                      <input
                        type="checkbox"
                        checked={todosMarcados}
                        ref={(el) => { if (el) el.indeterminate = marcadosPagina.length > 0 && !todosMarcados }}
                        disabled={idsPagina.length === 0}
                        onChange={(e) => marcarPagina(e.target.checked)}
                        aria-label="Selecionar todos os equipamentos da página"
                        className="h-4 w-4 accent-[#F5B921]"
                      />
                    </th>
                  )}
                  <CabecalhoOrdenavel rotulo="Nº de série" coluna="numeroSerie" ordem={eq.ordem} direcao={eq.direcao} alternar={eq.alternarOrdem} />
                  <CabecalhoOrdenavel rotulo="Patrimônio" coluna="patrimonio" ordem={eq.ordem} direcao={eq.direcao} alternar={eq.alternarOrdem} />
                  <CabecalhoOrdenavel rotulo="Unidade escolar" coluna="unidade" ordem={eq.ordem} direcao={eq.direcao} alternar={eq.alternarOrdem} />
                  <CabecalhoOrdenavel rotulo="Status" coluna="status" ordem={eq.ordem} direcao={eq.direcao} alternar={eq.alternarOrdem} />
                  <th className="no-print text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {eq.loading && Array.from({ length: 6 }).map((_, i) => <tr key={`sk-${i}`}><td colSpan={colunas}><div className="skeleton h-6" /></td></tr>)}
                {!eq.loading && eq.items.length === 0 && (
                  <tr>
                    <td colSpan={colunas}>
                      <div className="flex flex-col items-center gap-2 py-14 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Inbox className="h-6 w-6" /></span>
                        <p className="font-bold text-ink">Nenhum equipamento encontrado.</p>
                        <button type="button" onClick={() => { setBusca(''); filtrar({ busca: '', status: '', unidade: '', categoria: '', marca: '', modelo: '' }) }} className="btn btn-outline mt-2"><X className="h-4 w-4" /> Limpar busca e filtros</button>
                      </div>
                    </td>
                  </tr>
                )}
                {!eq.loading && eq.items.map((item, i) => (
                  <motion.tr
                    key={item.id}
                    initial={reduzirMovimento ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.02 }}
                    className={classeLinhaStatus(item.status)}
                  >
                    {!somenteLeitura && (
                      <td className="no-print">
                        <input type="checkbox" checked={selecionados.has(item.id)} onChange={() => marcarItem(item.id)} aria-label={`Selecionar ${item.modelo}`} className="h-4 w-4 accent-[#F5B921]" />
                      </td>
                    )}
                    <td>
                      <button type="button" onClick={() => void abrirDetalhe(item)} className="flex min-h-0 items-center gap-3 text-left">
                        <IconeCategoria categoria={item.categoria} />
                        <span>
                          <strong className="block font-mono text-[12.5px] text-ink hover:text-blue">{item.numeroSerie || item.patrimonio || '—'}</strong>
                          <span className="block text-[11px] text-ink-faint">{[item.modelo, item.marca, item.categoria].filter(Boolean).join(' · ')}</span>
                        </span>
                      </button>
                    </td>
                    <td className="font-mono text-[12.5px]">{item.patrimonio || '—'}</td>
                    <td className="max-w-[260px] text-ink">{item.unidade}</td>
                    <td>
                      <StatusPill status={item.status} />
                      {item.emprestimo?.emAtraso && <span className="ml-1.5 rounded-full bg-crit-soft px-2 py-0.5 text-[10px] font-bold text-crit-text">{item.emprestimo.diasAtraso} dia(s) em atraso</span>}
                    </td>
                    <td className="no-print">
                      <div className="flex items-center justify-end gap-0.5">
                        <button type="button" onClick={() => void abrirDetalhe(item)} className="icon-button h-8 min-h-0 w-8" title="Ver detalhes e histórico" aria-label={`Ver detalhes de ${item.modelo}`}><Eye className="h-4 w-4" /></button>
                        {!somenteLeitura && (
                          <>
                            <button type="button" onClick={() => setForm({ aberto: true, item })} className="icon-button h-8 min-h-0 w-8" title="Editar" aria-label={`Editar ${item.modelo}`}><Pencil className="h-4 w-4" /></button>
                            <button type="button" onClick={() => setManutencao(item)} className="icon-button h-8 min-h-0 w-8" title="Manutenção" aria-label={`Manutenção de ${item.modelo}`}><Wrench className="h-4 w-4" /></button>
                          </>
                        )}
                        {podeMovimentar && (
                          <button type="button" onClick={() => setMovimentacao({ aberto: true, modo: item.emprestimo ? 'devolver' : 'emprestar', itens: [item] })} className="icon-button h-8 min-h-0 w-8" title={item.emprestimo ? 'Devolver' : 'Emprestar'} aria-label={`${item.emprestimo ? 'Devolver' : 'Emprestar'} ${item.modelo}`}>
                            {item.emprestimo ? <CornerUpLeft className="h-4 w-4" /> : <ArrowLeftRight className="h-4 w-4" />}
                          </button>
                        )}
                        {podeGerenciar && (
                          <button type="button" onClick={() => void remover(item)} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" title="Remover" aria-label={`Remover ${item.modelo}`}><Trash2 className="h-4 w-4" /></button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="no-print flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-2 text-xs text-ink-soft">
              Exibir
              <select value={eq.pageSize} onChange={(e) => { setSelecionados(new Set()); eq.definirPageSize(Number(e.target.value)) }} className="input h-9 min-h-9 w-auto py-0">
                {OPCOES_PAGINA.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              por página
            </label>
            <div className="flex-1 sm:max-w-xl"><PaginationBar page={eq.page} pageSize={eq.pageSize} total={eq.total} onChange={(p) => { setSelecionados(new Set()); eq.irParaPagina(p) }} /></div>
          </div>
        </section>
      </Reveal>

      <AnimatePresence>
        {!somenteLeitura && selecionados.size > 0 && (
          <motion.div
            initial={{ y: 120, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 120, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="no-print fixed inset-x-0 bottom-36 z-40 flex justify-center px-4"
          >
            <div className="glass-strong flex flex-wrap items-center gap-2 rounded-[22px] px-4 py-3">
              <span className="mr-1 flex items-center gap-2 text-sm font-semibold text-ink">
                <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-accent px-2 text-xs font-extrabold text-accent-ink">{selecionados.size}</span>
                equipamento(s)
              </span>
              {podeMovimentar && (
                <>
                  <button type="button" onClick={() => setMovimentacao({ aberto: true, modo: 'emprestar', itens: itensSelecionados })} className="btn btn-outline min-h-10"><ArrowLeftRight className="h-4 w-4" /> Emprestar</button>
                  <button type="button" onClick={() => setMovimentacao({ aberto: true, modo: 'devolver', itens: itensSelecionados })} className="btn btn-outline min-h-10"><CornerUpLeft className="h-4 w-4" /> Devolver</button>
                </>
              )}
              <select value={statusLote} onChange={(e) => setStatusLote(e.target.value)} className="input h-10 min-h-10 w-auto py-0" aria-label="Status em lote">
                <option value="" disabled>Alterar status para...</option>
                {STATUS_LOTE.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" disabled={!statusLote || aplicandoLote} onClick={() => void aplicarStatusLote()} className="btn btn-primary min-h-10">
                {aplicandoLote && <Loader2 className="h-4 w-4 animate-spin" />} Aplicar
              </button>
              {podeGerenciar && <button type="button" onClick={() => void excluirSelecionados()} className="btn min-h-10 border-crit/40 bg-crit-soft text-crit-text"><Trash2 className="h-4 w-4" /> Excluir</button>}
              <button type="button" onClick={() => setSelecionados(new Set())} className="icon-button h-10 w-10" aria-label="Limpar seleção"><X className="h-4 w-4" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <BaseModal titulo={detalhe ? `${detalhe.modelo} — ${detalhe.unidade}` : 'Detalhes'} aberto={!!detalhe} fechar={() => setDetalhe(null)} largura="max-w-2xl">
        {detalhe && (
          <div className="space-y-5">
            <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
              {([
                ['Patrimônio', detalhe.patrimonio], ['Nº de série', detalhe.numeroSerie], ['Nº da etiqueta', detalhe.numeroEtiqueta],
                ['Categoria', detalhe.categoria], ['Marca', detalhe.marca], ['Status manutenção', detalhe.statusManutencao],
                ['Vinculado no BlueMonitor', detalhe.vinculadoBlueMonitor || 'Não'], ['Responsável atual', detalhe.responsavelAtual],
                ['Chamado vinculado', detalhe.numeroChamadoManutencao],
              ] as Array<[string, string | null | undefined]>).map(([dt, dd]) => (
                <div key={dt}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{dt}</dt>
                  <dd className="mt-0.5 break-words text-ink">{dd || '—'}</dd>
                </div>
              ))}
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Status</dt>
                <dd className="mt-1"><StatusPill status={detalhe.status} /></dd>
              </div>
            </dl>

            <div>
              <h4 className="mb-2 text-sm font-bold text-ink">Empréstimo</h4>
              {!detalhe.emprestimo ? <p className="text-sm text-ink-faint">Este equipamento não está emprestado.</p> : (
                <dl className="grid gap-x-5 gap-y-3 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-[11px] text-ink-faint">Responsável</dt><dd className="text-ink">{detalhe.emprestimo.responsavel || '—'}</dd></div>
                  <div><dt className="text-[11px] text-ink-faint">CPF</dt><dd className="text-ink">{detalhe.emprestimo.cpf || '—'}</dd></div>
                  <div><dt className="text-[11px] text-ink-faint">E-mail</dt><dd className="break-all text-ink">{detalhe.emprestimo.emailResponsavel || '—'}</dd></div>
                  <div><dt className="text-[11px] text-ink-faint">Emprestado em</dt><dd className="text-ink">{formatDateTime(detalhe.emprestimo.dataEmprestimo)}</dd></div>
                  <div>
                    <dt className="text-[11px] text-ink-faint">Previsto para devolução</dt>
                    <dd className="text-ink">{formatDate(detalhe.emprestimo.dataPrevistaDevolucao)}{detalhe.emprestimo.emAtraso && <span className="ml-1.5 rounded-full bg-crit-soft px-2 py-0.5 text-[10px] font-bold text-crit-text">{detalhe.emprestimo.diasAtraso} dia(s) em atraso</span>}</dd>
                  </div>
                  <div><dt className="text-[11px] text-ink-faint">Tipo</dt><dd className="text-ink">{detalhe.emprestimo.tipoEmprestimo === 'interestadual' ? 'Inter-escolar' : 'Interno'}{detalhe.emprestimo.escolaDestino ? ` — ${detalhe.emprestimo.escolaDestino}` : ''}</dd></div>
                </dl>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-sm font-bold text-ink">Histórico de alterações</h4>
              {carregandoHistorico ? <div className="skeleton h-16" /> : historico.length === 0 ? <p className="text-sm text-ink-faint">Nenhuma alteração registrada.</p> : (
                <ol className="thin-scrollbar relative max-h-72 space-y-3 overflow-y-auto border-l border-line pl-5">
                  {historico.map((h, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-blue ring-4 ring-[var(--card-elev-bg)]" />
                      <p className="text-sm text-ink"><strong>{h.campo}</strong>: <span className="text-ink-faint line-through decoration-1">{h.valor_antigo || '—'}</span> → <span className="font-semibold">{h.valor_novo || '—'}</span></p>
                      <small className="text-ink-faint">{h.autor} · {formatDateTime(h.data)}</small>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </BaseModal>

      <EquipamentoFormModal aberto={form.aberto && !somenteLeitura} item={form.item} fechar={() => setForm({ aberto: false, item: null })} salvo={() => void recarregar()} />
      <MovimentacaoModal aberto={movimentacao.aberto} modo={movimentacao.modo} itens={movimentacao.itens} fechar={() => setMovimentacao((m) => ({ ...m, aberto: false }))} concluido={() => { setSelecionados(new Set()); void recarregar() }} />
      <ManutencaoModal aberto={!!manutencao && !somenteLeitura} item={manutencao} fechar={() => setManutencao(null)} registrado={() => void recarregar()} />
    </div>
  )
}
