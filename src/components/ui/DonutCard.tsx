import { Doughnut } from 'react-chartjs-2'
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js'

ChartJS.register(ArcElement, Tooltip, Legend)

interface Props {
  titulo: string
  iconLabel?: string
  fatias: Record<string, number>
  cores?: Record<string, string>
  centerLabel?: string
  semCard?: boolean
}

export default function DonutCard({ titulo, fatias, cores, centerLabel, semCard = false }: Props) {
  const labels = Object.keys(fatias)
  const values = Object.values(fatias)
  const total = values.reduce((soma, valor) => soma + valor, 0)
  const data = {
    labels,
    datasets: [{
      data: values,
      backgroundColor: labels.map((rotulo) => cores?.[rotulo] ?? '#2563eb'),
      borderColor: 'transparent',
      borderWidth: 3,
      hoverOffset: 5,
    }],
  }

  const grafico = (
    <>
      <div className="relative mx-auto h-[210px] w-full max-w-[260px]" role="img" aria-label={`${titulo || 'Gráfico'}: ${labels.map((rotulo) => `${rotulo} ${fatias[rotulo]}`).join(', ')}`}>
        <Doughnut
          data={data}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            cutout: '72%',
            animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 700 },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#081a33',
                padding: 12,
                cornerRadius: 10,
                titleFont: { family: 'Inter', size: 11, weight: 700 },
                bodyFont: { family: 'Inter', size: 12 },
                displayColors: false,
                callbacks: {
                  label: (contexto) => {
                    const valor = Number(contexto.raw ?? 0)
                    const percentual = total ? ((valor / total) * 100).toFixed(1).replace('.', ',') : '0'
                    return `${valor} item${valor === 1 ? '' : 's'} · ${percentual}%`
                  },
                },
              },
            },
          }}
        />
        {centerLabel && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-2xl font-extrabold tracking-[-0.04em] text-ink-primary">{centerLabel}</strong>
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-muted">itens</span>
          </div>
        )}
      </div>

      {labels.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {labels.map((rotulo) => (
            <div key={rotulo} className="flex min-w-0 items-center gap-2 text-[11px]">
              <span className="h-2 w-2 flex-none rounded-full" style={{ backgroundColor: cores?.[rotulo] ?? '#2563eb' }} />
              <span className="min-w-0 flex-1 truncate text-ink-secondary">{rotulo}</span>
              <strong className="text-ink-primary">{fatias[rotulo]}</strong>
            </div>
          ))}
        </div>
      )}
    </>
  )

  if (semCard) return grafico

  return (
    <div className="card p-5">
      {titulo && <h3 className="mb-3 text-sm font-semibold text-ink-primary">{titulo}</h3>}
      {grafico}
    </div>
  )
}
