import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Bell, CheckCheck } from 'lucide-react'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import { listarNotificacoes, marcarNotificacaoLida, marcarTodasNotificacoesLidas } from '@/api/notificacoes'
import type { Notificacao } from '@/types'

const MOLA = { type: 'spring', stiffness: 420, damping: 34 } as const

function tempoRelativo(iso: string): string {
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (!Number.isFinite(minutos)) return ''
  if (minutos < 1) return 'agora'
  if (minutos < 60) return `há ${minutos} min`
  const horas = Math.round(minutos / 60)
  if (horas < 24) return `há ${horas} h`
  const dias = Math.round(horas / 24)
  return dias === 1 ? 'ontem' : `há ${dias} dias`
}

function useComMouse() {
  const [comMouse, setComMouse] = useState(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const atualizar = () => setComMouse(mq.matches)
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [])
  return comMouse
}

function PainelNotificacoes({ aberto, aberturas, fechar, notificacoes, abrir, marcarTodas }: {
  aberto: boolean
  aberturas: number
  fechar: () => void
  notificacoes: Notificacao[]
  abrir: (n: Notificacao) => void
  marcarTodas: () => void
}) {
  const naoLidas = notificacoes.filter((n) => !n.lida).length
  const [montado, setMontado] = useState(aberto)
  useEffect(() => { if (aberto) setMontado(true) }, [aberto])
  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [aberto, fechar])

  return createPortal(
    <>
      {aberto && <div className="fixed inset-0 z-[74]" onClick={fechar} aria-hidden="true" />}
      <motion.div
        role="dialog"
        aria-label="Notificações"
        aria-hidden={!aberto}
        initial={false}
        animate={aberto ? { opacity: 1, y: 0, scale: 1, visibility: 'visible' } : { opacity: 0, y: -10, scale: 0.97, transitionEnd: { visibility: 'hidden' } }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        onAnimationComplete={() => { if (!aberto) setMontado(false) }}
        style={{ pointerEvents: aberto ? 'auto' : 'none', visibility: 'hidden' }}
        className="card-elev fixed right-3 top-[4.25rem] z-[75] w-[min(24rem,calc(100vw-1.5rem))] origin-top-right overflow-hidden lg:right-5"
      >
        {montado && (
          <>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <p className="font-bold text-ink">Notificações</p>
                <p className="text-xs text-ink-faint">{naoLidas ? `${naoLidas} aguardando leitura` : 'Tudo em dia'}</p>
              </div>
              {naoLidas > 0 && (
                <button type="button" onClick={marcarTodas} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-accent-text hover:bg-accent-soft">
                  <CheckCheck className="h-3.5 w-3.5" /> Marcar todas
                </button>
              )}
            </div>
            <div key={aberturas} className="thin-scrollbar max-h-[min(28rem,70vh)] space-y-2 overflow-y-auto overscroll-contain p-2.5">
              {notificacoes.length === 0 && (
                <div className="px-4 py-10 text-center">
                  <Bell className="mx-auto mb-2 h-6 w-6 text-ink-faint" />
                  <p className="text-sm text-ink-faint">Nenhuma notificação.</p>
                </div>
              )}
              {notificacoes.map((n, i) => (
                <motion.button
                  key={n.id}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 10) * 0.03 }}
                  onClick={() => abrir(n)}
                  className={`relative block w-full overflow-hidden rounded-2xl border px-4 py-3 text-left shadow-sm transition hover:-translate-y-px hover:shadow-md ${n.lida ? 'border-line bg-[var(--campo-bg)] opacity-70' : 'border-accent/30 bg-[var(--card-bg)]'}`}
                >
                  {!n.lida && <span className="absolute inset-y-0 left-0 w-1 bg-accent" aria-hidden="true" />}
                  <span className="flex items-start gap-3">
                    {!n.lida && <span className="sr-only">Não lida:</span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <strong className="block text-xs font-bold text-ink">{n.titulo || n.mensagem}</strong>
                        <span className="flex-none text-[10px] text-ink-faint">{tempoRelativo(n.criadoEm)}</span>
                      </span>
                      {n.titulo && <span className="mt-0.5 block text-xs leading-5 text-ink-soft">{n.mensagem}</span>}
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
          </>
        )}
      </motion.div>
    </>,
    document.body,
  )
}

export default function NotificacoesIlha() {
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const comMouse = useComMouse()
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [previa, setPrevia] = useState(false)
  const [aberto, setAberto] = useState(false)
  const [aberturas, setAberturas] = useState(0)
  const timer = useRef<number | undefined>(undefined)

  const carregar = useCallback(async () => {
    try {
      const lista = (await listarNotificacoes()).data
      setNotificacoes([...lista].sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime()))
    } catch {
      setNotificacoes([])
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])
  useAutoRefresh(carregar, AUTO_REFRESH_MS.rapido)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const naoLidas = notificacoes.filter((n) => !n.lida).length
  const ultima = notificacoes.find((n) => !n.lida) ?? notificacoes[0]
  const expandida = previa && !aberto

  const mostrarPrevia = () => {
    if (!comMouse) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPrevia(true), 120)
  }
  const esconderPrevia = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPrevia(false), 200)
  }

  async function abrir(n: Notificacao) {
    await marcarNotificacaoLida(n.id).catch(() => undefined)
    setAberto(false)
    if (n.link) navigate(n.link)
    void carregar()
  }

  async function marcarTodas() {
    const ok = await marcarTodasNotificacoesLidas().then(() => true, () => false)
    if (ok) setNotificacoes((atual) => atual.map((n) => ({ ...n, lida: true })))
  }

  return (
    <>
      <div className="no-print fixed right-3 top-3 z-50 lg:right-5 lg:top-4" onMouseEnter={mostrarPrevia} onMouseLeave={esconderPrevia}>
        <motion.button
          layout
          type="button"
          onClick={() => { setPrevia(false); if (!aberto) setAberturas((n) => n + 1); setAberto(!aberto) }}
          onFocus={mostrarPrevia}
          onBlur={esconderPrevia}
          aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ''}`}
          aria-expanded={aberto}
          aria-haspopup="dialog"
          transition={reduzirMovimento ? { duration: 0 } : MOLA}
          style={{ borderRadius: 24 }}
          className="glass-strong flex min-h-0 items-center overflow-hidden text-left"
        >
          <motion.span layout="position" className="relative flex h-12 w-12 flex-none items-center justify-center text-ink">
            <motion.span animate={naoLidas && !reduzirMovimento ? { rotate: [0, -14, 12, -8, 0] } : undefined} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 5 }}>
              <Bell className="h-5 w-5" />
            </motion.span>
            {naoLidas > 0 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-crit px-1 text-[10px] font-extrabold text-white">
                {naoLidas > 9 ? '9+' : naoLidas}
              </motion.span>
            )}
          </motion.span>
          <AnimatePresence initial={false} mode="popLayout">
            {expandida && (
              <motion.span
                key="previa"
                layout="position"
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)', transition: { delay: 0.08, duration: 0.2 } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                className="block w-[min(18rem,calc(100vw-6rem))] py-2.5 pr-4"
                data-testid="previa-notificacao"
              >
                {ultima ? (
                  <>
                    <span className="flex items-baseline justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                      <span>{ultima.lida ? 'Última notificação' : 'Nova notificação'}</span>
                      <span className="font-semibold normal-case tracking-normal">{tempoRelativo(ultima.criadoEm)}</span>
                    </span>
                    <strong className="mt-0.5 block truncate text-[13px] font-bold text-ink">{ultima.titulo || ultima.mensagem}</strong>
                    {ultima.titulo && <span className="line-clamp-2 text-xs leading-[1.35] text-ink-soft">{ultima.mensagem}</span>}
                    <span className="mt-1 block text-[11px] font-semibold text-accent-text">
                      {naoLidas > 1 ? `+${naoLidas - 1} não lida(s) · ` : ''}Clique para ver todas
                    </span>
                  </>
                ) : (
                  <span className="block text-[13px] font-semibold text-ink-soft">Nenhuma notificação por aqui.</span>
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
      <PainelNotificacoes aberto={aberto} aberturas={aberturas} fechar={() => setAberto(false)} notificacoes={notificacoes} abrir={(n) => void abrir(n)} marcarTodas={() => void marcarTodas()} />
    </>
  )
}
