import { useEffect, useRef } from 'react'

export const AUTO_REFRESH_MS = {
  rapido: 120000,
  normal: 300000,
  monitor: 30000,
}

export function useAutoRefresh(cb: () => void | Promise<void>, intervaloMs: number, enabled = true) {
  const cbRef = useRef(cb)
  cbRef.current = cb
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setInterval> | null = null
    let running = false
    const tick = async () => {
      if (running) return
      running = true
      try { await cbRef.current() } finally { running = false }
    }
    timer = setInterval(tick, intervaloMs)
    const onVis = () => { if (!document.hidden) tick() }
    document.addEventListener('visibilitychange', onVis)
    return () => { if (timer) clearInterval(timer); document.removeEventListener('visibilitychange', onVis) }
  }, [intervaloMs, enabled])
}
