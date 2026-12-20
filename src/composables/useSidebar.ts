import { useState, useEffect, useCallback } from 'react'
import { travarRolagem } from '@/utils/travarRolagem'

let menuAberto = false
let liberarRolagem: (() => void) | null = null
const listeners = new Set<(v: boolean) => void>()
function setMenu(v: boolean) {
  menuAberto = v
  listeners.forEach((l) => l(v))
  if (v && window.innerWidth < 1024) liberarRolagem ??= travarRolagem()
  else { liberarRolagem?.(); liberarRolagem = null }
}

export function useSidebar() {
  const [aberto, setAberto] = useState(menuAberto)
  useEffect(() => {
    const l = (v: boolean) => setAberto(v)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])
  return {
    menuAberto: aberto,
    abrir: useCallback(() => setMenu(true), []),
    fechar: useCallback(() => setMenu(false), []),
    alternar: useCallback(() => setMenu(!menuAberto), []),
  }
}
