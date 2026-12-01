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

function derivar(hoje: PontoHojeResponse | null) {
  return { liberado: hoje?.status === 'BATIDO' || hoje?.status === 'FERIAS', status: hoje?.status ?? 'NAO_BATIDO' }
}

export const usePontoStore = create<PontoState>((set, get) => ({
  hoje: null,
  carregado: false,
  carregando: false,
  ...derivar(null),
  carregar: async () => {
    if (get().carregando) return
    set({ carregando: true })
    try {
      const hoje = await statusPontoHoje()
      set({ hoje, carregado: true, ...derivar(hoje) })
    } finally {
      set({ carregando: false })
    }
  },
  invalidar: () => set({ hoje: null, carregado: false, ...derivar(null) }),
}))
