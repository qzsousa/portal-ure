import { useState, useEffect } from 'react'
import { Loader2, Star } from 'lucide-react'
import { listarFeedbacks, getFeedbackStats } from '@/api/feedback'
import { Reveal } from '@/components/motion/Reveal'

export default function FeedbackView() {
  const [items, setItems] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [carregando, setCarregando] = useState(false)
  useEffect(() => {
    setCarregando(true)
    Promise.all([listarFeedbacks({}), getFeedbackStats()]).then(([f, s]) => {
      setItems((f as any).data ?? f ?? [])
      setStats(s)
    }).catch(() => {}).finally(() => setCarregando(false))
  }, [])
  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-bold text-ink-primary flex items-center gap-2"><Star className="w-7 h-7 text-gold" /> Elogios e Avaliações</h1>
      </Reveal>
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(stats).map(([k, v]) => (
            <div key={k} className="card p-4">
              <div className="text-xs text-ink-muted">{k}</div>
              <div className="text-2xl font-bold text-ink-primary">{String(v)}</div>
            </div>
          ))}
        </div>
      )}
      {carregando && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      <div className="space-y-3">
        {items.map((f, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink-primary">{f.nome ?? f.unidade ?? 'Anônimo'}</span>
              <span className="text-xs text-ink-muted">{f.tipo}</span>
            </div>
            <p className="text-sm text-ink-secondary mt-2">{f.mensagem}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
