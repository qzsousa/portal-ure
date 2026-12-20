import { Hash, MapPin, Tag } from 'lucide-react'
import { iconeCategoria } from '@/utils/iconeCategoria'
import StatusPill from '@/components/ui/StatusPill'
import type { Equipamento } from '@/types'

function tomStatus(status: string) {
  const valor = status.toLocaleLowerCase('pt-BR')
  if (valor.includes('dispon')) return 'border-l-good'
  if (valor.includes('manuten') || valor.includes('verifica')) return 'border-l-warn'
  if (valor.includes('quebrad') || valor.includes('inserv')) return 'border-l-crit'
  return 'border-l-blue'
}

export default function EquipamentoCard({ equipamento }: { equipamento: Equipamento }) {
  const Icone = iconeCategoria(equipamento.categoria)
  return (
    <article className={`card border-l-4 p-4 ${tomStatus(equipamento.status)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-soft text-blue">
            <Icone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-ink">{equipamento.categoria}</h3>
            <p className="truncate text-xs text-ink-soft">{equipamento.marca} {equipamento.modelo}</p>
          </div>
        </div>
        <StatusPill status={equipamento.status} />
      </div>
      <dl className="mt-4 space-y-2 text-xs">
        <div className="flex items-center gap-2 text-ink-soft">
          <Hash className="h-3.5 w-3.5 flex-none text-ink-faint" aria-hidden="true" />
          <dt className="sr-only">Patrimônio ou número de série</dt>
          <dd className="font-mono text-ink">{equipamento.patrimonio || equipamento.numeroSerie || 'Não informado'}</dd>
        </div>
        <div className="flex items-start gap-2 text-ink-soft">
          <MapPin className="mt-0.5 h-3.5 w-3.5 flex-none text-ink-faint" aria-hidden="true" />
          <dt className="sr-only">Unidade</dt>
          <dd>{equipamento.unidade}</dd>
        </div>
        {equipamento.numeroEtiqueta && (
          <div className="flex items-center gap-2 text-ink-soft">
            <Tag className="h-3.5 w-3.5 flex-none text-ink-faint" aria-hidden="true" />
            <dt className="sr-only">Etiqueta</dt>
            <dd className="font-mono">{equipamento.numeroEtiqueta}</dd>
          </div>
        )}
      </dl>
    </article>
  )
}
