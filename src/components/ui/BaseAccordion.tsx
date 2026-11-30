import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown } from 'lucide-react'

interface Props {
  titulo: string
  aberto: boolean
  onToggle: () => void
  contador?: number | string | null
  tom?: 'blue' | 'green' | 'yellow' | 'purple' | 'slate' | 'red'
  children: React.ReactNode
  icone?: React.ReactNode
}

const tomMap: Record<string, string> = {
  blue: 'bg-blue-soft text-blue', green: 'bg-green-soft text-green', yellow: 'bg-yellow-soft text-yellow',
  purple: 'bg-purple-soft text-purple', slate: 'bg-slate-soft text-slate', red: 'bg-red-soft text-red',
}

export default function BaseAccordion({ titulo, aberto, onToggle, contador, tom = 'slate', children, icone }: Props) {
  return (
    <div className="card overflow-hidden">
      <button type="button" onClick={onToggle} aria-expanded={aberto} className="flex min-h-11 w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-surface-muted">
        <div className="flex items-center gap-2">
          {icone}
          <span className="font-semibold text-ink-primary">{titulo}</span>
          {contador != null && <span className={`text-xs px-2 py-0.5 rounded-full ${tomMap[tom]}`}>{contador}</span>}
        </div>
        <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform ${aberto ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {aberto && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
            <div className="p-4 border-t border-border">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
