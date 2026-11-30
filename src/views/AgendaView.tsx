import { useState, useEffect } from 'react'
import { Loader2, CalendarDays } from 'lucide-react'
import { listarAtribuicoes } from '@/api/agenda'
import { Reveal } from '@/components/motion/Reveal'

export default function AgendaView() {
  const [items, setItems] = useState<any[]>([])
  const [carregando, setCarregando] = useState(false)
  useEffect(() => {
    setCarregando(true)
    listarAtribuicoes({}).then((r: any) => setItems(r.data ?? r ?? [])).catch(() => {}).finally(() => setCarregando(false))
  }, [])
  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-bold text-ink-primary flex items-center gap-2"><CalendarDays className="w-7 h-7 text-blue" /> Agenda</h1>
      </Reveal>
      {carregando && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-muted text-ink-secondary"><tr><th className="text-left p-3">Data</th><th className="text-left p-3">Técnico</th><th className="text-left p-3">Unidade</th></tr></thead>
          <tbody>
            {items.map((a, i) => (
              <tr key={i} className="border-t border-border">
                <td className="p-3">{a.data ?? a.dia}</td>
                <td className="p-3">{a.tecnico ?? a.tecnicoNome}</td>
                <td className="p-3">{a.unidade ?? a.escola}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
