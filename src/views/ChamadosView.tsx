import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle, Check, CheckCheck, CheckCircle2, ClipboardList, ClipboardPen, Clock, Download, Eye,
  Headset, Inbox, Layers, Loader2, Plus, School, Search, Trash2, UserPlus, Wrench, X,
} from 'lucide-react'
import {
  aceitarChamado, atualizarChamadosEmLote, CATEGORIA_SEM_CHAVE, criarChamadoInterno, deletarChamado,
  getChamado, listarChamados, listarTecnicosDoFiltro, rotuloStatusChamado, STATUS_FLUXO, type FiltrosChamado,
} from '@/api/chamados'
import { chamadosApi } from '@/api/http'
import { getFormularioPublico, type FormularioCategoria } from '@/api/publico'
import { atualizarEquipamento, listarEquipamentosDaFilial } from '@/api/sce'
import { Reveal } from '@/components/motion/Reveal'
import ChamadoDetalhe from '@/components/chamados/ChamadoDetalhe'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import { AUTO_REFRESH_MS, useAutoRefresh } from '@/composables/useAutoRefresh'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDate } from '@/utils/format'
import { montarEscopo, type Chamado, type Equipamento, type StatusChamado } from '@/types'

const PAGE_SIZE = 10
const AGUARDANDO_ACEITE: StatusChamado[] = ['ABERTO', 'ENCAMINHADO']
const COM_TECNICO_ACEITO: StatusChamado[] = ['ANDAMENTO', 'COMUNICADO', 'AGUARDANDO_CONFERENCIA']

const STATUS_CHIPS: Array<{ rotulo: string; valor: StatusChamado | '' }> = [
  { rotulo: 'Todos', valor: '' },
  { rotulo: 'Abertos', valor: 'ABERTO' },
  { rotulo: 'Encaminhados', valor: 'ENCAMINHADO' },
  { rotulo: 'Em atendimento', valor: 'ANDAMENTO' },
  { rotulo: 'Aguardando resposta', valor: 'COMUNICADO' },
  { rotulo: 'Aguardando conferência', valor: 'AGUARDANDO_CONFERENCIA' },
  { rotulo: 'Concluídos', valor: 'RESOLVIDO' },
]

interface Stats {
  total: number
  abertos: number
  andamento: number
  comunicado: number
  aguardandoConferencia: number
  resolvidos: number
}

interface SessaoDetalhe {
  chamado: Chamado
  modo: 'conclusao' | 'encaminhar' | null
  chave: number
}

const FILTROS_VAZIOS: FiltrosChamado = { status: '', unidade: '', urgencia: '', categoriaChave: '', categoria: '', responsavel: '' }

