import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { statusPontoHoje } from '@/api/ponto'
import type { PontoHojeResponse } from '@/types'

export const usePontoStore = defineStore('ponto', () => {
  const hoje = ref<PontoHojeResponse | null>(null)
  const carregado = ref(false)
  const carregando = ref(false)
  // Dia (local) do último carregamento: o ponto é diário, então a aba aberta
  // de um dia para o outro precisa consultar de novo.
  const carregadoNoDia = ref<string | null>(null)
  let emAndamento: Promise<void> | null = null

  function diaAtual(): string {
    return new Date().toDateString()
  }

  /**
   * Status do ponto já carregado e ainda do mesmo dia. Função, não `computed`:
   * a virada do dia não é reativa.
   */
  function atualizado(): boolean {
    return carregado.value && carregadoNoDia.value === diaAtual()
  }

  // Quem chama durante um carregamento espera o mesmo pedido em vez de seguir
  // com o status vazio (o guard de rota leria "não liberado" por engano).
  function carregar(): Promise<void> {
    if (emAndamento) return emAndamento
    carregando.value = true
    emAndamento = (async () => {
      try {
        hoje.value = await statusPontoHoje()
        carregado.value = true
        carregadoNoDia.value = diaAtual()
      } finally {
        carregando.value = false
        emAndamento = null
      }
    })()
    return emAndamento
  }

  function invalidar() {
    hoje.value = null
    carregado.value = false
    carregadoNoDia.value = null
  }

  const liberado = computed(() => hoje.value?.status === 'BATIDO' || hoje.value?.status === 'FERIAS')
  const status = computed(() => hoje.value?.status ?? 'NAO_BATIDO')


  return { hoje, carregado, carregando, atualizado, carregar, invalidar, liberado, status }
})
