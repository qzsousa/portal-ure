import { motion, useReducedMotion } from 'framer-motion'
import { ReactNode } from 'react'

interface Props {
  value: number              // 0-100
  size?: number              // px, default 120
  strokeWidth?: number       // default 8
  className?: string
  children?: ReactNode       // conteúdo central (ex: % ou label)
  color?: 'good' | 'warn' | 'crit' | 'accent' | 'blue'
  showBg?: boolean           // mostra track cinza
}

const colorMap: Record<string, string> = {
  good: '#16a34a',
  warn: '#f59e0b',
  crit: '#dc2626',
  accent: '#F5B921',
  blue: '#2563eb',
}

export function ProgressRing({
  value,
  size = 120,
  strokeWidth = 8,
  className,
  children,
  color = 'accent',
  showBg = true,
}: Props) {
  const reduzirMovimento = useReducedMotion()
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.max(0, Math.min(1, value / 100)))
  const strokeColor = colorMap[color]

  return (
    <div className={`relative inline-flex ${className ?? ''}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90" role="img" aria-label={`Progresso ${value}%`}>
        {showBg && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-line-soft opacity-30"
          />
        )}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={reduzirMovimento ? offset : circumference}
          style={{
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))',
          }}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={reduzirMovimento ? { duration: 0.01 } : { duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>

      <div className="absolute inset-0 flex items-center justify-center">
        {children ?? (
          <span className="font-mono text-xl font-extrabold text-ink">
            {value}%
          </span>
        )}
      </div>
    </div>
  )
}