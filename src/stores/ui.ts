export type ToastKind = 'success' | 'error' | 'info'
export interface Toast { id: number; kind: ToastKind; message: string }

import { create } from 'zustand'

let nextId = 1

interface UiState {
  toasts: Toast[]
  push: (kind: ToastKind, message: string, timeoutMs?: number) => void
  dismiss: (id: number) => void
  success: (m: string) => void
  error: (m: string) => void
  info: (m: string) => void
}

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],
  push: (kind, message, timeoutMs = 4500) => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }))
    window.setTimeout(() => get().dismiss(id), timeoutMs)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  success: (m) => get().push('success', m),
  error: (m) => get().push('error', m, 6000),
  info: (m) => get().push('info', m),
}))
