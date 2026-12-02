import { useState, useEffect, useCallback } from 'react'

let menuAberto = false
const listeners = new Set<(v: boolean) => void>()
function setMenu(v: boolean) {
  menuAberto = v
  listeners.forEach((l) => l(v))
  if (v && window.innerWidth < 1024) document.body.style.overflow = 'hidden'
  else document.body.style.overflow = ''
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
