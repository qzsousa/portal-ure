import { ReactNode } from 'react'
import { SpotlightCard } from '@/components/motion/SpotlightCard'
import { AnimatedNumber } from '@/components/motion/AnimatedNumber'

interface Props {
  label: string
  value: string | number
  tone?: 'blue' | 'green' | 'yellow' | 'red' | 'slate' | 'purple'
  detail?: string
  decimals?: number
  children?: ReactNode
}

const tons: Record<string, { texto: string; fundo: string; icone: string }> = {
  blue: { texto: 'text-blue', fundo: 'bg-blue-soft', icone: 'bg-blue/10 text-blue' },
  green: { texto: 'text-green', fundo: 'bg-green-soft', icone: 'bg-green/10 text-green' },
  yellow: { texto: 'text-yellow', fundo: 'bg-yellow-soft', icone: 'bg-yellow/10 text-yellow' },
  red: { texto: 'text-red', fundo: 'bg-red-soft', icone: 'bg-red/10 text-red' },
  slate: { texto: 'text-slate', fundo: 'bg-slate-soft', icone: 'bg-slate/10 text-slate' },
  purple: { texto: 'text-purple', fundo: 'bg-purple-soft', icone: 'bg-purple/10 text-purple' },
}

export default function StatCard({ label, value, tone = 'blue', detail, decimals = 0, children }: Props) {
  const paleta = tons[tone]

  return (
    <SpotlightCard className="card card-hover h-full p-5">
      <div className="relative z-[1] flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <span className="text-xs font-semibold leading-5 text-ink-muted">{label}</span>
          {children && (
            <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ${paleta.icone}`}>
              {children}
            </span>
          )}
        </div>
        <div className={`mt-3 text-[1.85rem] font-extrabold tracking-[-0.04em] ${paleta.texto}`}>
          <AnimatedNumber value={value} decimals={decimals} />
        </div>
        {detail && <p className="mt-1 text-[11px] font-medium text-ink-muted">{detail}</p>}
      </div>
    </SpotlightCard>
  )
}
