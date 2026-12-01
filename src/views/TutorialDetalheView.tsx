import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import type { AxiosError } from 'axios'
import { ArrowLeft, Eye, Heart, Link2, Loader2, Paperclip, Pencil, Reply, Send, Trash2 } from 'lucide-react'
import { linkPublicoTutorial } from '@/api/publico'
import {
  criarComentarioTutorial, curtirComentarioTutorial, curtirTutorial, excluirComentarioTutorial, excluirTutorial, listarCategoriasTutorial,
  listarComentariosTutorial, obterCurtidasTutorial, obterTutorial, type ComentarioTutorial, type Tutorial, type TutorialCategoria,
} from '@/api/tutoriais'
import { Reveal } from '@/components/motion/Reveal'
import TutorialFormModal from '@/components/tutoriais/TutorialFormModal'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDateTime } from '@/utils/format'

function mapearComentarios(lista: ComentarioTutorial[], id: string, f: (c: ComentarioTutorial) => ComentarioTutorial | null): ComentarioTutorial[] {
  return lista.flatMap((c) => {
    if (c.id === id) { const r = f(c); return r ? [r] : [] }
    return [{ ...c, respostas: mapearComentarios(c.respostas, id, f) }]
  })
}

function BotaoCurtir({ curtido, total, rotulo, ocupado, aoClicar }: { curtido: boolean; total: number; rotulo: string; ocupado?: boolean; aoClicar: () => void }) {
  return (
    <button type="button" onClick={aoClicar} disabled={ocupado} aria-pressed={curtido} aria-label={`${rotulo} (${total})`} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors ${curtido ? 'bg-crit-soft text-crit' : 'text-ink-soft hover:bg-[var(--campo-bg)]'}`}>
      <motion.span key={String(curtido)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
        <Heart className={`h-4 w-4 ${curtido ? 'fill-current' : ''}`} />
      </motion.span>
      {total}
    </button>
  )
}

export default function TutorialDetalheView() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const auth = useAuthStore()
  const ui = useUiStore()
  const [tutorial, setTutorial] = useState<Tutorial | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [excluindo, setExcluindo] = useState(false)
  const [formAberto, setFormAberto] = useState(false)
  const [categorias, setCategorias] = useState<TutorialCategoria[]>([])
  const [curtidas, setCurtidas] = useState({ total: 0, curtido: false })
  const [curtindo, setCurtindo] = useState(false)
  const [comentarios, setComentarios] = useState<ComentarioTutorial[]>([])
  const [carregandoComentarios, setCarregandoComentarios] = useState(false)
  const [novoComentario, setNovoComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [respondendo, setRespondendo] = useState<string | null>(null)
  const [textoResposta, setTextoResposta] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const t = await obterTutorial(id)
      setTutorial(t)
      setCarregandoComentarios(true)
      try {
        const [c, lista] = await Promise.all([obterCurtidasTutorial(t.id), listarComentariosTutorial(t.id)])
        setCurtidas(c)
        setComentarios(lista)
      } catch {
        setComentarios([])
      } finally {
        setCarregandoComentarios(false)
      }
    } catch (e) {
      setTutorial(null)
      if ((e as AxiosError).response?.status === 404) {
        ui.error(apiError(e, 'Tutorial não encontrado.'))
        navigate('/tutoriais', { replace: true })
        return
      }
      const msg = apiError(e, 'Não foi possível carregar o tutorial.')
      setErro(msg)
      ui.error(msg)
    } finally {
      setCarregando(false)
    }
  }, [id])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { if (auth.isAdmin) listarCategoriasTutorial().then(setCategorias).catch(() => setCategorias([])) }, [auth.isAdmin])

  async function curtir() {
    if (!tutorial || curtindo) return
    setCurtindo(true)
    try {
      setCurtidas(await curtirTutorial(tutorial.id))
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível atualizar a curtida.'))
    } finally {
      setCurtindo(false)
    }
  }

  async function publicar(parentId: string | null) {
    if (!tutorial) return
    const texto = (parentId ? textoResposta : novoComentario).trim()
    if (!texto) return
    setEnviando(true)
    try {
      const criado = await criarComentarioTutorial(tutorial.id, { texto, parentId })
      if (parentId) {
        setComentarios((l) => mapearComentarios(l, parentId, (c) => ({ ...c, respostas: [criado, ...c.respostas] })))
        setTextoResposta('')
        setRespondendo(null)
      } else {
        setComentarios((l) => [criado, ...l])
        setNovoComentario('')
      }
      ui.success('Comentário publicado.')
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível publicar o comentário.'))
    } finally {
      setEnviando(false)
    }
  }

  async function curtirComentario(c: ComentarioTutorial) {
    try {
      const r = await curtirComentarioTutorial(c.id)
      setComentarios((l) => mapearComentarios(l, c.id, (x) => ({ ...x, curtidoPorMim: r.curtido, curtidasCount: r.total })))
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível curtir o comentário.'))
    }
  }

  async function removerComentario(c: ComentarioTutorial) {
    if (!window.confirm('Excluir este comentário?')) return
    try {
      await excluirComentarioTutorial(c.id)
      setComentarios((l) => mapearComentarios(l, c.id, () => null))
      ui.success('Comentário excluído.')
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível excluir o comentário.'))
    }
  }

  async function copiarLink() {
    if (!tutorial) return
    try {
      await navigator.clipboard.writeText(linkPublicoTutorial(tutorial.id))
      ui.success('Link público copiado!')
    } catch {
      ui.error('Não foi possível copiar o link.')
    }
  }

  async function excluir() {
    if (!tutorial || !window.confirm('Excluir este tutorial?')) return
    setExcluindo(true)
    try {
      await excluirTutorial(tutorial.id)
      ui.success('Tutorial excluído.')
      navigate('/tutoriais', { replace: true })
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível excluir o tutorial.'))
    } finally {
      setExcluindo(false)
    }
  }

  const cabecalhoComentario = (c: ComentarioTutorial) => (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <strong className="text-sm text-ink">{c.autorNome}</strong>
      <span className="text-[11px] text-ink-faint">{formatDateTime(c.createdAt)}</span>
    </div>
  )

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-28">
      <Link to="/tutoriais" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" /> Voltar para tutoriais</Link>

      {carregando ? (
        <div className="space-y-3"><div className="skeleton h-40" /><div className="skeleton h-64" /></div>
      ) : erro ? (
        <div className="card p-8 text-center"><strong className="block text-ink">Não foi possível carregar o tutorial.</strong><span className="text-sm text-ink-soft">{erro}</span></div>
      ) : tutorial ? (
        <>
          <Reveal>
            <header className="card space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--campo-bg)] px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                  <span className="h-2 w-2 rounded-full" style={{ background: tutorial.categoria.cor || '#081a33' }} /> {tutorial.categoria.nome}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copiarLink()} className="btn btn-outline min-h-10" title="Copiar link público (abre sem login)"><Link2 className="h-4 w-4" /> Copiar link público</button>
                  {auth.isAdmin && (
                    <>
                      <button type="button" onClick={() => setFormAberto(true)} className="btn btn-outline min-h-10"><Pencil className="h-4 w-4" /> Editar</button>
                      <button type="button" disabled={excluindo} onClick={() => void excluir()} className="btn min-h-10 border-crit/40 bg-crit-soft text-crit-text"><Trash2 className="h-4 w-4" /> Excluir</button>
                    </>
                  )}
                </div>
              </div>
              <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink">{tutorial.titulo}</h1>
              {tutorial.subtitulo && <p className="text-ink-soft">{tutorial.subtitulo}</p>}
              <p className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                <span>{tutorial.criadoPor}</span><span>•</span><span>{formatDateTime(tutorial.createdAt)}</span><span>•</span>
                <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {tutorial.visualizacoes} visualizações</span>
              </p>
            </header>
          </Reveal>

          <section className="card p-5 sm:p-6">
            <p className="whitespace-pre-wrap leading-relaxed text-ink">{tutorial.conteudo}</p>
          </section>

          {tutorial.anexos.length > 0 && (
            <section className="card space-y-2 p-5">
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
            </section>
          )}

          <section className="card space-y-4 p-5">
            <BotaoCurtir curtido={curtidas.curtido} total={curtidas.total} rotulo="Curtir tutorial" ocupado={curtindo} aoClicar={() => void curtir()} />
            <h2 className="font-bold text-ink">Comentários ({comentarios.length})</h2>
            <div className="space-y-2">
              <textarea value={novoComentario} onChange={(e) => setNovoComentario(e.target.value)} className="input min-h-20" rows={3} placeholder="Escreva um comentário..." aria-label="Novo comentário" />
              <button type="button" disabled={enviando} onClick={() => void publicar(null)} className="btn btn-primary">
                {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Publicar comentário
              </button>
            </div>
            {carregandoComentarios ? <div className="skeleton h-20" /> : comentarios.length ? (
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {comentarios.map((c) => (
                    <motion.li key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="space-y-2 rounded-2xl bg-[var(--campo-bg)] p-3">
                      {cabecalhoComentario(c)}
                      <p className="whitespace-pre-wrap text-sm text-ink">{c.texto}</p>
                      <div className="flex flex-wrap items-center gap-1">
                        <BotaoCurtir curtido={c.curtidoPorMim} total={c.curtidasCount} rotulo={`Curtir comentário de ${c.autorNome}`} aoClicar={() => void curtirComentario(c)} />
                        <button type="button" onClick={() => { setRespondendo(respondendo === c.id ? null : c.id); setTextoResposta('') }} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-ink-soft hover:bg-[var(--card-bg)]"><Reply className="h-3.5 w-3.5" /> Responder</button>
                        {auth.isAdmin && <button type="button" onClick={() => void removerComentario(c)} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-crit hover:bg-crit-soft"><Trash2 className="h-3.5 w-3.5" /> Excluir</button>}
                      </div>
                      {respondendo === c.id && (
                        <div className="space-y-2">
                          <textarea value={textoResposta} onChange={(e) => setTextoResposta(e.target.value)} className="input min-h-16" rows={2} placeholder="Escreva uma resposta..." aria-label={`Resposta a ${c.autorNome}`} />
                          <div className="flex gap-2">
                            <button type="button" disabled={enviando} onClick={() => void publicar(c.id)} className="btn btn-primary min-h-10"><Send className="h-4 w-4" /> Responder</button>
                            <button type="button" onClick={() => setRespondendo(null)} className="btn btn-ghost min-h-10">Cancelar</button>
                          </div>
                        </div>
                      )}
                      {c.respostas.length > 0 && (
                        <ul className="space-y-2 border-l-2 border-accent/40 pl-3">
                          {c.respostas.map((r) => (
                            <li key={r.id} className="space-y-1">
                              {cabecalhoComentario(r)}
                              <p className="whitespace-pre-wrap text-sm text-ink">{r.texto}</p>
                              <BotaoCurtir curtido={r.curtidoPorMim} total={r.curtidasCount} rotulo={`Curtir resposta de ${r.autorNome}`} aoClicar={() => void curtirComentario(r)} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : <p className="text-sm text-ink-faint">Nenhum comentário ainda. Seja o primeiro!</p>}
          </section>
        </>
      ) : null}

      {formAberto && tutorial && (
        <TutorialFormModal
          tutorial={tutorial}
          categorias={categorias}
          fechar={() => setFormAberto(false)}
          salvo={() => void carregar()}
          categoriaCriada={(c) => setCategorias((l) => (l.some((x) => x.id === c.id) ? l : [...l, c]))}
        />
      )}
    </div>
  )
}
