import { create } from 'zustand'
import { statusPontoHoje } from '@/api/ponto'
import type { PontoHojeResponse } from '@/types'

interface PontoState {
  hoje: PontoHojeResponse | null
  carregado: boolean
  carregando: boolean
  carregar: () => Promise<void>
  invalidar: () => void
  liberado: boolean
  status: string
}

export const usePontoStore = create<PontoState>((set, get) => ({
  hoje: null,
  carregado: false,
  carregando: false,
  carregar: async () => {
    if (get().carregando) return
    set({ carregando: true })
    try {
      const hoje = await statusPontoHoje()
      set({ hoje, carregado: true })
    } finally {
      set({ carregando: false })
    }
  },
  invalidar: () => set({ hoje: null, carregado: false }),
  get liberado() { const h = get().hoje; return h?.status === 'BATIDO' || h?.status === 'FERIAS' },
  get status() { return get().hoje?.status ?? 'NAO_BATIDO' },
}))
