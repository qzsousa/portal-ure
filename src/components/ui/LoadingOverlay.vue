<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useLoadingStore } from '@/stores/loading'

const loading = useLoadingStore()
const mostrar = ref(false)
let timer: number | null = null

watch(
  () => loading.navegando,
  (valor) => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    if (valor) {
      timer = window.setTimeout(() => {
        mostrar.value = true
      }, 300)
    } else {
      mostrar.value = false
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (timer !== null) clearTimeout(timer)
})
</script>

<template>
  <Transition name="barra-fade">
    <div v-if="mostrar" class="barra-progresso" role="progressbar" aria-label="Carregando">
      <div class="barra-progresso-fill" />
    </div>
  </Transition>
</template>

<style scoped>
.barra-progresso {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 999;
  height: 3px;
  overflow: hidden;
  pointer-events: none;
}

.barra-progresso-fill {
  width: 40%;
  height: 100%;
  background: var(--blue);
  border-radius: 0 2px 2px 0;
  animation: barra-deslizar 1.1s ease-in-out infinite;
}

@keyframes barra-deslizar {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(250%);
  }
}

.barra-fade-enter-active,
.barra-fade-leave-active {
  transition: opacity 0.2s ease;
}

.barra-fade-enter-from,
.barra-fade-leave-to {
  opacity: 0;
}
</style>
