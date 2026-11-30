import { animate, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

interface Props {
  value: number | string
  decimals?: number
  duration?: number
  className?: string
}

export function AnimatedNumber({ value, decimals = 0, duration = 1.1, className }: Props) {
  const referencia = useRef<HTMLSpanElement>(null)
  const visivel = useInView(referencia, { once: true, margin: '0px 0px -40px 0px' })
  const reduzirMovimento = useReducedMotion()
  const anterior = useRef(0)
  const [valorExibido, setValorExibido] = useState(() => (typeof value === 'number' ? 0 : value))

  useEffect(() => {
    if (typeof value !== 'number') {
      setValorExibido(value)
      return
    }

    if (reduzirMovimento) {
      anterior.current = value
      setValorExibido(value)
      return
    }

    if (!visivel) return

    const controles = animate(anterior.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (ultimo) => {
        anterior.current = ultimo
        setValorExibido(ultimo)
      },
    })

    return () => controles.stop()
  }, [value, visivel, reduzirMovimento, duration])

  const texto = typeof valorExibido === 'number'
    ? new Intl.NumberFormat('pt-BR', { maximumFractionDigits: decimals }).format(valorExibido)
    : valorExibido

  return <span ref={referencia} className={`tabular-nums ${className ?? ''}`}>{texto}</span>
}
