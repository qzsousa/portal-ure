import { create } from 'zustand'
import { statusPontoHoje } from '@/api/ponto'
import type { PontoHojeResponse } from '@/types'

interface PontoState {
  hoje: PontoHojeResponse | null
  carregado: boolean
  carregando: boolean
  /** Dia (local) do último carregamento: o ponto é diário. */
  carregadoNoDia: string | null
  carregar: () => Promise<void>
  invalidar: () => void
  /** Status já carregado e ainda do mesmo dia. */
  atualizado: () => boolean
  liberado: boolean
  status: string
}

function derivar(hoje: PontoHojeResponse | null) {
  return { liberado: hoje?.status === 'BATIDO' || hoje?.status === 'FERIAS', status: hoje?.status ?? 'NAO_BATIDO' }
}

function diaAtual(): string {
  return new Date().toDateString()
}

// Pedido em andamento: quem chama durante um carregamento espera o mesmo
// pedido em vez de seguir com o status vazio (o Guard leria "não liberado").
let emAndamento: Promise<void> | null = null

export const usePontoStore = create<PontoState>((set, get) => ({
  hoje: null,
  carregado: false,
  carregando: false,
  carregadoNoDia: null,
  ...derivar(null),
  carregar: () => {
    if (emAndamento) return emAndamento
    set({ carregando: true })
    emAndamento = (async () => {
      try {
        const hoje = await statusPontoHoje()
        set({ hoje, carregado: true, carregadoNoDia: diaAtual(), ...derivar(hoje) })
      } finally {
        set({ carregando: false })
        emAndamento = null
      }
    })()
    return emAndamento
  },
  invalidar: () => set({ hoje: null, carregado: false, carregadoNoDia: null, ...derivar(null) }),
  atualizado: () => get().carregado && get().carregadoNoDia === diaAtual(),
}))