export default function ChamadosView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const [params] = useSearchParams()
  const nivel = auth.user?.nivel || ''
  const ehMatriz = nivel === 'ADMIN' || nivel === 'TECNICO'
  const ehAdmin = nivel === 'ADMIN'
  const ehTecnico = nivel === 'TECNICO'
  const podeLote = ehMatriz

  const [stats, setStats] = useState<Stats | null>(null)
  const [itens, setItens] = useState<Chamado[]>([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtros, setFiltros] = useState<FiltrosChamado>(FILTROS_VAZIOS)
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosChamado>(FILTROS_VAZIOS)
  const [categorias, setCategorias] = useState<FormularioCategoria[]>([])
  const [tecnicosFiltro, setTecnicosFiltro] = useState<string[]>([])
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [loteStatus, setLoteStatus] = useState<StatusChamado | ''>('')
  const [acaoRapida, setAcaoRapida] = useState<string | null>(null)
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false)
  const [sessao, setSessao] = useState<SessaoDetalhe | null>(null)
  const [detalheAberto, setDetalheAberto] = useState(false)

  const [modalAbrir, setModalAbrir] = useState(false)
  const [carregandoEquipAbrir, setCarregandoEquipAbrir] = useState(false)
  const [equipAbrir, setEquipAbrir] = useState<Equipamento[]>([])
  const [buscaAbrir, setBuscaAbrir] = useState('')
  const [selecionadosAbrir, setSelecionadosAbrir] = useState<Set<string>>(new Set())
  const [defeitoIndividual, setDefeitoIndividual] = useState<Record<string, string>>({})
  const [defeitoGeral, setDefeitoGeral] = useState('')
  const [enviandoAbrir, setEnviandoAbrir] = useState(false)

  const categoriaVisivel = useCallback((chave: string) => {
    const escopo = auth.user?.escopoTipos ?? []
    if (!escopo.length) return true
    return escopo.some((v) => v === montarEscopo(chave, '') || v.startsWith(`${chave}::`))
  }, [auth.user?.escopoTipos])

  const opcoesCategoria = categorias.filter((c) => c.ativa && categoriaVisivel(c.chave))

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true)
    try {
      const res = await listarChamados({ ...filtrosAplicados, page: pagina, limit: PAGE_SIZE })
      setItens(res.data)
      setTotal(res.meta.total)
      setErro('')
    } catch {
      if (!silencioso) setErro('Não foi possível carregar os chamados.')
    } finally {
      setCarregando(false)
    }
  }, [filtrosAplicados, pagina])

  const carregarStats = useCallback(async () => {
    try {
      const { data } = await chamadosApi.get<Stats>('/dashboard/stats')
      setStats(data)
    } catch {
      setStats(null)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    void carregarStats()
    Promise.all([getFormularioPublico().catch(() => []), listarTecnicosDoFiltro().catch(() => [])])
      .then(([cats, tecs]) => { setCategorias(cats); setTecnicosFiltro(tecs) })
  }, [carregarStats])

  useEffect(() => {
    const id = params.get('chamado')
    if (!id) return
    getChamado(id).then((c) => abrirDetalhe(c)).catch((e) => ui.error(apiError(e, 'Chamado não encontrado.')))
  }, [params])

  useAutoRefresh(async () => { await Promise.all([carregar(true), carregarStats()]) }, AUTO_REFRESH_MS.rapido)

  function aplicar(novos: FiltrosChamado) {
    setFiltros(novos)
    setFiltrosAplicados(novos)
    setPagina(1)
  }

  function abrirDetalhe(chamado: Chamado, modo: SessaoDetalhe['modo'] = null) {
    setSessao({ chamado, modo, chave: Date.now() })
    setDetalheAberto(true)
  }

  const aoMudarDetalhe = useCallback((atualizado?: Chamado) => {
    if (atualizado) setItens((lista) => lista.map((c) => (c.id === atualizado.id ? { ...c, ...atualizado } : c)))
    void carregar(true)
    void carregarStats()
  }, [carregar, carregarStats])

  const ehDoTecnico = (c: Chamado) => ehTecnico && !!auth.user?.nome && c.responsavel === auth.user.nome
  const podeAceitarNaLinha = (c: Chamado) => ehDoTecnico(c) && AGUARDANDO_ACEITE.includes(c.status)
  const podeConcluirNaLinha = (c: Chamado) => ehDoTecnico(c) && COM_TECNICO_ACEITO.includes(c.status) && c.status !== 'AGUARDANDO_CONFERENCIA'

  async function aceitarRapido(c: Chamado) {
    if (acaoRapida) return
    setAcaoRapida(c.id)
    try {
      const atualizado = await aceitarChamado(c.id)
      setItens((lista) => lista.map((x) => (x.id === atualizado.id ? { ...x, ...atualizado } : x)))
      ui.success(`Chamado ${atualizado.protocolo} aceito — você é o responsável pelo atendimento.`)
      await Promise.all([carregar(true), carregarStats()])
    } catch (e) {
      ui.error(apiError(e, 'Falha ao aceitar o chamado.'))
    } finally {
      setAcaoRapida(null)
    }
  }

  async function excluir(c: Chamado) {
    if (!window.confirm(`Excluir o chamado #${c.protocolo}? Essa ação não pode ser desfeita.`)) return
    try {
      await deletarChamado(c.id)
      ui.success(`Chamado ${c.protocolo} excluído.`)
      await Promise.all([carregar(), carregarStats()])
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível excluir o chamado.'))
    }
  }

  const todosMarcados = itens.length > 0 && itens.every((c) => selecionados.has(c.id))
  function alternarTodos() {
    setSelecionados((s) => {
      const n = new Set(s)
      if (todosMarcados) itens.forEach((c) => n.delete(c.id))
      else itens.forEach((c) => n.add(c.id))
      return n
    })
  }
  function alternarSelecao(id: string) {
    setSelecionados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  async function aplicarEmLote() {
    if (!loteStatus || selecionados.size === 0) return
    try {
      const r = await atualizarChamadosEmLote([...selecionados], { status: loteStatus })
      ui.success(`${r.atualizados} chamado(s) atualizados para "${rotuloStatusChamado(loteStatus)}".`)
      setSelecionados(new Set())
      setLoteStatus('')
      await Promise.all([carregar(), carregarStats()])
    } catch (e) {
      ui.error(apiError(e, 'Falha na atualização em lote.'))
    }
  }

  async function gerarRelatorioPorTecnico() {
    setGerandoRelatorio(true)
    try {
      const todos: Chamado[] = []
      let page = 1
      while (true) {
        const res = await listarChamados({ page, limit: 100 })
        todos.push(...res.data)
        if (todos.length >= res.meta.total || res.data.length === 0) break
        page++
      }
      const grupos = new Map<string, { nome: string; total: number; porStatus: Record<string, number> }>()
      for (const c of todos) {
        const rotulo = (c.responsavel || 'Sem responsável').trim() || 'Sem responsável'
        const chave = rotulo.toLowerCase()
        if (!grupos.has(chave)) grupos.set(chave, { nome: rotulo, total: 0, porStatus: {} })
        const g = grupos.get(chave)!
        g.total++
        g.porStatus[c.status] = (g.porStatus[c.status] || 0) + 1
        if (rotulo.length > g.nome.length) g.nome = rotulo
      }
      const ordem = ['ABERTO', 'ENCAMINHADO', 'ANDAMENTO', 'COMUNICADO', 'AGUARDANDO_CONFERENCIA', 'RESOLVIDO']
      const cabecalho = ['Técnico', 'Total', 'Aberto', 'Encaminhado', 'Em atendimento', 'Aguardando resposta', 'Aguardando conferência', 'Concluído']
      const linhas: Array<Array<string | number>> = [...grupos.values()].sort((a, b) => b.total - a.total).map((g) => [g.nome, g.total, ...ordem.map((s) => g.porStatus[s] || 0)])
      linhas.push(['TOTAL', todos.length, ...ordem.map((s) => todos.filter((c) => c.status === s).length)])
      const csv = [cabecalho, ...linhas].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
      const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `chamados-por-tecnico-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      ui.success(`Relatório gerado com ${grupos.size} técnico(s).`)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao gerar o relatório.'))
    } finally {
      setGerandoRelatorio(false)
    }
  }

  async function abrirModalEquipamento() {
    setModalAbrir(true)
    setCarregandoEquipAbrir(true)
    setBuscaAbrir('')
    setSelecionadosAbrir(new Set())
    setDefeitoIndividual({})
    setDefeitoGeral('')
    try {
      const unidade = auth.user?.filial || ''
      const lista = await listarEquipamentosDaFilial(unidade || undefined)
      setEquipAbrir(lista.filter((e) => (e.unidade || '').toLowerCase() === unidade.toLowerCase() || (e.unidade || '').toLowerCase().includes(unidade.toLowerCase().split(' ')[0])))
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar os equipamentos da unidade.'))
      setEquipAbrir([])
    } finally {
      setCarregandoEquipAbrir(false)
    }
  }

  async function enviarChamadoEquipamento() {
    if (enviandoAbrir) return
    if (!selecionadosAbrir.size) { ui.error('Selecione ao menos um equipamento.'); return }
    if (!defeitoGeral.trim()) { ui.error('Descreva o defeito geral.'); return }
    setEnviandoAbrir(true)
    try {
      const escolhidos = equipAbrir.filter((eq) => selecionadosAbrir.has(eq.id))
      const descricao = [
        `[Defeito geral] ${defeitoGeral.trim()}`,
        ...escolhidos.map((eq) => `[${eq.patrimonio || eq.numeroSerie || eq.id}] ${(defeitoIndividual[eq.id] || '').trim() || defeitoGeral.trim()}`),
      ].join('\n')
      const chamado = await criarChamadoInterno({
        descricao,
        tipo: 'Equipamento - chamado interno',
        urgencia: 'Média',
        equipamentos: escolhidos.map((eq) => eq.patrimonio || eq.numeroSerie || eq.id),
      })
      await Promise.all(escolhidos.map((eq) => atualizarEquipamento(eq.id, {
        status: 'Manutenção',
        statusManutencao: 'Pendente',
        numeroChamadoManutencao: chamado.protocolo,
        descricaoQuebrado: (defeitoIndividual[eq.id] || defeitoGeral).trim(),
      }).catch(() => {})))
      ui.success(`Chamado ${chamado.protocolo} criado. Equipamentos marcados como manutenção.`)
      setModalAbrir(false)
      await carregar()
    } catch (e) {
      ui.error(apiError(e, 'Falha ao abrir o chamado.'))
    } finally {
      setEnviandoAbrir(false)
    }
  }

  const equipAbrirFiltrados = useMemo(() => {
    const termo = buscaAbrir.trim().toLowerCase()
    if (!termo) return equipAbrir
    return equipAbrir.filter((e) => [e.patrimonio, e.numeroSerie, e.modelo].some((v) => (v || '').toLowerCase().includes(termo)))
  }, [equipAbrir, buscaAbrir])

  const cartoes: Array<{ rotulo: string; valor?: number; tom: 'blue' | 'red' | 'yellow' | 'purple' | 'green'; icone: typeof Clock; status: StatusChamado | ''; detalhe?: string }> = [
    { rotulo: 'Total de chamados', valor: stats?.total, tom: 'blue', icone: ClipboardList, status: '' },
    { rotulo: 'Abertos', valor: stats?.abertos, tom: 'red', icone: AlertTriangle, status: 'ABERTO' },
    { rotulo: 'Em atendimento', valor: stats?.andamento, tom: 'yellow', icone: Clock, status: 'ANDAMENTO' },
    { rotulo: 'Aguardando resposta', valor: stats?.comunicado, tom: 'purple', icone: School, status: 'COMUNICADO', detalhe: 'respondidos, aguardam retorno da unidade' },
    { rotulo: 'Concluídos', valor: stats?.resolvidos, tom: 'green', icone: CheckCircle2, status: 'RESOLVIDO' },
    { rotulo: 'Aguardando conferência', valor: stats?.aguardandoConferencia, tom: 'purple', icone: ClipboardPen, status: 'AGUARDANDO_CONFERENCIA' },
  ]

  const colunas = podeLote ? 7 : 6
  const chipClasse = (ativo: boolean) => `relative min-h-10 rounded-full px-4 text-xs font-semibold transition-colors ${ativo ? 'text-[#081A33]' : 'text-ink-soft hover:text-ink'}`

  return (
    <div className="space-y-5 pb-24">
      <Reveal>
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow"><Headset className="h-3.5 w-3.5" /> Atendimento</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Chamados</h1>
            <p className="mt-1 text-sm text-ink-soft">Fila de suporte técnico das escolas: acompanhe, encaminhe e conclua.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ehMatriz && (
              <button type="button" disabled={gerandoRelatorio} onClick={() => void gerarRelatorioPorTecnico()} className="btn btn-outline">
                {gerandoRelatorio ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {gerandoRelatorio ? 'Gerando...' : 'Relatório por técnico'}
              </button>
            )}
            {nivel === 'GESTOR' && (
              <button type="button" onClick={() => void abrirModalEquipamento()} className="btn btn-outline"><Wrench className="h-4 w-4" /> Abrir chamado de equipamento</button>
            )}
            <a href="/chamado/novo" target="_blank" rel="noopener noreferrer" className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Abrir chamado</a>
          </div>
        </header>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cartoes.map((c, i) => (
          <motion.button
            key={c.rotulo}
            type="button"
            onClick={() => aplicar({ ...filtros, status: filtrosAplicados.status === c.status ? '' : c.status })}
            initial={reduzirMovimento ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            className={`rounded-[22px] text-left outline-offset-2 transition ${filtrosAplicados.status === c.status && c.status ? 'ring-2 ring-accent/70' : ''}`}
            aria-pressed={filtrosAplicados.status === c.status && !!c.status}
          >
            <StatCard label={c.rotulo} value={c.valor ?? '…'} tone={c.tom} detail={c.detalhe}><c.icone className="h-5 w-5" /></StatCard>
          </motion.button>
        ))}
      </div>

      <Reveal>
        <div className="card flex flex-wrap items-center gap-2 p-2">
          <LayoutGroup id="chips-status">
            <div className="flex flex-wrap gap-1">
              {STATUS_CHIPS.map((chip) => {
                const ativo = (filtrosAplicados.status || '') === chip.valor
                return (
                  <button key={chip.rotulo} type="button" onClick={() => aplicar({ ...filtros, status: chip.valor })} className={chipClasse(ativo)} aria-pressed={ativo}>
                    {ativo && <motion.span layoutId="chip-status-ativo" className="absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_6px_16px_-6px_rgba(245,185,33,0.7)]" style={{ background: 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                    <span className="relative">{chip.rotulo}</span>
                  </button>
                )
              })}
            </div>
          </LayoutGroup>
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
          <button type="button" onClick={() => aplicar({ ...filtros, urgencia: filtrosAplicados.urgencia === 'Alta' ? '' : 'Alta' })} aria-pressed={filtrosAplicados.urgencia === 'Alta'} className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition ${filtrosAplicados.urgencia === 'Alta' ? 'border-crit/50 bg-crit-soft text-crit-text' : 'border-line text-ink-soft hover:text-ink'}`}>
            Só urgentes
          </button>
          {(!auth.temEscopoTipos || categoriaVisivel('sistemas')) && (
            <button type="button" onClick={() => { const ativa = filtrosAplicados.categoria === 'PortalNet'; aplicar({ ...filtros, categoria: ativa ? '' : 'PortalNet', categoriaChave: ativa ? filtros.categoriaChave : '' }) }} aria-pressed={filtrosAplicados.categoria === 'PortalNet'} className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition ${filtrosAplicados.categoria === 'PortalNet' ? 'border-blue/50 bg-blue-soft text-blue' : 'border-line text-ink-soft hover:text-ink'}`}>
              PortalNet
            </button>
          )}
        </div>
      </Reveal>

      <Reveal>
        <form className="card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); aplicar(filtros) }}>
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input value={filtros.unidade} onChange={(e) => setFiltros({ ...filtros, unidade: e.target.value })} className="input pl-10" placeholder="Filtrar por unidade escolar..." aria-label="Filtrar por unidade escolar" />
          </label>
          <select value={filtros.status} onChange={(e) => aplicar({ ...filtros, status: e.target.value as StatusChamado | '' })} className="input" aria-label="Status">
            <option value="">Status: Todos</option>
            {STATUS_FLUXO.map((s) => <option key={s} value={s}>{rotuloStatusChamado(s)}</option>)}
          </select>
          <select value={filtros.urgencia} onChange={(e) => aplicar({ ...filtros, urgencia: e.target.value })} className="input" aria-label="Urgência">
            <option value="">Urgência: Todas</option>
            <option value="Alta">Alta</option>
            <option value="Média">Média</option>
            <option value="Baixa">Baixa</option>
          </select>
          <select value={filtros.categoriaChave} onChange={(e) => aplicar({ ...filtros, categoriaChave: e.target.value, categoria: e.target.value ? '' : filtros.categoria })} className="input" aria-label="Categoria">
            <option value="">Categoria: Todas</option>
            {opcoesCategoria.map((c) => <option key={c.id} value={c.chave}>{c.nome}</option>)}
            <option value={CATEGORIA_SEM_CHAVE}>Fora das categorias</option>
          </select>
          <select value={filtros.responsavel} onChange={(e) => aplicar({ ...filtros, responsavel: e.target.value })} className="input" aria-label="Técnico" title="Mostra os chamados das escolas atendidas pelo técnico">
            <option value="">Técnico: Todos</option>
            {tecnicosFiltro.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button type="submit" className="btn btn-primary">Filtrar</button>
        </form>
      </Reveal>

      {erro && <div className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{erro}</div>}

      <Reveal>
        <section className="card overflow-hidden">
          <div className="thin-scrollbar overflow-x-auto">
            <table className="data-table min-w-[860px] [&_td]:px-3 [&_th]:px-3">
              <thead>
                <tr>
                  {podeLote && (
                    <th className="w-10">
                      <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} aria-label="Selecionar todos" className="h-4 w-4 accent-[#F5B921]" />
                    </th>
                  )}
                  <th>Protocolo</th>
                  <th>Unidade escolar</th>
                  <th>Equipamento / Tipo</th>
                  <th>Descrição</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {carregando && Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`sk-${i}`}><td colSpan={colunas}><div className="skeleton h-6 w-full" /></td></tr>
                ))}
                {!carregando && itens.length === 0 && (
                  <tr>
                    <td colSpan={colunas}>
                      <div className="flex flex-col items-center gap-2 py-14 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Inbox className="h-6 w-6" /></span>
                        <p className="font-bold text-ink">Nenhum chamado encontrado.</p>
                        <p className="text-xs text-ink-faint">Ajuste os filtros ou limpe a busca.</p>
                        <button type="button" onClick={() => aplicar(FILTROS_VAZIOS)} className="btn btn-outline mt-2"><X className="h-4 w-4" /> Limpar filtros</button>
                      </div>
                    </td>
                  </tr>
                )}
                <AnimatePresence initial={false}>
                  {!carregando && itens.map((c, i) => {
                    const marcado = selecionados.has(c.id)
                    return (
                      <motion.tr
                        key={c.id}
                        layout={!reduzirMovimento}
                        initial={reduzirMovimento ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3, delay: i * 0.025 }}
                        onClick={() => { if (!window.getSelection()?.toString()) abrirDetalhe(c) }}
                        className={`cursor-pointer ${marcado ? 'bg-accent-soft/40' : ''}`}
                      >
                        {podeLote && (
                          <td onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" checked={marcado} onChange={() => alternarSelecao(c.id)} aria-label={`Selecionar chamado ${c.protocolo}`} className="h-4 w-4 accent-[#F5B921]" />
                          </td>
                        )}
                        <td className="whitespace-nowrap">
                          <span className="block font-mono text-[11.5px] font-bold text-blue">#{c.protocolo}</span>
                          <span className="block text-[11px] text-ink-faint">{formatDate(c.timestamp)}</span>
                        </td>
                        <td className="min-w-[170px] max-w-[230px]">
                          <span className="block font-semibold leading-snug text-ink">
                            {c.unidade}
                            {c.urgencia === 'Alta' && <span className="ml-1.5 rounded-full bg-crit-soft px-1.5 py-0.5 align-middle text-[9px] font-extrabold uppercase text-crit-text">urgente</span>}
                          </span>
                          {c.tecnicoSetor && <span className="mt-0.5 block text-[11px] text-ink-faint">Técnico: {c.tecnicoSetor}</span>}
                        </td>
                        <td className="min-w-[130px] max-w-[180px] leading-snug">{c.tipo}</td>
                        <td className="max-w-[260px]"><span className="line-clamp-2 leading-snug" title={c.descricao}>{c.descricao}</span></td>
                        <td><StatusPill status={rotuloStatusChamado(c.status)} /></td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {podeAceitarNaLinha(c) ? (
                              <button type="button" disabled={acaoRapida === c.id} onClick={() => void aceitarRapido(c)} className="btn min-h-9 bg-blue px-3 text-xs text-white">
                                {acaoRapida === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Aceitar
                              </button>
                            ) : podeConcluirNaLinha(c) ? (
                              <button type="button" onClick={() => abrirDetalhe(c, 'conclusao')} className="btn min-h-9 bg-green px-3 text-xs text-white">
                                <CheckCheck className="h-3.5 w-3.5" /> Concluir
                              </button>
                            ) : null}
                            <button type="button" onClick={() => abrirDetalhe(c)} className="icon-button h-8 min-h-0 w-8" title="Ver detalhes" aria-label={`Ver detalhes do chamado ${c.protocolo}`}><Eye className="h-4 w-4" /></button>
                            {ehAdmin && (
                              <>
                                <button type="button" onClick={() => abrirDetalhe(c, 'encaminhar')} className="icon-button h-8 min-h-0 w-8" title="Encaminhar para técnico" aria-label={`Encaminhar chamado ${c.protocolo}`}><UserPlus className="h-4 w-4" /></button>
                                <button type="button" onClick={() => void excluir(c)} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" title="Excluir" aria-label={`Excluir chamado ${c.protocolo}`}><Trash2 className="h-4 w-4" /></button>
                              </>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-4 py-3">
            <PaginationBar page={pagina} pageSize={PAGE_SIZE} total={total} onChange={setPagina} />
          </div>
        </section>
      </Reveal>

      <AnimatePresence>
        {podeLote && selecionados.size > 0 && (
          <motion.div
            initial={{ y: 120, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 120, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="fixed inset-x-0 bottom-36 z-40 flex justify-center px-4 lg:pl-[var(--sidebar-offset)]"
          >
            <div className="glass-strong flex flex-wrap items-center gap-3 rounded-[22px] px-4 py-3">
              <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-accent px-2 text-xs font-extrabold text-accent-ink">{selecionados.size}</span>
                chamado(s) selecionado(s)
              </span>
              <select value={loteStatus} onChange={(e) => setLoteStatus(e.target.value as StatusChamado | '')} className="input h-10 min-h-10 w-auto py-0" aria-label="Novo status em lote">
                <option value="" disabled>Alterar status para...</option>
                <option value="ABERTO">Aberto</option>
                <option value="ANDAMENTO">Em atendimento</option>
                <option value="COMUNICADO">Aguardando resposta</option>
                <option value="RESOLVIDO">Concluído</option>
              </select>
              <button type="button" disabled={!loteStatus} onClick={() => void aplicarEmLote()} className="btn btn-primary min-h-10"><Layers className="h-4 w-4" /> Aplicar em lote</button>
              <button type="button" onClick={() => setSelecionados(new Set())} className="icon-button h-10 w-10" aria-label="Limpar seleção"><X className="h-4 w-4" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {sessao && (
        <ChamadoDetalhe
          key={sessao.chave}
          chamado={sessao.chamado}
          modoInicial={sessao.modo}
          aberto={detalheAberto}
          fechar={() => setDetalheAberto(false)}
          categorias={categorias}
          aoMudar={aoMudarDetalhe}
        />
      )}

      <BaseModal titulo="Abrir chamado de equipamento" aberto={modalAbrir} fechar={() => setModalAbrir(false)} largura="max-w-3xl">
        <div className="flex flex-col gap-3">
          <input value={buscaAbrir} onChange={(e) => setBuscaAbrir(e.target.value)} className="input" placeholder="Buscar patrimônio, série ou modelo" />
          <span className="text-xs text-ink-faint">{selecionadosAbrir.size} selecionado(s)</span>
          <div className="thin-scrollbar max-h-72 overflow-auto rounded-2xl border border-line">
            {carregandoEquipAbrir ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-faint"><Loader2 className="h-5 w-5 animate-spin" /> Carregando equipamentos...</div>
            ) : (
              <table className="data-table">
                <thead><tr><th /><th>Patrimônio</th><th>Modelo</th><th>Status</th><th>Defeito individual</th></tr></thead>
                <tbody>
                  {equipAbrirFiltrados.map((e) => (
                    <tr key={e.id}>
                      <td><input type="checkbox" checked={selecionadosAbrir.has(e.id)} onChange={() => setSelecionadosAbrir((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })} className="h-4 w-4 accent-[#F5B921]" aria-label={`Selecionar ${e.patrimonio || e.modelo}`} /></td>
                      <td>{e.patrimonio || e.numeroSerie || e.id}</td>
                      <td>{e.modelo}</td>
                      <td><StatusPill status={e.status} /></td>
                      <td><input value={defeitoIndividual[e.id] || ''} onChange={(ev) => setDefeitoIndividual({ ...defeitoIndividual, [e.id]: ev.target.value })} className="input min-h-9 py-1.5" placeholder="opcional" /></td>
                    </tr>
                  ))}
                  {equipAbrirFiltrados.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-ink-faint">Nenhum equipamento encontrado.</td></tr>}
                </tbody>
              </table>
            )}
          </div>
          <div className="field">
            <label>Defeito geral</label>
            <textarea value={defeitoGeral} onChange={(e) => setDefeitoGeral(e.target.value)} className="input" rows={3} placeholder="Descreva o problema" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalAbrir(false)} className="btn btn-ghost">Cancelar</button>
            <button type="button" disabled={enviandoAbrir} onClick={() => void enviarChamadoEquipamento()} className="btn btn-primary">{enviandoAbrir ? 'Enviando...' : 'Enviar chamado'}</button>
          </div>
        </div>
      </BaseModal>
    </div>
  )
}
