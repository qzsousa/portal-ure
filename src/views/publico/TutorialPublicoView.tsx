import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import type { AxiosError } from 'axios'
import { Check, Eye, Link2, Paperclip, SearchX } from 'lucide-react'
import { linkPublicoTutorial, obterTutorialPublico, type TutorialPublico } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'
import { formatDateTime } from '@/utils/format'

export default function TutorialPublicoView() {
  const { id = '' } = useParams()
  const [tutorial, setTutorial] = useState<TutorialPublico | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [naoEncontrado, setNaoEncontrado] = useState(false)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    setCarregando(true)
    setNaoEncontrado(false)
    obterTutorialPublico(id)
      .then(setTutorial)
      .catch((e) => { setTutorial(null); setNaoEncontrado((e as AxiosError).response?.status === 404) })
      .finally(() => setCarregando(false))
  }, [id])

  async function copiarLink() {
    if (!tutorial) return
    try {
      await navigator.clipboard.writeText(linkPublicoTutorial(tutorial.id))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <PublicoLayout>
      {carregando ? (
        <div className="space-y-3"><div className="skeleton h-32" /><div className="skeleton h-64" /></div>
      ) : !tutorial ? (
        <div className="card flex flex-col items-center gap-2 p-10 text-center">
          <SearchX className="h-7 w-7 text-ink-faint" />
          <strong className="text-ink">{naoEncontrado ? 'Tutorial não encontrado.' : 'Não foi possível carregar o tutorial.'}</strong>
          <span className="text-sm text-ink-soft">{naoEncontrado ? 'Confira o link recebido ou peça um novo para a equipe de TI.' : 'Verifique sua conexão e tente novamente.'}</span>
        </div>
      ) : (
        <Reveal>
          <article className="card space-y-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--campo-bg)] px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                <span className="h-2 w-2 rounded-full" style={{ background: tutorial.categoria.cor || '#081a33' }} /> {tutorial.categoria.nome}
              </span>
              <button type="button" onClick={() => void copiarLink()} className="btn btn-outline min-h-9 px-3 text-xs">
                {copiado ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />} {copiado ? 'Link copiado!' : 'Copiar link'}
              </button>
            </div>
            <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink">{tutorial.titulo}</h1>
            {tutorial.subtitulo && <p className="text-ink-soft">{tutorial.subtitulo}</p>}
            <p className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
              <span>{tutorial.criadoPor}</span><span>•</span><span>{formatDateTime(tutorial.createdAt)}</span><span>•</span>
              <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {tutorial.visualizacoes} visualizações</span>
            </p>
            <p className="whitespace-pre-wrap leading-relaxed text-ink">{tutorial.conteudo}</p>
            {tutorial.anexos.length > 0 && (
              <div className="space-y-2 border-t border-line pt-4">
                <h2 className="font-bold text-ink">Anexos ({tutorial.anexos.length})</h2>
                <ul className="space-y-1.5">
                  {tutorial.anexos.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 text-sm">
                      <Paperclip className="h-4 w-4 text-ink-faint" />
                      <a href={a.url} target="_blank" rel="noopener" className="font-semibold text-blue hover:underline">{a.nome}</a>
                      {a.tipo && <span className="text-xs text-ink-faint">{a.tipo}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        </Reveal>
      )}
    </PublicoLayout>
  )
}
