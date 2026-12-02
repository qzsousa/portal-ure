import { ref } from 'vue'
import { defineStore } from 'pinia'

/**
 * Estado de carregamento global do portal: apenas a troca de rota.
 * Requisições HTTP não bloqueiam a interface — cada tela trata o próprio
 * carregamento e mantém os dados anteriores enquanto atualiza.
 */
export const useLoadingStore = defineStore('loading', () => {
  const navegando = ref(false)

  function setNavegando(valor: boolean) {
    navegando.value = valor
  }

  return { navegando, setNavegando }
})
