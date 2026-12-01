import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  listarEmprestimosAtivos, listarEquipamentosDaFilial, listarEquipamentosGlobal, resumirStatus, type ModeloCategoria,
} from '@/api/sce'
import { useAuthStore } from '@/stores/auth'
import { apiError } from '@/utils/apiError'
import type { EmprestimoAtivo, Equipamento } from '@/types'

const TTL_CACHE_MS = 5 * 60 * 1000

export interface EquipFiltros {
  busca: string
  unidade: string
  categoria: string
  status: string
  marca: string
  modelo: string
}

export type OrdemEquipamento = 'modelo' | 'patrimonio' | 'numeroSerie' | 'unidade' | 'status'

export const FILTROS_VAZIOS: EquipFiltros = { busca: '', unidade: '', categoria: '', status: '', marca: '', modelo: '' }

interface Consulta {
  filtros: EquipFiltros
  page: number
  pageSize: number
  ordem: OrdemEquipamento
  direcao: 'asc' | 'desc'
}

interface Dados {
  loading: boolean
  erro: string
  items: Equipamento[]
  total: number
  porStatus: Record<string, number>
  porStatusGeral: Record<string, number>
  porCategoria: Record<string, number>
  porUnidade: Record<string, number>
  porModelo: ModeloCategoria[]
}

function mesmoTexto(a: string | null | undefined, b: string): boolean {
  return (a || '').trim().toLowerCase() === b.trim().toLowerCase()
}

