import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  aberto: boolean
  largura?: string
  fechar: () => void
  children: React.ReactNode
  footer?: React.ReactNode
}

const FOCAVEIS = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function BaseModal({ titulo, aberto, largura = 'max-w-lg', fechar, children, footer }: Props) {
  const tituloId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const fecharRef = useRef(fechar)
  fecharRef.current = fechar

  useEffect(() => {
    if (!aberto) return
    const focoAnterior = document.activeElement as HTMLElement | null
    const overflowAnterior = document.body.style.overflow
    const onKey = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fecharRef.current()
      if (evento.key !== 'Tab') return
      const elementos = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])
      if (elementos.length === 0) return
      const primeiro = elementos[0]
      const ultimo = elementos[elementos.length - 1]
      if (evento.shiftKey && document.activeElement === primeiro) { evento.preventDefault(); ultimo.focus() }
      else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primeiro.focus() }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>(FOCAVEIS)?.focus())
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflowAnterior
      focoAnterior?.focus()
    }
  }, [aberto])

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040B18]/55 p-4 backdrop-blur-md"
          onClick={fechar}>
          <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={tituloId}
            initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={`card-elev w-full ${largura} max-h-[90dvh] overflow-auto`} onClick={(evento) => evento.stopPropagation()}>
            <div className="flex items-center justify-between gap-4 border-b border-line p-4">
              <h2 id={tituloId} className="text-lg font-semibold text-ink">{titulo}</h2>
              <button type="button" onClick={fechar} className="icon-button -mr-2 -mt-2" aria-label={`Fechar ${titulo}`}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-4">{children}</div>
            {footer && <div className="border-t border-line p-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
