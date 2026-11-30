import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

interface Serie { label: string; data: number[]; cor: string }
interface Props { titulo: string; sub?: string; horizontal?: boolean; labels: string[]; series: Serie[] }

export default function BarChartCard({ titulo, sub, horizontal, labels, series }: Props) {
  const data = {
    labels,
    datasets: series.map((s) => ({ label: s.label, data: s.data, backgroundColor: s.cor })),
  }
  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-ink-primary">{titulo}</h3>
      {sub && <p className="text-xs text-ink-muted mb-3">{sub}</p>}
      <Bar data={data} options={{ indexAxis: horizontal ? 'y' : 'x', plugins: { legend: { display: series.length > 1 } } }} />
    </div>
  )
}
