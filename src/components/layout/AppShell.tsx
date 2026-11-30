import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import AppSidebar from './AppSidebar'
import AppDock from './AppDock'
import { FundoVivo } from '@/components/motion/LiquidGlass'

export default function AppShell() {
  const location = useLocation()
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
      <div className="app-content">
        <main ref={conteudoRef} tabIndex={-1} id="conteudo-principal" className="relative z-10 px-4 pb-32 pt-20 outline-none lg:px-6 lg:pt-8 xl:px-8">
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