import { ReactNode, Fragment } from 'react'
import { motion } from 'framer-motion'
import { Calendar, Clock } from 'lucide-react'

interface Visita {
  iniciais: string
  tecnico: string
  escolas: { nome: string; tipo?: 'chamado' | 'visita' | 'manutencao' }[]
  hora?: string
}

export interface DiaAtividade {
  date: Date
  visitas: Visita[]
}

interface Props {
  dias: DiaAtividade[]
  maxHeight?: number
  className?: string
  emptyMessage?: ReactNode
}

const diasSemana = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']

function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`chip flex-none px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${className}`}>
      {children}
    </span>
  )
}

function Tag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`tag ml-1 align-middle px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${className}`}>
      {children}
    </span>
  )
}

export function ActivityFeed({
  dias,
  maxHeight = 520,
  className,
  emptyMessage = (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Calendar className="h-10 w-10 text-ink-faint mb-2" />
      <p className="text-sm font-medium text-ink">Nenhuma atividade recente</p>
      <p className="mt-1 text-xs text-ink-faint">As visitas aparecerão aqui conforme forem registradas.</p>
    </div>
  ),
}: Props) {
  if (dias.length === 0) return <div className={className}>{emptyMessage}</div>

  return (
    <div className={`card overflow-hidden ${className ?? ''}`}>
      <div className="card-h px-5 py-4 border-b border-line flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink">Quem foi aonde</h2>
        <span className="text-sm text-ink-faint">últimos 30 dias</span>
      </div>
      <div className="max-h-[520px] overflow-y-auto divide-y divide-line-soft" style={{ maxHeight: `${maxHeight}px` }}>
        {dias.map((dia, diaIdx) => (
          <motion.div
            key={dia.date.toISOString()}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: diaIdx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-start gap-4 px-5 py-4"
          >
            <div className="flex w-12 flex-none flex-col items-center rounded-xl border border-line bg-surface-elev py-1.5 font-mono leading-none">
              <span className="text-2xl text-ink">{dia.date.getDate()}</span>
              <span className="mt-1 text-[9.5px] uppercase tracking-wide text-accent-dark">{diasSemana[dia.date.getDay()]}</span>
            </div>
            <div className="min-w-0 flex-1 space-y-3 pt-0.5">
              {dia.visitas.map((visita, vIdx) => (
                <motion.div
                  key={`${visita.tecnico}-${vIdx}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: vIdx * 0.03 }}
                  className="flex items-start gap-2.5"
                >
                  <Chip className="bg-accent-soft text-accent-dark">{visita.iniciais}</Chip>
                  <div className="min-w-0 flex-1 pt-1 text-sm leading-relaxed">
                    <span className="font-medium text-ink">{visita.tecnico}</span>
                    <span className="text-ink-faint"> — </span>
                    <span className="text-ink-soft">
                      {visita.escolas.map((e, i) => (
                        <Fragment key={i}>
                          {e.nome}
                          {e.tipo && <Tag className="bg-line-soft text-ink-faint">{e.tipo}</Tag>}
                          {i < visita.escolas.length - 1 && <span className="text-ink-faint"> · </span>}
                        </Fragment>
                      ))}
                    </span>
                    {visita.hora && (
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-faint">
                        <Clock className="h-3 w-3" />
                        <span>{visita.hora}</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export function KPICard({
  label,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendLabel,
  className,
  onClick,
}: {
  label: string
  value: string | number
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  trend?: { value: number; label: string; good: boolean }
  trendLabel?: string
  className?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`card card-hover group relative overflow-hidden p-5 ${className ?? ''}`}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">{label}</p>
          <p className="mt-1 font-mono text-3xl font-extrabold text-ink">{value}</p>
          {subtitle && <p className="mt-0.5 text-sm text-ink-faint">{subtitle}</p>}
        </div>
        <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-accent-soft text-accent group-hover:scale-105 group-hover:bg-accent group-hover:text-accent-ink transition-transform">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>
      {trend && (
        <div className="relative z-10 mt-4 flex items-center gap-1.5">
          <span className={`font-mono text-sm font-bold ${trend.good ? 'text-good-text' : 'text-crit-text'}`}>
            {trend.value > 0 ? '+' : ''}{trend.value}%
          </span>
          <span className="text-xs text-ink-faint">{trend.label ?? trendLabel}</span>
        </div>
      )}
    </button>
  )
}