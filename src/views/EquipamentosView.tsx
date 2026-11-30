import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ChevronRight, Filter, Inbox, Layers3, Loader2, Monitor, RefreshCw, Search, SlidersHorizontal, X,
} from 'lucide-react'
import EquipamentoCard from '@/components/equipamentos/EquipamentoCard'
import PaginationBar from '@/components/ui/PaginationBar'
import StatusPill from '@/components/ui/StatusPill'
import { listarEquipamentosGlobal, type ModeloCategoria } from '@/api/sce'
import type { Equipamento } from '@/types'

const PAGE_SIZE = 24
const STATUS = ['Disponível', 'Manutenção', 'Quebrado', 'Extraviado', 'Emprestado', 'Inservível', 'Em verificação']

function semAcentos(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
}

function normalizarStatus(valor: string | null) {
  if (!valor) return ''
  const encontrado = STATUS.find((status) => semAcentos(status) === semAcentos(valor))
  return encontrado ?? valor
}

function tomLinha(status: string) {
  const valor = status.toLocaleLowerCase('pt-BR')
  if (valor.includes('dispon')) return 'bg-good-soft/25'
  if (valor.includes('manuten') || valor.includes('verifica')) return 'bg-warn-soft/25'
  if (valor.includes('quebrad') || valor.includes('inserv')) return 'bg-crit-soft/25'
  return ''
}

