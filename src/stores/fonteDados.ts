import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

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

export const useFonteDadosStore = defineStore('fonteDados', () => {
  const fonte = ref<FonteDados>(lerSalva())
  const inventario = computed(() => fonte.value === 'inventario')

  function alternar() {
    fonte.value = inventario.value ? 'portal' : 'inventario'
    try {
      localStorage.setItem(CHAVE, fonte.value)
    } catch {
      /* sem localStorage: vale só para esta aba */
    }
    window.location.reload()
  }

  return { fonte, inventario, alternar }
})
