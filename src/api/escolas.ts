import { chamadosApi } from './http'

/**
 * Painel de unidades escolares (somente matriz): UMA LINHA POR PRÉDIO.
 *
 * Escolas que dividem o mesmo prédio (mãe/filha) são uma única linha — o
 * equipamento é compartilhado por grupo, então emitir as duas faria o mesmo
 * parque ser contado duas vezes. A irmã vem em `irma` para a tela mostrar
 * "divide o prédio com ..." abaixo da mãe.
 */
export interface UnidadePainel {
  /** Nome canônico da linha: a escola MÃE do prédio, ex.: "E.E. CESAR DONATO CALABREZ" */
  nome: string
  /** Nome oficial do grupo (composto "E.E. A / B" para escolas irmãs; ela mesma quando sozinha) */
  grupo: string
  /** Nome da escola irmã, quando o prédio é compartilhado */
  irma: string | null
  tecnico: string
  /** CONCLUIDO | EM_ANDAMENTO | NAO_REALIZADO | NAO_INFORMADO (do grupo) */
  inventarioStatus: string
  usuariosAtivos: number
  chamadosTotal: number
  chamadosAbertos: number
}

export async function listarPainelUnidades(): Promise<UnidadePainel[]> {
  const { data } = await chamadosApi.get<UnidadePainel[]>('/escolas/painel')
  return data
}

export const ROTULO_INVENTARIO: Record<string, string> = {
  NAO_REALIZADO: 'Não realizado',
  EM_ANDAMENTO: 'Em atendimento',
  CONCLUIDO: 'Realizado',
}

/** Escola sem inventário lançado conta como "Não realizado". */
export function statusInventario(status: string): string {
  return !status || status === 'NAO_INFORMADO' ? 'NAO_REALIZADO' : status
}

export function rotuloInventario(status: string): string {
  const s = statusInventario(status)
  return ROTULO_INVENTARIO[s] || s
}

export type InventarioStatus = 'CONCLUIDO' | 'EM_ANDAMENTO' | 'NAO_REALIZADO' | 'NAO_INFORMADO'

/** Uma linha por escola, com a coordenada e o último lançamento do inventário. */
export interface InventarioMapa {
  escolaId: string
  escola: string
  tecnicoEscola: string
  latitude: number | null
  longitude: number | null
  status: InventarioStatus
  tecnico: string | null
  chamadoProtocolo: string | null
  realizadoEm: string | null
  origem: 'PLANILHA' | 'PORTAL' | null
  atualizadoPor: string | null
  updatedAt: string | null
}

export interface LancarInventarioPayload {
  status: InventarioStatus
  tecnico: string | null
  chamadoProtocolo: string | null
  /** YYYY-MM-DD */
  realizadoEm: string | null
}

export async function listarInventarioMapa(): Promise<InventarioMapa[]> {
  const { data } = await chamadosApi.get<InventarioMapa[]>('/inventario/mapa')
  return data
}

export async function lancarInventario(escolaId: string, payload: LancarInventarioPayload): Promise<void> {
  await chamadosApi.patch(`/inventario/${encodeURIComponent(escolaId)}`, payload)
}
