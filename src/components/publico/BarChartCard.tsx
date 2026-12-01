import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

interface Serie { label: string; data: number[]; cor: string }
interface Props { titulo: string; sub?: string; horizontal?: boolean; empilhado?: boolean; labels: string[]; series: Serie[] }

export default function BarChartCard({ titulo, sub, horizontal, empilhado, labels, series }: Props) {
  const data = {
    labels,
    datasets: series.map((s) => ({ label: s.label, data: s.data, backgroundColor: s.cor, borderRadius: 6 })),
  }
  const eixos = empilhado ? { x: { stacked: true }, y: { stacked: true } } : undefined
  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-ink-primary">{titulo}</h3>
      {sub && <p className="text-xs text-ink-muted mb-3">{sub}</p>}
      <Bar data={data} options={{ indexAxis: horizontal ? 'y' : 'x', scales: eixos, plugins: { legend: { display: series.length > 1 } } }} aria-label={titulo} role="img" />
    </div>
  )
}
