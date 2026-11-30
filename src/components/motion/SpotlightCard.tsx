import { ReactNode, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

interface Props {
  children: ReactNode
  className?: string
}

export function SpotlightCard({ children, className = '' }: Props) {
  const referencia = useRef<HTMLDivElement>(null)
  const reduzirMovimento = useReducedMotion()

  const moverSpotlight = (evento: React.PointerEvent<HTMLDivElement>) => {
    if (reduzirMovimento || evento.pointerType === 'touch') return
    const elemento = referencia.current
    if (!elemento) return
    const area = elemento.getBoundingClientRect()
    elemento.style.setProperty('--spotlight-x', `${evento.clientX - area.left}px`)
    elemento.style.setProperty('--spotlight-y', `${evento.clientY - area.top}px`)
  }

  return (
    <div ref={referencia} className={`spotlight-card ${className}`} onPointerMove={moverSpotlight}>
      {children}
    </div>
  )
}
