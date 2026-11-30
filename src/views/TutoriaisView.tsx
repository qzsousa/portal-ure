import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, BookOpen } from 'lucide-react'
import { listarTutoriais, type Tutorial } from '@/api/tutoriais'
import { Reveal } from '@/components/motion/Reveal'

export default function TutoriaisView() {
  const [items, setItems] = useState<Tutorial[]>([])
  const [carregando, setCarregando] = useState(false)
  useEffect(() => {
    setCarregando(true)
    listarTutoriais({}).then((r) => setItems(r.data ?? (r as any).items ?? [])).catch(() => {}).finally(() => setCarregando(false))
  }, [])
  return (
    <div className="space-y-6">
      <Reveal>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-ink-primary flex items-center gap-2"><BookOpen className="w-7 h-7 text-blue" /> Tutoriais</h1>
            <p className="text-ink-muted mt-1">Base de conhecimento</p>
          </div>
        </div>
      </Reveal>
      {carregando && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((t) => (
          <div key={t.id} className="card p-5 hover:shadow-lift transition">
            <h3 className="font-semibold text-ink-primary">{t.titulo}</h3>
            <p className="text-sm text-ink-muted mt-1">{t.subtitulo}</p>
            <Link to={`/tutorial-detalhe/${t.id}`} className="text-sm text-blue hover:underline mt-3 inline-block">Abrir</Link>
          </div>
        ))}
      </div>
    </div>
  )
}
