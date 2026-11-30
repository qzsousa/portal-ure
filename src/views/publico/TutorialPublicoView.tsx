import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, FileText } from 'lucide-react'
import { obterTutorialPublico, type TutorialPublico } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'

export default function TutorialPublicoView() {
  const { id } = useParams()
  const [tutorial, setTutorial] = useState<TutorialPublico | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!id) return
    setCarregando(true)
    obterTutorialPublico(id).then(setTutorial).catch(() => setErro('Tutorial não encontrado.')).finally(() => setCarregando(false))
  }, [id])

  return (
    <PublicoLayout>
      {carregando && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      {erro && <div className="card p-6 text-center text-red">{erro}</div>}
      {tutorial && (
        <Reveal>
          <div className="card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue" />
              <h1 className="text-2xl font-bold text-ink-primary">{tutorial.titulo}</h1>
            </div>
            {tutorial.categoria && <span className="text-xs text-ink-muted">{tutorial.categoria.nome}</span>}
            <div className="prose max-w-none text-ink-secondary whitespace-pre-wrap">{tutorial.conteudo}</div>
            {(tutorial.anexos ?? []).length > 0 && (
              <div className="space-y-2">
                <h3 className="font-semibold text-ink-primary">Anexos</h3>
                {(tutorial.anexos ?? []).map((a, i) => (
                  <a key={i} href={a.url} target="_blank" rel="noreferrer" className="block text-sm text-blue hover:underline">{a.nome}</a>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      )}
    </PublicoLayout>
  )
}
