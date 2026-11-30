import type { AtribuicaoAgenda } from '@/types'

interface Props {
  visitas: AtribuicaoAgenda[]
  nomeUnidade: string
}

const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const INTENSIDADES = [
  'border-line bg-paper-muted',
  'border-blue/20 bg-blue-soft',
  'border-blue/30 bg-blue/35',
  'border-blue/50 bg-blue/65',
  'border-blue bg-blue',
]

function inicioDoDia(data: Date) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate())
}

function chaveData(data: Date) {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

export function intervaloUltimas12Semanas() {
  const hoje = inicioDoDia(new Date())
  const inicio = new Date(hoje)
  inicio.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7) - 77)
  return { inicio: chaveData(inicio), fim: chaveData(hoje) }
}

function dataCompleta(data: Date) {
  return data.toLocaleDateString('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  })
}

export default function HeatmapCalendar({ visitas, nomeUnidade }: Props) {
  const { inicio, fim } = intervaloUltimas12Semanas()
  const dataInicio = new Date(`${inicio}T12:00:00`)
  const hoje = inicioDoDia(new Date())
  const visitasPorDia = new Map<string, AtribuicaoAgenda[]>()

  for (const visita of visitas) {
    const chave = visita.data.slice(0, 10)
    visitasPorDia.set(chave, [...(visitasPorDia.get(chave) ?? []), visita])
  }

  const semanas = Array.from({ length: 12 }, (_, semana) =>
    Array.from({ length: 7 }, (_, dia) => {
      const data = new Date(dataInicio)
      data.setDate(dataInicio.getDate() + semana * 7 + dia)
      return data
    }),
  )

  const totalDias = Array.from(visitasPorDia.keys()).filter((data) => data >= inicio && data <= fim).length
  const rotuloPeriodo = `${dataInicio.toLocaleDateString('pt-BR')} a ${hoje.toLocaleDateString('pt-BR')}`

  return (
    <section aria-labelledby="titulo-heatmap-visitas" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 id="titulo-heatmap-visitas" className="text-sm font-bold text-ink">Mapa de calor de visitas</h3>
          <p className="mt-1 text-xs text-ink-soft">Atribuições da agenda nas últimas 12 semanas · {rotuloPeriodo}</p>
        </div>
        <p className="font-mono text-xs font-semibold text-ink-soft" aria-live="polite">
          {visitas.length} {visitas.length === 1 ? 'visita' : 'visitas'} · {totalDias} {totalDias === 1 ? 'dia' : 'dias'}
        </p>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[540px] max-w-3xl">
          <div className="ml-10 grid grid-cols-12 gap-1" aria-hidden="true">
            {semanas.map((semana, indice) => {
              const anterior = indice > 0 ? semanas[indice - 1][0] : null
              const mostrarMes = !anterior || anterior.getMonth() !== semana[0].getMonth()
              return (
                <span key={chaveData(semana[0])} className="text-[10px] font-semibold text-ink-faint">
                  {mostrarMes ? semana[0].toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : ''}
                </span>
              )
            })}
          </div>

          <div className="mt-1 flex gap-2">
            <div className="grid w-8 flex-none grid-rows-7 gap-1" aria-hidden="true">
              {DIAS_SEMANA.map((dia) => (
                <span key={dia} className="flex h-5 items-center text-[10px] font-medium text-ink-faint sm:h-6">{dia}</span>
              ))}
            </div>
            <div
              className="grid flex-1 grid-flow-col grid-cols-12 grid-rows-7 gap-1"
              role="group"
              aria-label={`Calendário de visitas de ${nomeUnidade}, de ${rotuloPeriodo}`}
            >
              {semanas.flat().map((data) => {
                if (data > hoje) {
                  return <span key={chaveData(data)} className="h-5 rounded-[4px] sm:h-6" aria-hidden="true" />
                }
                const chave = chaveData(data)
                const visitasDia = visitasPorDia.get(chave) ?? []
                const quantidade = visitasDia.length
                const tecnicos = Array.from(new Set(visitasDia.map((visita) => visita.tecnicoNome).filter(Boolean)))
                const descricao = quantidade === 0
                  ? 'nenhuma visita agendada'
                  : `${quantidade} ${quantidade === 1 ? 'visita agendada' : 'visitas agendadas'}${tecnicos.length ? ` com ${tecnicos.join(', ')}` : ''}`
                return (
                  <span
                    key={chave}
                    role="img"
                    aria-label={`${dataCompleta(data)}: ${descricao}`}
                    title={`${data.toLocaleDateString('pt-BR')} — ${descricao}`}
                    className={`h-5 rounded-[4px] border sm:h-6 ${INTENSIDADES[Math.min(quantidade, 4)]}`}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-soft">
        <p>{totalDias === 0 ? 'Nenhuma visita agendada para esta unidade no período.' : 'Passe o cursor sobre um dia para consultar data e responsável.'}</p>
        <div className="flex items-center gap-1.5" aria-label="Legenda: intensidade por número de visitas no dia">
          <span className="mr-1">Menos</span>
          {['0', '1', '2', '3', '4 ou mais'].map((rotulo, indice) => (
            <span key={rotulo} className="flex items-center gap-1">
              <span className={`h-3 w-3 rounded-[3px] border ${INTENSIDADES[indice]}`} aria-hidden="true" />
              <span className="sr-only">{rotulo} visitas</span>
            </span>
          ))}
          <span className="ml-1">Mais</span>
        </div>
      </div>
    </section>
  )
}