function unicos(valores: string[]): string[] {
  return [...new Set(valores.map((v) => (v || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

function ordenarLocal(items: Equipamento[], ordem: OrdemEquipamento, direcao: 'asc' | 'desc'): Equipamento[] {
  const sinal = direcao === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    const va = (a[ordem] as string | null | undefined) || ''
    const vb = (b[ordem] as string | null | undefined) || ''
    if (!va && vb) return 1
    if (va && !vb) return -1
    const cmp = va.localeCompare(vb, 'pt-BR', { numeric: true, sensitivity: 'base' })
    return cmp === 0 ? sinal : cmp * sinal
  })
}

function filtrarLocal(todos: Equipamento[], f: EquipFiltros): Equipamento[] {
  const busca = f.busca.trim().toLowerCase()
  return todos.filter((e) => {
    if (f.status && e.status !== f.status) return false
    if (f.unidade && e.unidade !== f.unidade) return false
    if (f.categoria && e.categoria !== f.categoria) return false
    if (f.marca && !mesmoTexto(e.marca, f.marca)) return false
    if (f.modelo && !mesmoTexto(e.modelo, f.modelo)) return false
    if (busca) {
      const alvo = `${e.modelo || ''} ${e.marca || ''} ${e.patrimonio || ''} ${e.numeroSerie || ''} ${e.numeroEtiqueta || ''} ${e.unidade || ''}`.toLowerCase()
      if (!alvo.includes(busca)) return false
    }
    return true
  })
}

function agregar(items: Equipamento[]) {
  const porStatus: Record<string, number> = {}
  const porCategoria: Record<string, number> = {}
  const porUnidade: Record<string, number> = {}
  const porModelo = new Map<string, ModeloCategoria>()
  for (const e of items) {
    const status = e.status || 'Não definido'
    const categoria = e.categoria || 'Sem categoria'
    const unidade = e.unidade || 'Sem unidade'
    porStatus[status] = (porStatus[status] || 0) + 1
    porCategoria[categoria] = (porCategoria[categoria] || 0) + 1
    porUnidade[unidade] = (porUnidade[unidade] || 0) + 1
    const chave = `${categoria}||${e.marca || ''}||${e.modelo || ''}`
    const contado = porModelo.get(chave)
    if (contado) contado.qtd += 1
    else porModelo.set(chave, { categoria, marca: e.marca || '', modelo: e.modelo || '', qtd: 1 })
  }
  return { porStatus, porCategoria, porUnidade, porModelo: [...porModelo.values()] }
}

export function useEquipamentos(inicial: { filtros?: Partial<EquipFiltros>; pageSize?: number } = {}) {
  const auth = useAuthStore()
  const isGlobal = auth.user?.nivel === 'ADMIN'
  const [consulta, setConsulta] = useState<Consulta>(() => ({
    filtros: { ...FILTROS_VAZIOS, ...inicial.filtros },
    page: 1,
    pageSize: inicial.pageSize ?? 10,
    ordem: 'modelo',
    direcao: 'asc',
  }))
  const [dados, setDados] = useState<Dados>({ loading: true, erro: '', items: [], total: 0, porStatus: {}, porStatusGeral: {}, porCategoria: {}, porUnidade: {}, porModelo: [] })
  const [catalogoModelos, setCatalogoModelos] = useState<Array<{ marca: string; modelo: string }>>([])
  const consultaRef = useRef(consulta)
  consultaRef.current = consulta
  const cache = useRef<{ itens: Equipamento[]; em: number } | null>(null)

  const listaCompleta = useCallback(async (atualizar: boolean) => {
    const atual = cache.current
    if (atualizar || !atual || Date.now() - atual.em > TTL_CACHE_MS) {
      cache.current = { itens: await listarEquipamentosDaFilial(), em: Date.now() }
    }
    return cache.current!.itens
  }, [])

  const carregar = useCallback(async (opcoes: { silencioso?: boolean; atualizarCache?: boolean } = {}) => {
    const { silencioso = false, atualizarCache = false } = opcoes
    const c = consultaRef.current
    if (!silencioso) setDados((d) => ({ ...d, loading: true, erro: '' }))
    const emprestimosP = listarEmprestimosAtivos()
      .then((ativos) => Object.fromEntries(ativos.map((e) => [e.equipamentoId, e])) as Record<string, EmprestimoAtivo>)
      .catch(() => ({} as Record<string, EmprestimoAtivo>))
    try {
      let resultado: Omit<Dados, 'loading' | 'erro' | 'porStatusGeral'>
      let porStatusGeral: Record<string, number> | null = null
      const semRecorteDeModelo = !c.filtros.marca && !c.filtros.modelo
      if (isGlobal) {
        const geralP = c.filtros.status
          ? listarEquipamentosGlobal({ limite: 1, offset: 0, ...c.filtros, status: '' }).then((r) => r.stats.porStatus).catch(() => null)
          : Promise.resolve(null)
        const { data, total, stats } = await listarEquipamentosGlobal({
          limite: c.pageSize,
          offset: (c.page - 1) * c.pageSize,
          ...c.filtros,
          ordem: c.ordem,
          direcao: c.direcao,
        })
        let porModelo = stats.porModelo || []
        if (!stats.porModelo) {
          try { porModelo = agregar(filtrarLocal(await listaCompleta(false), c.filtros)).porModelo } catch { porModelo = [] }
        }
        porStatusGeral = await geralP
        resultado = { items: data, total, porStatus: stats.porStatus, porCategoria: stats.porCategoria, porUnidade: stats.porUnidade, porModelo }
        if (semRecorteDeModelo) setCatalogoModelos(porModelo.map((m) => ({ marca: m.marca, modelo: m.modelo })))
      } else {
        const todos = await listaCompleta(atualizarCache)
        if (semRecorteDeModelo) setCatalogoModelos(agregar(todos).porModelo.map((m) => ({ marca: m.marca, modelo: m.modelo })))
        if (c.filtros.status) porStatusGeral = agregar(filtrarLocal(todos, { ...c.filtros, status: '' })).porStatus
        const filtrados = filtrarLocal(todos, c.filtros)
        const ag = agregar(filtrados)
        const ini = (c.page - 1) * c.pageSize
        resultado = { ...ag, total: filtrados.length, items: ordenarLocal(filtrados, c.ordem, c.direcao).slice(ini, ini + c.pageSize) }
      }
      const indice = await emprestimosP
      const items = resultado.items.map((item) => ({ ...item, emprestimo: indice[item.id] || null }))
      setDados({ ...resultado, porStatusGeral: porStatusGeral ?? resultado.porStatus, items, loading: false, erro: '' })
    } catch (e) {
      if (silencioso) return
      setDados((d) => ({ ...d, loading: false, erro: apiError(e, 'Falha ao carregar equipamentos.'), items: [], total: 0 }))
    }
  }, [isGlobal, listaCompleta])

  useEffect(() => { void carregar() }, [consulta, carregar])

  const aplicarFiltros = useCallback((parcial: Partial<EquipFiltros>) => {
    setConsulta((c) => ({ ...c, filtros: { ...c.filtros, ...parcial }, page: 1 }))
  }, [])
  const irParaPagina = useCallback((page: number) => setConsulta((c) => ({ ...c, page })), [])
  const definirPageSize = useCallback((pageSize: number) => setConsulta((c) => ({ ...c, pageSize, page: 1 })), [])
  const alternarOrdem = useCallback((coluna: OrdemEquipamento) => {
    setConsulta((c) => ({ ...c, page: 1, ordem: coluna, direcao: c.ordem === coluna && c.direcao === 'asc' ? 'desc' : 'asc' }))
  }, [])

  const derivados = useMemo(() => {
    const marca = consulta.filtros.marca
    const fonte = marca ? catalogoModelos.filter((m) => mesmoTexto(m.marca, marca)) : catalogoModelos
    return {
      stats: resumirStatus(dados.porStatusGeral),
      unidadesOpcoes: Object.keys(dados.porUnidade).sort(),
      categoriasOpcoes: Object.keys(dados.porCategoria).sort(),
      statsCarregadas: Object.keys(dados.porStatusGeral).length > 0,
      marcasOpcoes: unicos(catalogoModelos.map((m) => m.marca)),
      modelosOpcoes: unicos(fonte.map((m) => m.modelo)),
      escolasDoModelo: Object.entries(dados.porUnidade).map(([nome, qtd]) => ({ nome, qtd })).sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, 'pt-BR')),
    }
  }, [dados, catalogoModelos, consulta.filtros.marca])

  return {
    ...dados,
    ...derivados,
    filtros: consulta.filtros,
    page: consulta.page,
    pageSize: consulta.pageSize,
    ordem: consulta.ordem,
    direcao: consulta.direcao,
    isGlobal,
    carregar,
    recarregarAposMudanca: useCallback(() => carregar({ atualizarCache: true }), [carregar]),
    aplicarFiltros,
    irParaPagina,
    definirPageSize,
    alternarOrdem,
  }
}
