import { motion, useReducedMotion } from 'framer-motion'
import { ReactNode, useRef, useState } from 'react'

interface Props {
  children: ReactNode
  className?: string
}

export function Magnetic({ children, className = 'inline-block' }: Props) {
  const referencia = useRef<HTMLDivElement>(null)
  const [posicao, setPosicao] = useState({ x: 0, y: 0 })
  const reduzirMovimento = useReducedMotion()

  return (
    <motion.div
      ref={referencia}
      onPointerMove={(evento) => {
        if (reduzirMovimento || evento.pointerType === 'touch') return
        const area = referencia.current?.getBoundingClientRect()
        if (!area) return
        setPosicao({
          x: (evento.clientX - area.left - area.width / 2) * 0.16,
          y: (evento.clientY - area.top - area.height / 2) * 0.16,
        })
      }}
      onPointerLeave={() => setPosicao({ x: 0, y: 0 })}
      animate={posicao}
      transition={{ type: 'spring', stiffness: 210, damping: 18, mass: 0.7 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
