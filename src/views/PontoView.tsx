import { useEffect } from 'react'
import { usePontoStore } from '@/stores/ponto'
import { Reveal } from '@/components/motion/Reveal'
import { Clock } from 'lucide-react'

export default function PontoView() {
  const ponto = usePontoStore()
  useEffect(() => { ponto.carregar() }, [])
  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-bold text-ink-primary flex items-center gap-2"><Clock className="w-7 h-7 text-blue" /> Ponto</h1>
      </Reveal>
      <div className="card p-6">
        <p className="text-ink-secondary">Status: <strong>{ponto.status}</strong></p>
        <p className="text-ink-muted text-sm mt-2">Liberação: {ponto.liberado ? 'sim' : 'não'}</p>
      </div>
    </div>
  )
}