export default function EquipamentosView() {
  const reduzirMovimento = useReducedMotion()
  const [parametros, setParametros] = useSearchParams()
  const [items, setItems] = useState<Equipamento[]>([])
  const [total, setTotal] = useState(0)
  const [modelos, setModelos] = useState<ModeloCategoria[]>([])
  const [unidades, setUnidades] = useState<Record<string, number>>({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)

  const pagina = Math.max(1, Number(parametros.get('pagina')) || 1)
  const busca = parametros.get('busca') ?? ''
  const buscaDiferida = useDeferredValue(busca)
  const status = normalizarStatus(parametros.get('status'))
  const unidade = parametros.get('unidade') ?? ''
  const categoria = parametros.get('categoria') ?? ''
  const marca = parametros.get('marca') ?? ''
  const modelo = parametros.get('modelo') ?? ''

  const atualizarFiltro = useCallback((chave: string, valor: string) => {
    setParametros((atual) => {
      const proximo = new URLSearchParams(atual)
      if (valor) proximo.set(chave, valor)
      else proximo.delete(chave)
      proximo.delete('pagina')
      if (chave === 'categoria') { proximo.delete('marca'); proximo.delete('modelo') }
      if (chave === 'marca') proximo.delete('modelo')
      return proximo
    }, { replace: true })
  }, [setParametros])

  const mudarPagina = useCallback((valor: number) => {
    setParametros((atual) => {
      const proximo = new URLSearchParams(atual)
      if (valor > 1) proximo.set('pagina', String(valor))
      else proximo.delete('pagina')
      return proximo
    }, { replace: true })
  }, [setParametros])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const resposta = await listarEquipamentosGlobal({
        limite: PAGE_SIZE,
        offset: (pagina - 1) * PAGE_SIZE,
        busca: buscaDiferida || undefined,
        status: status || undefined,
        unidade: unidade || undefined,
        categoria: categoria || undefined,
        marca: marca || undefined,
        modelo: modelo || undefined,
        ordem: 'patrimonio',
        direcao: 'asc',
      })
      setItems(resposta.data)
      setTotal(resposta.total)
      setModelos((atual) => {
        const combinados = new Map(atual.map((item) => [`${item.categoria}::${item.marca}::${item.modelo}`, item]))
        for (const item of resposta.stats.porModelo ?? []) combinados.set(`${item.categoria}::${item.marca}::${item.modelo}`, item)
        return [...combinados.values()]
      })
      setUnidades((atual) => ({ ...atual, ...(resposta.stats.porUnidade ?? {}) }))
      if (resposta.total > 0 && (pagina - 1) * PAGE_SIZE >= resposta.total) mudarPagina(1)
    } catch {
      setItems([])
      setErro('Não foi possível carregar o inventário. Verifique a conexão e tente novamente.')
    } finally {
      setCarregando(false)
    }
  }, [pagina, buscaDiferida, status, unidade, categoria, marca, modelo, mudarPagina])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    if (!filtrosAbertos) return
    const overflowAnterior = document.body.style.overflow
    const aoPressionar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') setFiltrosAbertos(false) }
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', aoPressionar)
    return () => {
      document.body.style.overflow = overflowAnterior
      document.removeEventListener('keydown', aoPressionar)
    }
  }, [filtrosAbertos])

  const categorias = useMemo(() => [...new Set(modelos.map((item) => item.categoria))].sort(), [modelos])
  const marcas = useMemo(() => [...new Set(modelos.filter((item) => !categoria || item.categoria === categoria).map((item) => item.marca))].sort(), [modelos, categoria])
  const modelosOpcoes = useMemo(() => [...new Set(modelos.filter((item) => (!categoria || item.categoria === categoria) && (!marca || item.marca === marca)).map((item) => item.modelo))].sort(), [modelos, categoria, marca])
  const filtrosAtivos = [status, unidade, categoria, marca, modelo].filter(Boolean).length

  const limparFiltros = () => {
    const proximo = new URLSearchParams()
    if (busca) proximo.set('busca', busca)
    setParametros(proximo, { replace: true })
  }

  const filtros = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><SlidersHorizontal className="h-4 w-4" /> Filtros</h2>
        {filtrosAtivos > 0 && <button type="button" onClick={limparFiltros} className="min-h-11 text-xs font-semibold text-accent hover:underline">Limpar</button>}
      </div>
      <div className="field">
        <label htmlFor="filtro-status-equipamento">Status</label>
        <select id="filtro-status-equipamento" className="select-input" value={status} onChange={(evento) => atualizarFiltro('status', evento.target.value)}>
          <option value="">Todos os status</option>
          {STATUS.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="filtro-unidade-equipamento">Unidade</label>
        <select id="filtro-unidade-equipamento" className="select-input" value={unidade} onChange={(evento) => atualizarFiltro('unidade', evento.target.value)}>
          <option value="">Todas as unidades</option>
          {Object.entries(unidades).sort(([a], [b]) => a.localeCompare(b)).map(([nome, quantidade]) => <option key={nome} value={nome}>{nome} ({quantidade})</option>)}
        </select>
      </div>
      <fieldset className="space-y-3 border-t border-line pt-4">
        <legend className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-soft"><Layers3 className="h-4 w-4" /> Detalhar inventário</legend>
        <div className="field">
          <label htmlFor="filtro-categoria-equipamento">Categoria</label>
          <select id="filtro-categoria-equipamento" className="select-input" value={categoria} onChange={(evento) => atualizarFiltro('categoria', evento.target.value)}>
            <option value="">Todas</option>
            {categorias.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filtro-marca-equipamento">Marca</label>
          <select id="filtro-marca-equipamento" className="select-input" value={marca} onChange={(evento) => atualizarFiltro('marca', evento.target.value)} disabled={!categoria}>
            <option value="">Todas</option>
            {marcas.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filtro-modelo-equipamento">Modelo</label>
          <select id="filtro-modelo-equipamento" className="select-input" value={modelo} onChange={(evento) => atualizarFiltro('modelo', evento.target.value)} disabled={!marca}>
            <option value="">Todos</option>
            {modelosOpcoes.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
          </select>
        </div>
      </fieldset>
    </div>
  )

  return (
    <div className="space-y-5 pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow"><Monitor className="h-3.5 w-3.5" /> Inventário da rede</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Equipamentos</h1>
          <p className="mt-1 text-sm text-ink-soft">Consulte o parque por unidade, situação, categoria, marca e modelo.</p>
        </div>
        <button type="button" onClick={() => void carregar()} className="btn btn-outline self-start" disabled={carregando}>
          <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input className="input pl-10 pr-11" value={busca} onChange={(evento) => atualizarFiltro('busca', evento.target.value)} placeholder="Buscar patrimônio, série, modelo ou unidade" aria-label="Buscar equipamentos" />
          {busca && <button type="button" className="icon-button absolute right-0 top-0" onClick={() => atualizarFiltro('busca', '')} aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
        </div>
        <button type="button" className="btn btn-outline lg:hidden" onClick={() => setFiltrosAbertos(true)} aria-label={`Abrir filtros${filtrosAtivos ? `, ${filtrosAtivos} ativos` : ''}`}>
          <Filter className="h-4 w-4" /><span className="hidden sm:inline">Filtros</span>{filtrosAtivos > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-ink">{filtrosAtivos}</span>}
        </button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="card sticky top-24 hidden p-4 lg:block" aria-label="Filtros do inventário">{filtros}</aside>
        <section className="min-w-0 space-y-4" aria-live="polite" aria-busy={carregando}>
          {(categoria || marca || modelo) && (
            <nav className="flex min-h-11 flex-wrap items-center gap-1 text-xs text-ink-soft" aria-label="Navegação do inventário">
              <button type="button" className="font-semibold text-accent hover:underline" onClick={limparFiltros}>Inventário</button>
              {categoria && <><ChevronRight className="h-3.5 w-3.5" /><button type="button" className="font-semibold text-accent hover:underline" onClick={() => { atualizarFiltro('marca', ''); atualizarFiltro('modelo', '') }}>{categoria}</button></>}
              {marca && <><ChevronRight className="h-3.5 w-3.5" /><button type="button" className="font-semibold text-accent hover:underline" onClick={() => atualizarFiltro('modelo', '')}>{marca}</button></>}
              {modelo && <><ChevronRight className="h-3.5 w-3.5" /><span className="font-semibold text-ink">{modelo}</span></>}
            </nav>
          )}
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-ink-soft"><strong className="font-mono text-ink">{total}</strong> equipamento{total === 1 ? '' : 's'} encontrado{total === 1 ? '' : 's'}</p>
            {carregando && <Loader2 className="h-4 w-4 animate-spin text-blue" aria-label="Carregando" />}
          </div>

          {erro ? (
            <div className="card flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-semibold text-crit-text">{erro}</p>
              <button type="button" className="btn btn-primary mt-4" onClick={() => void carregar()}>Tentar novamente</button>
            </div>
          ) : carregando && items.length === 0 ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, indice) => <div key={indice} className="skeleton h-40" />)}</div>
          ) : items.length === 0 ? (
            <div className="card flex min-h-72 flex-col items-center justify-center p-8 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Inbox className="h-6 w-6" /></span>
              <h2 className="font-bold text-ink">Nenhum equipamento encontrado</h2>
              <p className="mt-1 max-w-sm text-sm text-ink-soft">Remova alguns filtros ou tente outro termo de busca.</p>
              <button type="button" className="btn btn-outline mt-4" onClick={() => setParametros({}, { replace: true })}>Limpar busca e filtros</button>
            </div>
          ) : (
            <>
              <div className={`grid gap-3 md:hidden ${carregando ? 'opacity-60' : ''}`}>{items.map((equipamento) => <EquipamentoCard key={equipamento.id} equipamento={equipamento} />)}</div>
              <div className={`card hidden overflow-hidden md:block ${carregando ? 'opacity-60' : ''}`}>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead><tr><th>Patrimônio / série</th><th>Categoria</th><th>Marca / modelo</th><th>Unidade</th><th>Status</th></tr></thead>
                    <tbody>
                      {items.map((equipamento, indice) => (
                        <motion.tr key={equipamento.id} className={tomLinha(equipamento.status)} initial={reduzirMovimento ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: reduzirMovimento ? 0 : Math.min(indice * 0.015, 0.18) }}>
                          <td className="whitespace-nowrap font-mono text-xs font-semibold text-ink">{equipamento.patrimonio || equipamento.numeroSerie || '—'}</td>
                          <td className="font-medium text-ink">{equipamento.categoria}</td>
                          <td>{equipamento.marca} {equipamento.modelo}</td>
                          <td className="max-w-64 truncate" title={equipamento.unidade}>{equipamento.unidade}</td>
                          <td><StatusPill status={equipamento.status} /></td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card p-4"><PaginationBar page={pagina} pageSize={PAGE_SIZE} total={total} onChange={mudarPagina} /></div>
            </>
          )}
        </section>
      </div>

      <AnimatePresence>
        {filtrosAbertos && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button type="button" aria-label="Fechar filtros" className="absolute inset-0 h-full w-full bg-slate-950/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setFiltrosAbertos(false)} />
            <motion.section role="dialog" aria-modal="true" aria-label="Filtros de equipamentos" className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[24px] bg-paper p-5 pb-8 shadow-2xl" initial={reduzirMovimento ? false : { y: '100%' }} animate={{ y: 0 }} exit={reduzirMovimento ? { opacity: 0 } : { y: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 32 }}>
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-soft" />
              <button type="button" autoFocus className="icon-button absolute right-3 top-3" onClick={() => setFiltrosAbertos(false)} aria-label="Fechar filtros"><X className="h-5 w-5" /></button>
              {filtros}
              <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => setFiltrosAbertos(false)}>Ver {total} resultado{total === 1 ? '' : 's'}</button>
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
