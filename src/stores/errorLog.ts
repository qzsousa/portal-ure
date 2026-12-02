import { create } from 'zustand'
import { useUiStore } from './ui'

export interface ErroBackend {
  id: number
  data: string
  backend: string
  metodo: string
  rota: string
  status: number | null
  mensagem: string
  repeticoes: number
}

const STORAGE_KEY = 'portal.backendErrors'
const MAX_ENTRIES = 100
const TOAST_COOLDOWN_MS = 60_000
const MAX_MENSAGEM = 300

function sanitizarMensagem(mensagem: string): string {
  return String(mensagem || '')
    .replace(/([?&](?:token|access_token|refreshToken)=)[^&\s"']+/gi, '$1[redigido]')
    .replace(/Bearer\s+[\w.-]+/gi, 'Bearer [redigido]')
    .slice(0, MAX_MENSAGEM)
}

function carregarPersistidos(): ErroBackend[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return (parsed as ErroBackend[])
      .filter((e) => e && typeof e === 'object')
      .slice(0, MAX_ENTRIES)
      .map((e) => ({ ...e, mensagem: sanitizarMensagem(e.mensagem) }))
  } catch {
    return []
  }
}

function assinatura(e: Pick<ErroBackend, 'backend' | 'metodo' | 'rota' | 'status'>): string {
  return `${e.backend}|${e.metodo}|${e.rota}|${e.status ?? 'sem-resposta'}`
}

interface ErrorLogState {
  erros: ErroBackend[]
  total: number
  registrar: (input: Omit<ErroBackend, 'id' | 'data' | 'repeticoes'>) => void
  limpar: () => void
}

let nextId = 0
const inicial = carregarPersistidos()
nextId = inicial.reduce((max, e) => Math.max(max, e.id), 0) + 1
const ultimoToast = new Map<string, number>()

export const useErrorLogStore = create<ErrorLogState>((set) => ({
  erros: inicial,
  total: inicial.length,
  registrar: (input) => {
    const agora = Date.now()
    const assinaturaAtual = assinatura(input)
    const entrada = { ...input, mensagem: sanitizarMensagem(input.mensagem) }
    set((s) => {
      const erros = [...s.erros]
      const ultimo = erros[0]
      if (ultimo && assinatura(ultimo) === assinaturaAtual) {
        ultimo.repeticoes += 1
        ultimo.data = new Date(agora).toISOString()
        ultimo.mensagem = entrada.mensagem
      } else {
        erros.unshift({
          id: nextId++,
          data: new Date(agora).toISOString(),
          repeticoes: 1,
          ...entrada,
        })
        if (erros.length > MAX_ENTRIES) erros.splice(MAX_ENTRIES)
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(erros.slice(0, MAX_ENTRIES))) } catch { /* ignore */ }
      return { erros, total: erros.length }
    })
    const ultimoToastEm = ultimoToast.get(assinaturaAtual) ?? 0
    if (agora - ultimoToastEm >= TOAST_COOLDOWN_MS) {
      ultimoToast.set(assinaturaAtual, agora)
      const statusTxt = input.status ? `HTTP ${input.status}` : 'sem resposta'
      useUiStore.getState().error(`Erro no backend ${input.backend}: ${input.metodo} ${input.rota} (${statusTxt})`)
    }
  },
  limpar: () => {
    ultimoToast.clear()
    set({ erros: [], total: 0 })
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([])) } catch { /* ignore */ }
  },
}))
