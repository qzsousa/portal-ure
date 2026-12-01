import { useMemo, useState } from 'react'

export interface EquipamentoCampoConfig {
  chave: string
  rotulo: string
  ajuda: string
  tipo: 'texto' | 'opcoes' | 'textarea' | 'select'
  obrigatorio: boolean
  ativo: boolean
  ordem: number
  perfis: string[]
  personalizada?: boolean
  opcoes?: string
}

export const PERFIS_USUARIO = ['ADMIN', 'TECNICO', 'GESTOR', 'VISUALIZADOR'] as const
const STORAGE_KEY = 'equipamento-modal-campos'

export const CAMPOS_EQUIPAMENTO_DEFAULT: EquipamentoCampoConfig[] = [
  { chave: 'unidade', rotulo: 'Unidade escolar', ajuda: '', tipo: 'select', obrigatorio: true, ativo: true, ordem: 1, perfis: [...PERFIS_USUARIO] },
  { chave: 'status', rotulo: 'Status', ajuda: '', tipo: 'opcoes', obrigatorio: true, ativo: true, ordem: 2, perfis: [...PERFIS_USUARIO] },
  { chave: 'categoria', rotulo: 'Categoria', ajuda: '', tipo: 'select', obrigatorio: true, ativo: true, ordem: 3, perfis: [...PERFIS_USUARIO] },
  { chave: 'marca', rotulo: 'Marca', ajuda: '(opcional)', tipo: 'select', obrigatorio: false, ativo: true, ordem: 4, perfis: [...PERFIS_USUARIO] },
  { chave: 'modelo', rotulo: 'Modelo', ajuda: '(opcional)', tipo: 'select', obrigatorio: false, ativo: true, ordem: 5, perfis: [...PERFIS_USUARIO] },
  { chave: 'patrimonio', rotulo: 'Patrimônio', ajuda: '(opcional)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 6, perfis: [...PERFIS_USUARIO] },
  { chave: 'numeroEtiqueta', rotulo: 'Nº da etiqueta', ajuda: '(opcional)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 7, perfis: [...PERFIS_USUARIO] },
  { chave: 'numeroSerie', rotulo: 'Nº de série', ajuda: '', tipo: 'texto', obrigatorio: true, ativo: true, ordem: 8, perfis: [...PERFIS_USUARIO] },
  { chave: 'vinculadoBlueMonitor', rotulo: 'Vinculado no BlueMonitor?', ajuda: '(opcional)', tipo: 'opcoes', obrigatorio: false, ativo: true, ordem: 9, perfis: [...PERFIS_USUARIO] },
  { chave: 'numeroChamadoManutencao', rotulo: 'Nº do chamado de manutenção', ajuda: '(status Manutenção)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 10, perfis: [...PERFIS_USUARIO] },
  { chave: 'descricaoQuebrado', rotulo: 'Descrição do problema', ajuda: '(status Quebrado)', tipo: 'textarea', obrigatorio: false, ativo: true, ordem: 11, perfis: [...PERFIS_USUARIO] },
  { chave: 'boletimOcorrencia', rotulo: 'Boletim de Ocorrência', ajuda: '(status Extraviado)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 12, perfis: [...PERFIS_USUARIO] },
  { chave: 'justificativaVerificacao', rotulo: 'Justificativa da verificação', ajuda: '(status Em verificação)', tipo: 'textarea', obrigatorio: false, ativo: true, ordem: 13, perfis: [...PERFIS_USUARIO] },
  { chave: 'responsavelAtual', rotulo: 'Responsável atual', ajuda: '(opcional)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 14, perfis: [...PERFIS_USUARIO] },
  { chave: 'detalhesTecnicos', rotulo: 'Detalhes técnicos', ajuda: '(SO, processador, RAM, armazenamento, tela)', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 15, perfis: [...PERFIS_USUARIO] },
  { chave: 'observacoes', rotulo: 'Observações', ajuda: '(opcional)', tipo: 'textarea', obrigatorio: false, ativo: true, ordem: 16, perfis: [...PERFIS_USUARIO] },
]

function perfisNormalizados(valor: unknown): string[] {
  if (!Array.isArray(valor) || !valor.length) return [...PERFIS_USUARIO]
  return valor.filter((p): p is string => PERFIS_USUARIO.includes(p as never))
}

function normalizar(lista: EquipamentoCampoConfig[]): EquipamentoCampoConfig[] {
  const base = new Map(CAMPOS_EQUIPAMENTO_DEFAULT.map((c) => [c.chave, c]))
  const result: EquipamentoCampoConfig[] = []
  for (const item of lista || []) {
    if (!item || typeof item.chave !== 'string' || !item.chave.trim()) continue
    const padrao = base.get(item.chave)
    if (!padrao && !item.chave.startsWith('extra:')) continue
    const tipo = item.tipo && ['texto', 'opcoes', 'textarea', 'select'].includes(item.tipo) ? item.tipo : (padrao?.tipo ?? 'texto')
    result.push({
      chave: item.chave,
      rotulo: String(item.rotulo ?? padrao?.rotulo ?? '').trim() || 'Pergunta',
      ajuda: String(item.ajuda ?? padrao?.ajuda ?? ''),
      tipo,
      obrigatorio: Boolean(item.obrigatorio ?? padrao?.obrigatorio),
      ativo: item.ativo !== false,
      ordem: Number.isFinite(item.ordem) ? item.ordem : (padrao?.ordem ?? result.length + 1),
      perfis: perfisNormalizados(item.perfis),
      personalizada: !padrao ? true : Boolean(item.personalizada),
      opcoes: String(item.opcoes ?? ''),
    })
  }
  for (const padrao of CAMPOS_EQUIPAMENTO_DEFAULT) {
    if (!result.some((r) => r.chave === padrao.chave)) result.push({ ...padrao })
  }
  return result.sort((a, b) => a.ordem - b.ordem || a.chave.localeCompare(b.chave))
}

export function chaveEhFixo(chave: string): boolean {
  return CAMPOS_EQUIPAMENTO_DEFAULT.some((c) => c.chave === chave)
}

export function salvarConfigEquipamento(lista: EquipamentoCampoConfig[]): EquipamentoCampoConfig[] {
  const renumerada = [...lista].sort((a, b) => a.ordem - b.ordem).map((c, i) => ({ ...c, ordem: i + 1 }))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(renumerada))
  } catch {
    return renumerada
  }
  return renumerada
}

export function restaurarConfigEquipamento(): EquipamentoCampoConfig[] {
  return salvarConfigEquipamento(CAMPOS_EQUIPAMENTO_DEFAULT.map((c) => ({ ...c })))
}

export function criarPerguntaExtra(ordem: number): EquipamentoCampoConfig {
  return {
    chave: `extra:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    rotulo: 'Nova pergunta',
    ajuda: '',
    tipo: 'texto',
    obrigatorio: false,
    ativo: true,
    ordem,
    perfis: [...PERFIS_USUARIO],
    personalizada: true,
    opcoes: '',
  }
}

export function carregarConfigEquipamento(): EquipamentoCampoConfig[] {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY)
    const parsed = bruto ? JSON.parse(bruto) : null
    return Array.isArray(parsed) ? normalizar(parsed as EquipamentoCampoConfig[]) : CAMPOS_EQUIPAMENTO_DEFAULT.map((c) => ({ ...c }))
  } catch {
    return CAMPOS_EQUIPAMENTO_DEFAULT.map((c) => ({ ...c }))
  }
}

export function useEquipamentoModalConfig() {
  const [campos] = useState(carregarConfigEquipamento)
  return useMemo(() => {
    const obter = (chave: string) => campos.find((c) => c.chave === chave)
    return {
      campos,
      perguntasExtras: campos.filter((c) => c.personalizada),
      visivel: (chave: string) => obter(chave)?.ativo !== false,
      rotulo: (chave: string) => obter(chave)?.rotulo || CAMPOS_EQUIPAMENTO_DEFAULT.find((c) => c.chave === chave)?.rotulo || chave,
      obrigatorio: (chave: string) => obter(chave)?.obrigatorio === true,
      permitidoPara: (chave: string, nivel: string | null | undefined) => {
        const c = obter(chave)
        const perfis = c?.perfis?.length ? c.perfis : [...PERFIS_USUARIO]
        return !nivel || perfis.includes(nivel)
      },
      opcoesDe: (c: EquipamentoCampoConfig) => String(c.opcoes ?? '').split(',').map((o) => o.trim()).filter(Boolean),
    }
  }, [campos])
}
