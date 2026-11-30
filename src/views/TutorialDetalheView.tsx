import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, BookOpen } from 'lucide-react'
import { obterTutorial } from '@/api/tutoriais'
import { Reveal } from '@/components/motion/Reveal'

export default function TutorialDetalheView() {
  const { id } = useParams()
  const [t, setT] = useState<any>(null)
  const [carregando, setCarregando] = useState(true)
  useEffect(() => {
    if (!id) return
    setCarregando(true)
    obterTutorial(id).then(setT).catch(() => {}).finally(() => setCarregando(false))
  }, [id])
  return (
    <div className="space-y-6">
      {carregando && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      {t && (
        <Reveal>
          <div className="card p-6 space-y-3">
            <h1 className="text-2xl font-bold text-ink-primary flex items-center gap-2"><BookOpen className="w-6 h-6 text-blue" />{t.titulo}</h1>
            <p className="text-ink-secondary whitespace-pre-wrap">{t.conteudo}</p>
          </div>
        </Reveal>
      )}
    </div>
  )
}
