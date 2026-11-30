import { motion, AnimatePresence } from 'framer-motion'
import { useUiStore } from '@/stores/ui'
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react'

export default function ToastContainer() {
  const { toasts, dismiss } = useUiStore()
  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 w-80">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id}
            initial={{ opacity: 0, x: 40, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40, scale: 0.95 }}
            className={`card p-3 flex items-start gap-2 ${t.kind === 'success' ? 'border-green' : t.kind === 'error' ? 'border-red' : 'border-blue'}`}>
            {t.kind === 'success' && <CheckCircle className="text-green w-5 h-5 mt-0.5" />}
            {t.kind === 'error' && <AlertCircle className="text-red w-5 h-5 mt-0.5" />}
            {t.kind === 'info' && <Info className="text-blue w-5 h-5 mt-0.5" />}
            <span className="flex-1 text-sm text-ink-primary">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="text-ink-muted hover:text-ink-primary"><X className="w-4 h-4" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
