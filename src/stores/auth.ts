import { create } from 'zustand'
import axios from 'axios'
import { CHAMADOS_BASE, chamadosApi, configureAuthHooks } from '@/api/http'
import {
  confirmarCodigo,
  definirSenhaPrimeiroAcesso,
  verificarEmail as verificarEmailRequest,
} from '@/api/primeiroAcesso'
import type {
  ChangePasswordRequest,
  ConfirmarCodigoResponse,
  DefinirSenhaPrimeiroAcessoRequest,
  LoginRequest,
  LoginResponse,
  Nivel,
  User,
  VerificarEmailResponse,
} from '@/types'
import { usePontoStore } from './ponto'

interface AuthState {
  user: User | null
  accessToken: string | null
  isLoading: boolean
  isInitialized: boolean
  // derived
  isAuthenticated: boolean
  isAdmin: boolean
  mustChangePassword: boolean
  senhaProvisoria: boolean
  somenteLeituraEquipamentos: boolean
  temEscopoTipos: boolean
  rotasPermitidas: string[]
  temRestricaoDeRota: boolean
  rotaInicial: string
  simulacaoAtivavel: boolean
  simulando: boolean
  nivelSimulado: Nivel | null
  // actions
  setAccessToken: (novo: string | null) => void
  syncDerived: () => void
  simularComo: (nivel: Nivel) => void
  pararSimulacao: () => void
  initialize: () => Promise<void>
  login: (credentials: LoginRequest) => Promise<LoginResponse>
  fetchMe: () => Promise<void>
  changePassword: (payload: ChangePasswordRequest) => Promise<void>
  logout: () => Promise<void>
  verificarEmail: (email: string) => Promise<VerificarEmailResponse | null>
  confirmarCodigoPrimeiroAcesso: (email: string, codigo: string) => Promise<ConfirmarCodigoResponse>
  criarSenhaPrimeiroAcesso: (payload: DefinirSenhaPrimeiroAcessoRequest) => Promise<LoginResponse>
  podeAcessarRota: (rota: string) => boolean
  clearSession: () => void
  refreshTokens: () => Promise<string | null>
}

let initEmVoo: Promise<void> | null = null
let nivelOriginal: Nivel | null = null
let simulacao: Nivel | null = null

function derive(user: User | null, accessToken: string | null) {
  const temRestricao = (user?.rotasPermitidas?.length ?? 0) > 0
  return {
    isAuthenticated: !!accessToken,
    isAdmin: user?.nivel === 'ADMIN',
    mustChangePassword: user?.primeiroLogin === true || user?.senhaProvisoria === true,
    senhaProvisoria: user?.senhaProvisoria === true,
    somenteLeituraEquipamentos: user?.papelUnidade === 'FILHA',
    temEscopoTipos: (user?.escopoTipos?.length ?? 0) > 0,
    rotasPermitidas: user?.rotasPermitidas ?? [],
    temRestricaoDeRota: temRestricao,
    rotaInicial: temRestricao ? 'chamados' : 'painel',
    simulando: simulacao !== null,
    nivelSimulado: simulacao,
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  isLoading: false,
  isInitialized: false,
  simulacaoAtivavel: import.meta.env.DEV,
  ...derive(null, null),

  setAccessToken: (novo) => {
    set({ accessToken: novo, ...derive(get().user, novo) })
  },
  syncDerived: () => set((s) => ({ ...derive(s.user, s.accessToken) })),

  simularComo: (nivel) => {
    const u = get().user
    if (!u || !get().simulacaoAtivavel) return
    if (nivelOriginal === null) nivelOriginal = u.nivel
    simulacao = nivel
    set({ user: { ...u, nivel }, ...derive({ ...u, nivel }, get().accessToken) })
  },
  pararSimulacao: () => {
    const u = get().user
    if (u && nivelOriginal !== null) {
      set({ user: { ...u, nivel: nivelOriginal }, ...derive({ ...u, nivel: nivelOriginal }, get().accessToken) })
    }
    simulacao = null
    nivelOriginal = null
    set({ simulando: false, nivelSimulado: null })
  },

  clearSession: () => {
    set({ accessToken: null, user: null, ...derive(null, null) })
    simulacao = null
    nivelOriginal = null
    try { usePontoStore.getState().invalidar() } catch { /* ignore */ }
  },

  refreshTokens: async () => {
    try {
      const { data } = await axios.post<LoginResponse>(
        `${CHAMADOS_BASE}/auth/refresh`,
        {},
        { withCredentials: true, timeout: 15000 },
      )
      get().setAccessToken(data.accessToken)
      if (simulacao) nivelOriginal = data.user.nivel
      const u = simulacao ? { ...data.user, nivel: simulacao } : data.user
      set({ user: u, ...derive(u, data.accessToken) })
      return data.accessToken
    } catch {
      get().clearSession()
      return null
    }
  },

  initialize: async () => {
    if (get().isInitialized) return
    if (!initEmVoo) initEmVoo = (async () => {
      configureAuthHooks({
        getToken: () => get().accessToken,
        refresh: () => get().refreshTokens(),
        onUnauthorized: () => get().clearSession(),
      })
      try {
        const renovou = await get().refreshTokens()
        if (renovou) {
          try { await get().fetchMe() } catch { get().clearSession() }
        }
      } finally {
        set({ isInitialized: true })
      }
    })()
    await initEmVoo
  },

  login: async (credentials) => {
    set({ isLoading: true })
    try {
      const { data } = await chamadosApi.post<LoginResponse>('/auth/login', credentials)
      get().setAccessToken(data.accessToken)
      set({ user: data.user, ...derive(data.user, data.accessToken) })
      try { usePontoStore.getState().invalidar() } catch { /* ignore */ }
      return data
    } finally {
      set({ isLoading: false })
    }
  },

  fetchMe: async () => {
    if (!get().accessToken) throw new Error('Sem token')
    const { data } = await chamadosApi.get<User>('/auth/me')
    set({ user: data, ...derive(data, get().accessToken) })
  },

  verificarEmail: async (email) => {
    try {
      return await verificarEmailRequest(email)
    } catch {
      return null
    }
  },

  confirmarCodigoPrimeiroAcesso: async (email, codigo) => {
    set({ isLoading: true })
    try {
      return await confirmarCodigo(email, codigo)
    } finally {
      set({ isLoading: false })
    }
  },

  criarSenhaPrimeiroAcesso: async (payload) => {
    set({ isLoading: true })
    try {
      const data = await definirSenhaPrimeiroAcesso(payload)
      get().setAccessToken(data.accessToken)
      set({ user: data.user, ...derive(data.user, data.accessToken) })
      try { usePontoStore.getState().invalidar() } catch { /* ignore */ }
      return data
    } finally {
      set({ isLoading: false })
    }
  },

  changePassword: async (payload) => {
    set({ isLoading: true })
    try {
      await chamadosApi.post('/auth/change-password', payload)
      get().clearSession()
    } finally {
      set({ isLoading: false })
    }
  },

  logout: async () => {
    try { await chamadosApi.post('/auth/logout') } catch { /* ignore */ }
    finally { get().clearSession() }
  },

  podeAcessarRota: (rota) => {
    if (!get().temRestricaoDeRota) return true
    return get().rotasPermitidas.includes(rota)
  },
}))
