import { lazy, Suspense, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, MessageSquare, X } from 'lucide-react'

const ChatIaView = lazy(() => import('@/views/ChatIaView'))

export default function ChatWidget() {
  const [aberto, setAberto] = useState(false)
  const { pathname } = useLocation()
  if (pathname === '/chat') return null

  return (
    <>
      <AnimatePresence>
        {aberto && (
          <motion.div
            role="dialog"
            aria-label="CaféIA"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="card fixed bottom-40 right-4 z-40 h-[min(620px,calc(100dvh-13rem))] w-[min(420px,calc(100vw-2rem))] overflow-hidden shadow-lift lg:bottom-24 lg:right-6"
          >
            <Suspense fallback={<div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-ink-faint" /></div>}>
              <ChatIaView compacto />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setAberto((a) => !a)}
        aria-label={aberto ? 'Fechar chat CaféIA' : 'Abrir chat CaféIA'}
        aria-expanded={aberto}
        className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gold text-[#081A33] shadow-glow lg:bottom-6 lg:right-6"
      >
        {aberto ? <X className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
        {!aberto && <span className="absolute inset-0 animate-ping rounded-full bg-gold/40" aria-hidden="true" />}
      </motion.button>
    </>
  )
}
