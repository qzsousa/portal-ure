import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import AppSidebar from './AppSidebar'
import AppDock from './AppDock'
import NotificacoesIlha from './NotificacoesIlha'
import { Eye, X } from 'lucide-react'
import { FundoVivo } from '@/components/motion/LiquidGlass'
import { useAuthStore } from '@/stores/auth'
import { ROTULO_INVENTARIO, useFonteDadosStore } from '@/stores/fonteDados'
import { rotuloPerfil } from '@/types'

export default function AppShell() {
  const location = useLocation()
  const auth = useAuthStore()
  const fonteInventario = useFonteDadosStore((s) => s.fonte === 'inventario')
  const reduzirMovimento = useReducedMotion()
  const conteudoRef = useRef<HTMLElement>(null)

  useEffect(() => {
    conteudoRef.current?.focus({ preventScroll: true })
  }, [location.pathname])

  return (
    <div className="app-shell">
      <FundoVivo tema="app" />
      <a href="#conteudo-principal" className="skip-link">Ir para o conteúdo</a>
      <AppSidebar />
      <NotificacoesIlha />
      <div className="app-content">
        {auth.simulando && (
          <div role="status" className="sticky top-0 z-30 flex flex-wrap items-center justify-center gap-2 border-b border-accent/40 bg-accent/90 px-4 py-2 text-sm text-[#081A33] backdrop-blur">
            <Eye className="h-4 w-4" />
            <span>Simulando perfil <strong>{rotuloPerfil(auth.user?.nivel)}</strong> — apenas a interface muda; suas credenciais continuam as mesmas.</span>
            <button type="button" onClick={() => auth.pararSimulacao()} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-[#081A33] px-3 text-xs font-bold text-white">
              <X className="h-3.5 w-3.5" /> Encerrar simulação
            </button>
          </div>
        )}
        <main ref={conteudoRef} tabIndex={-1} id="conteudo-principal" className="relative z-10 px-4 pb-32 pt-20 outline-none lg:px-6 lg:pt-8 xl:px-8">
          {fonteInventario && (
            <span className="absolute right-4 top-14 rounded-full border border-ink-soft/30 px-2 text-[10.5px] text-ink-soft lg:top-2 xl:right-8">
              Fonte: {ROTULO_INVENTARIO}
            </span>
          )}
          <div className="page-wrap">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={reduzirMovimento ? false : { opacity: 0, y: 14, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
                exit={reduzirMovimento ? undefined : { opacity: 0, y: -8, filter: 'blur(4px)' }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
        <AppDock />
      </div>
    </div>
  )
}