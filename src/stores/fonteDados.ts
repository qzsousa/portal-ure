import { create } from 'zustand'

/**
 * Origem dos dados de equipamentos lidos do SCE: a base do portal (padrão)
 * ou o inventário de TI por escola. Preferência deste navegador; não altera
 * dado nenhum, só de onde as leituras vêm (`?fonte=inventario` no SCE).
 */
export type FonteDados = 'portal' | 'inventario'

const CHAVE = 'portal.fonteDados'
export const ROTULO_INVENTARIO = 'Inventário 11/12/2026'

function lerSalva(): FonteDados {
  try {
    return localStorage.getItem(CHAVE) === 'inventario' ? 'inventario' : 'portal'
  } catch {
    return 'portal'
  }
}

interface FonteDadosState {
  fonte: FonteDados
  alternar: () => void
}

export const useFonteDadosStore = create<FonteDadosState>((set, get) => ({
  fonte: lerSalva(),
  alternar: () => {
    const fonte: FonteDados = get().fonte === 'inventario' ? 'portal' : 'inventario'
    set({ fonte })
    try {
      localStorage.setItem(CHAVE, fonte)
    } catch {
      /* sem localStorage: vale só para esta aba */
    }
    window.location.reload()
  },
}))
