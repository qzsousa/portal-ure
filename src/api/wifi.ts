import { chamadosApi } from './http'
import { listarEscolas } from './usuarios'

export function normalizarNomeEscola(nome: string): string {
  return String(nome || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^e\.\s*e\.\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * No cadastro, a escola de cisão aparece junto da original: "E.E. ORIGINAL / CISÃO".
 * A cisão é o nome depois da barra; ela fica fora do levantamento de APs e da progressão.
 */
export function nomesEscolasCisao(cadastro: unknown): Set<string> {
  const cisao = new Set<string>()
  if (!Array.isArray(cadastro)) return cisao
  for (const e of cadastro) {
    const partes = String((e as { nome?: string })?.nome || '').split('/')
    for (const p of partes.slice(1)) {
      const n = normalizarNomeEscola(p)
      if (n) cisao.add(n)
    }
  }
  return cisao
}

export async function listarNomesEscolasCisao(): Promise<Set<string>> {
  try {
    const { data } = await chamadosApi.get('/escolas')
    return nomesEscolasCisao(data)
  } catch {
    return new Set()
  }
}

/** Escolas que entram no levantamento de APs: todas, menos as de cisão. */
export async function listarEscolasLevantamento(): Promise<string[]> {
  const [nomes, cisao] = await Promise.all([listarEscolas(), listarNomesEscolasCisao()])
  return nomes.filter((n) => !cisao.has(normalizarNomeEscola(n)))
}

export interface VisitaWifiApi {
  id: string
  createdAt: string
  dataVisita: string
  tecnico: string
  escola: string
  cie: string | null
  salasTotal: number
  rackCond: string | null
  totalAps: number
  apsOn: number
  apsOff: number
  apsDown: number
  salasSemAp: number
  semApComInfra: number
  semApParcial: number
  semApSemInfra: number
  latitude: number | null
  longitude: number | null
  obs: string | null
  aps: { id: string; numero: string; local: string; bloco: string | null; status: string; obs: string | null }[]
  salasSem: { id: string; sala: string; tipo: string | null; bloco: string | null; infra: string; falta: string[]; obs: string | null }[]
}

export interface SalvarLevantamentoPayload {
  visita: Record<string, any>
  aps: any[]
  semAp: any[]
}

export async function salvarLevantamento(payload: SalvarLevantamentoPayload): Promise<{
  ok: boolean
  id: string
  escola: string
  totalAps: number
  on: number
  off: number
  down: number
  semAp: number
  comInfra: number
  parcial: number
  semInfra: number
}> {
  const { data } = await chamadosApi.post('/wifi', payload)
  return data
}

export async function listarVisitasWifi(): Promise<VisitaWifiApi[]> {
  const { data } = await chamadosApi.get<VisitaWifiApi[]>('/wifi')
  return data
}

export async function listarUltimasVisitasWifi(): Promise<{ id: string; data: string; tecnico: string; escola: string; aps: number; semAp: number }[]> {
  const { data } = await chamadosApi.get('/wifi/ultimas')
  return data
}

export async function obterVisitaWifi(id: string): Promise<VisitaWifiApi> {
  const { data } = await chamadosApi.get<VisitaWifiApi>(`/wifi/${id}`)
  return data
}

export async function atualizarLevantamento(id: string, payload: SalvarLevantamentoPayload): Promise<{
  ok: boolean
  id: string
  escola: string
  totalAps: number
  on: number
  off: number
  down: number
  semAp: number
  comInfra: number
  parcial: number
  semInfra: number
}> {
  const { data } = await chamadosApi.put(`/wifi/${id}`, payload)
  return data
}

export async function removerVisitaWifi(id: string): Promise<void> {
  await chamadosApi.delete(`/wifi/${id}`)
}
