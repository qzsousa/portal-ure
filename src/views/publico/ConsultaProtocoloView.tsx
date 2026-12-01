import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ClipboardList, Heart, Loader2, Mail, MessageSquareText, Paperclip, Search, SearchX, Send, Star } from 'lucide-react'
import { consultarChamadoPorProtocolo, avaliarChamadoPorProtocolo, type ChamadoPublico } from '@/api/publico'
import { rotuloStatusChamado } from '@/api/chamados'
import { Reveal } from '@/components/motion/Reveal'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import PublicoLayout from '@/components/publico/PublicoLayout'
import StatusPill from '@/components/ui/StatusPill'
import { ROTULO_TIPO_ATIVIDADE } from '@/types'

function formatarData(ts: string) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
function emailValido(v: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) }

export default function ConsultaProtocoloView() {
  const [sp] = useSearchParams()
  const [protocolo, setProtocolo] = useState('')
  const [email, setEmail] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroEmail, setErroEmail] = useState('')
  const [resultado, setResultado] = useState<ChamadoPublico | null>(null)
  const [emailConsultado, setEmailConsultado] = useState('')

  const [nota, setNota] = useState(0)
  const [notaHover, setNotaHover] = useState(0)
  const [comentario, setComentario] = useState('')
  const [enviandoAvaliacao, setEnviandoAvaliacao] = useState(false)
  const [erroAvaliacao, setErroAvaliacao] = useState('')
  const [avaliacaoEnviada, setAvaliacaoEnviada] = useState(0)

  useEffect(() => {
    const p = (sp.get('protocolo') || '').trim()
    const e = (sp.get('email') || '').trim()
    if (p) setProtocolo(p)
    if (e) setEmail(e)
    if (p && e && emailValido(e)) void consultar(p, e)
  }, [sp])

  const resolvido = useMemo(() => resultado?.status === 'RESOLVIDO', [resultado])
  const aguardandoResposta = useMemo(() => {
    const msgs = resultado?.mensagens ?? []
    return resultado?.status === 'COMUNICADO' && msgs.length > 0 && msgs[msgs.length - 1]?.tipo === 'PERGUNTA'
  }, [resultado])
  const notaExibida = notaHover || nota

  const reconsultar = useCallback(async () => {
    if (!resultado || buscando) return
    try {
      const r = await consultarChamadoPorProtocolo(protocolo, emailConsultado)
      setResultado(r)
    } catch { /* silent */ }
  }, [resultado, buscando, protocolo, emailConsultado])

  useAutoRefresh(reconsultar, AUTO_REFRESH_MS.rapido, !!resultado)

  async function consultar(p: string, e: string) {
    setErro(''); setErroEmail(''); setErroAvaliacao(''); setNotaHover(0)
    setBuscando(true)
    try {
      const r = await consultarChamadoPorProtocolo(p, e)
      setResultado(r); setEmailConsultado(e)
      setNota(r.avaliacao?.nota ?? 0); setComentario(r.avaliacao?.comentario ?? '')
      setAvaliacaoEnviada(r.avaliacao?.nota ?? 0)
    } catch (err: any) {
      const status = err?.response?.status
      if (status === 404) setErro('Chamado não encontrado. Confira o número do protocolo e o e-mail usados na abertura.')
      else if (status === 400) setErro('Informe o protocolo e o e-mail para consultar o chamado.')
      else setErro('Não foi possível consultar agora. Verifique sua conexão e tente novamente.')
      setResultado(null)
    } finally {
      setBuscando(false)
    }
  }

  const buscar = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setErro(''); setErroEmail('')
    if (!protocolo.trim()) { setErro('Informe o número do protocolo.'); return }
    if (!email.trim()) { setErroEmail('Informe o e-mail usado na abertura do chamado.'); return }
    if (!emailValido(email.trim())) { setErroEmail('Informe um e-mail válido (ex.: nome@educacao.sp.gov.br).'); return }
    await consultar(protocolo.trim(), email.trim())
  }

  const enviarAvaliacao = async () => {
    if (nota < 1) { setErroAvaliacao('Escolha uma nota de 1 a 5 estrelas.'); return }
    setEnviandoAvaliacao(true); setErroAvaliacao('')
    try {
      await avaliarChamadoPorProtocolo(protocolo.trim(), emailConsultado, { nota, comentario: comentario.trim() || undefined })
      setAvaliacaoEnviada(nota)
    } catch (err: any) {
      const status = err?.response?.status
      if (status === 409) setErroAvaliacao('Este chamado já recebeu uma avaliação. Obrigado pelo retorno!')
      else if (status === 400) setErroAvaliacao('Este chamado ainda não está disponível para avaliação.')
      else setErroAvaliacao('Não foi possível enviar sua avaliação agora. Tente novamente.')
    } finally {
      setEnviandoAvaliacao(false)
    }
  }

  return (
    <PublicoLayout>
      <Reveal>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-ink-primary">Consultar chamado</h1>
          <p className="text-ink-muted mt-1">Acompanhe o andamento do seu chamado pelo protocolo e e-mail.</p>
        </div>
      </Reveal>

      <div className="card p-6 mb-6">
        <form onSubmit={buscar} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-1">
            <label className="text-sm font-medium text-ink-secondary">Protocolo</label>
            <input value={protocolo} onChange={(e) => setProtocolo(e.target.value)} className="input mt-1" placeholder="Ex.: 2024/00123" />
          </div>
          <div className="md:col-span-1">
            <label className="text-sm font-medium text-ink-secondary">E-mail</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className={`input mt-1 ${erroEmail ? 'border-red' : ''}`} placeholder="voce@educacao.sp.gov.br" />
            {erroEmail && <p className="text-xs text-red mt-1">{erroEmail}</p>}
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={buscando} className="btn-primary w-full justify-center">
              {buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Consultar
            </button>
          </div>
        </form>
        {erro && <p className="text-sm text-red mt-3 flex items-center gap-2"><SearchX className="w-4 h-4" />{erro}</p>}
        <p className="text-xs text-ink-muted mt-3 flex items-center gap-1"><Mail className="w-3 h-3" /> Use o mesmo e-mail informado na abertura.</p>
      </div>

      <AnimatePresence>
        {resultado && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue" />
                <span className="font-mono text-sm text-ink-primary">{resultado.protocolo}</span>
              </div>
              <StatusPill status={rotuloStatusChamado(resultado.status)} />
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><dt className="text-ink-muted">Unidade</dt><dd className="text-ink-primary font-medium">{resultado.unidade}</dd></div>
              <div><dt className="text-ink-muted">Solicitante</dt><dd className="text-ink-primary font-medium">{resultado.solicitante}</dd></div>
              <div><dt className="text-ink-muted">Tipo</dt><dd className="text-ink-primary font-medium">{resultado.tipo}</dd></div>
              <div><dt className="text-ink-muted">Aberto em</dt><dd className="text-ink-primary font-medium">{formatarData(resultado.timestamp)}</dd></div>
              <div><dt className="text-ink-muted">Última atualização</dt><dd className="text-ink-primary font-medium">{formatarData(resultado.ultimaAtualizacao)}</dd></div>
              {resultado.reaberturas > 0 && <div><dt className="text-ink-muted">Reaberturas</dt><dd className="text-ink-primary font-medium">{resultado.reaberturas}</dd></div>}
            </dl>

            <div>
              <h3 className="text-sm font-semibold text-ink-primary mb-1">O que foi relatado</h3>
              <p className="text-sm text-ink-secondary whitespace-pre-wrap">{resultado.descricao}</p>
            </div>

            {(resultado.anexoUrl || (resultado.anexos ?? []).length > 0) && (
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-ink-primary">Anexos</h3>
                {resultado.anexoUrl && (
                  <a href={resultado.anexoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-blue hover:underline">
                    <Paperclip className="w-4 h-4" /> Anexo da abertura
                  </a>
                )}
                <ul className="space-y-1">
                  {(resultado.anexos ?? []).map((an) => (
                    <li key={an.url} className="flex flex-wrap items-center gap-x-2 text-sm">
                      <a href={an.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-blue hover:underline"><Paperclip className="w-4 h-4" /> {an.nome}</a>
                      {an.pergunta && <span className="text-xs text-ink-muted">respondendo a “{an.pergunta}”</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(resultado.atividades ?? []).length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-ink-primary mb-2">Atendimento</h3>
                <div className="space-y-2">
                  {(resultado.atividades ?? []).map((a) => (
                    <div key={a.id} className="p-3 rounded-xl bg-surface-muted">
                      <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                        <span><strong className="text-ink-secondary">{ROTULO_TIPO_ATIVIDADE[a.tipo] ?? a.tipo}</strong> · {a.autorNome}</span>
                        <span>{formatarData(a.criadoEm)}</span>
                      </div>
                      <p className="text-sm text-ink-secondary whitespace-pre-wrap">{a.texto}</p>
                      {(a.anexos ?? []).map((an, i) => (
                        <a key={i} href={an.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue hover:underline mt-1">
                          <Paperclip className="w-3 h-3" /> {an.nome}
                        </a>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {resultado.descricaoResolucao && (
              <div className="p-3 rounded-xl bg-green-soft/40 border border-green/20">
                <h3 className="text-sm font-semibold text-green mb-1">Resposta da equipe</h3>
                <p className="text-sm text-ink-secondary whitespace-pre-wrap">{resultado.descricaoResolucao}</p>
              </div>
            )}

            {(resultado.mensagens ?? []).length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-ink-primary mb-2 flex items-center gap-2">
                  <MessageSquareText className="w-4 h-4" /> Conversa com a matriz
                </h3>
                {aguardandoResposta && (
                  <div className="text-xs text-yellow mb-2">Aguardando sua resposta.</div>
                )}
                <div className="space-y-2">
                  {(resultado.mensagens ?? []).map((m) => (
                    <div key={m.id} className={`p-3 rounded-xl ${m.tipo === 'PERGUNTA' ? 'bg-blue-soft/40' : 'bg-surface-muted'}`}>
                      <div className="flex items-center justify-between text-xs text-ink-muted mb-1">
                        <span>{m.autorNome}</span>
                        <span>{formatarData(m.createdAt)}</span>
                      </div>
                      <p className="text-sm text-ink-secondary whitespace-pre-wrap">{m.texto}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {resolvido && (
              <div className="border-t border-border pt-4">
                {avaliacaoEnviada ? (
                  <div className="text-center">
                    <Heart className="w-8 h-8 text-red mx-auto mb-2" />
                    <p className="text-sm text-ink-primary font-medium">Obrigado pela avaliação!</p>
                    <div className="flex justify-center gap-1 mt-2">
                      {[1,2,3,4,5].map((n) => (
                        <Star key={n} className={`w-5 h-5 ${n <= avaliacaoEnviada ? 'text-gold fill-gold' : 'text-ink-muted'}`} />
                      ))}
                    </div>
                    {comentario && <p className="text-sm text-ink-muted mt-2 italic">"{comentario}"</p>}
                  </div>
                ) : resultado.avaliacao ? (
                  <div className="text-center">
                    <div className="flex justify-center gap-1">
                      {[1,2,3,4,5].map((n) => (
                        <Star key={n} className={`w-5 h-5 ${n <= (resultado.avaliacao?.nota ?? 0) ? 'text-gold fill-gold' : 'text-ink-muted'}`} />
                      ))}
                    </div>
                    {resultado.avaliacao.comentario && <p className="text-sm text-ink-muted mt-2 italic">"{resultado.avaliacao.comentario}"</p>}
                  </div>
                ) : (
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary mb-2">Avalie o atendimento</h3>
                    <div className="flex gap-1 mb-3">
                      {[1,2,3,4,5].map((n) => (
                        <button key={n} type="button" onMouseEnter={() => setNotaHover(n)} onMouseLeave={() => setNotaHover(0)} onClick={() => setNota(n)}>
                          <Star className={`w-7 h-7 transition ${n <= notaExibida ? 'text-gold fill-gold' : 'text-ink-muted'}`} />
                        </button>
                      ))}
                    </div>
                    <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} className="input" rows={3} placeholder="Comentário (opcional)" />
                    {erroAvaliacao && <p className="text-sm text-red mt-2">{erroAvaliacao}</p>}
                    <button onClick={enviarAvaliacao} disabled={enviandoAvaliacao} className="btn-primary mt-3">
                      {enviandoAvaliacao ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar avaliação
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="text-center mt-6">
        <Link to="/chamado/novo" className="text-sm text-blue hover:underline">Abrir um novo chamado</Link>
      </div>
    </PublicoLayout>
  )
}
