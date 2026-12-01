import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Cpu, Loader2, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw, Send, Sparkles, Trash2, X } from 'lucide-react'
import { MODELO_PADRAO, ROTULO_TOOL, conversarIa, limparCachesIa, listarModelosIa, mensagemErroIa, obterResumoIa, type MensagemChat } from '@/api/ia'
import { useAuthStore } from '@/stores/auth'

const CHAVE_CONVERSAS = 'chat-conversas'
const SUGESTOES = [
  'Quais escolas tem mais chamados abertos?',
  'Qual tecnico mais resolveu chamados?',
  'Escolas com mais equipamentos disponiveis',
  'Quantos chamados tem em aberto?',
  'Agende os tecnicos da lista na agenda',
]

interface Conversa { id: string; title: string; mensagens: MensagemChat[]; atualizado: number }

function lerConversas(): Conversa[] {
  try {
    const bruto = localStorage.getItem(CHAVE_CONVERSAS)
    const lista = bruto ? JSON.parse(bruto) : []
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

function novaConversaVazia(): Conversa {
  return { id: String(Date.now()), title: 'Nova conversa', mensagens: [], atualizado: Date.now() }
}

function formatarTexto(txt: string) {
  return txt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>')
}

function quando(ts: number) {
  const d = new Date(ts)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

function Logo({ className }: { className: string }) {
  return <img src="/logoCafeIA.png" alt="" className={className} />
}

export default function ChatIaView({ compacto = false }: { compacto?: boolean }) {
  const auth = useAuthStore()
  const nomeUsuario = (auth.user?.nome || 'Usuário').split(' ')[0]
  const [conversas, setConversas] = useState<Conversa[]>(() => {
    const lista = lerConversas()
    return lista.length ? lista : [novaConversaVazia()]
  })
  const [convId, setConvId] = useState(() => [...conversas].sort((a, b) => b.atualizado - a.atualizado)[0].id)
  const [entrada, setEntrada] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ferramenta, setFerramenta] = useState('')
  const [historicoAberto, setHistoricoAberto] = useState(!compacto)
  const [resumo, setResumo] = useState('')
  const [status, setStatus] = useState('')
  const [carregandoBase, setCarregandoBase] = useState(true)
  const [modelo, setModelo] = useState(MODELO_PADRAO)
  const [modelos, setModelos] = useState<string[]>([])
  const [carregandoModelos, setCarregandoModelos] = useState(false)
  const [painelModelos, setPainelModelos] = useState(false)
  const [buscaModelo, setBuscaModelo] = useState('')
  const fluxo = useRef<HTMLDivElement>(null)

  const atual = conversas.find((c) => c.id === convId) ?? conversas[0]
  const mensagens = atual?.mensagens ?? []
  const ordenadas = useMemo(() => [...conversas].sort((a, b) => b.atualizado - a.atualizado), [conversas])
  const modelosFiltrados = modelos.filter((m) => m.toLowerCase().includes(buscaModelo.trim().toLowerCase()))

  useEffect(() => {
    try { localStorage.setItem(CHAVE_CONVERSAS, JSON.stringify(conversas)) } catch { return }
  }, [conversas])

  useEffect(() => {
    requestAnimationFrame(() => { if (fluxo.current) fluxo.current.scrollTop = fluxo.current.scrollHeight })
  }, [mensagens.length, enviando])

  async function carregarBase(forcar = false) {
    setCarregandoBase(true)
    setStatus('Carregando base de dados...')
    const r = await obterResumoIa(forcar)
    setResumo(r.texto)
    setStatus(r.status)
    setCarregandoBase(false)
  }

  async function carregarModelos() {
    setCarregandoModelos(true)
    try {
      const lista = await listarModelosIa()
      setModelos(lista)
      setModelo((m) => (lista.length && !lista.includes(m) ? (lista.includes(MODELO_PADRAO) ? MODELO_PADRAO : lista[0]) : m))
    } catch {
      setModelos([])
    } finally {
      setCarregandoModelos(false)
    }
  }

  useEffect(() => {
    void carregarBase()
    void carregarModelos()
  }, [])

  function gravarMensagens(id: string, lista: MensagemChat[]) {
    setConversas((cs) => cs.map((c) => (c.id === id ? { ...c, mensagens: lista, atualizado: Date.now(), title: c.title === 'Nova conversa' && lista.length ? lista[0].content.slice(0, 30) : c.title } : c)))
  }

  function novaConversa() {
    const c = novaConversaVazia()
    setConversas((cs) => [c, ...cs])
    setConvId(c.id)
  }

  function excluirConversa(id: string) {
    const restantes = conversas.filter((c) => c.id !== id)
    if (!restantes.length) {
      const c = novaConversaVazia()
      setConversas([c])
      setConvId(c.id)
      return
    }
    setConversas(restantes)
    if (convId === id) setConvId([...restantes].sort((a, b) => b.atualizado - a.atualizado)[0].id)
  }

  async function enviar(texto = entrada) {
    const pergunta = texto.trim()
    if (enviando || !pergunta || !atual) return
    const id = atual.id
    const comPergunta: MensagemChat[] = [...mensagens, { role: 'user', content: pergunta }]
    setEntrada('')
    gravarMensagens(id, comPergunta)
    setEnviando(true)
    setFerramenta('')
    let resposta: MensagemChat
    try {
      resposta = await conversarIa(comPergunta, modelo, resumo, setFerramenta)
    } catch (e) {
      resposta = { role: 'assistant', content: mensagemErroIa(e) }
    }
    gravarMensagens(id, [...comPergunta, resposta])
    setEnviando(false)
  }

  function recarregar() {
    limparCachesIa()
    void carregarBase(true)
  }

  const aoEnviar = (e: FormEvent) => { e.preventDefault(); void enviar() }

  return (
    <div className={`flex overflow-hidden ${compacto ? 'h-full' : 'card h-[calc(100dvh-11rem)] min-h-[520px]'}`}>
      <aside className={`flex flex-none flex-col border-r border-line transition-all ${historicoAberto ? 'w-64' : 'w-12'} ${compacto && !historicoAberto ? 'hidden' : ''}`}>
        <button type="button" onClick={() => setHistoricoAberto((a) => !a)} className="icon-button m-1.5 h-9 min-h-0 w-9" aria-label={historicoAberto ? 'Recolher histórico' : 'Expandir histórico'}>
          {historicoAberto ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
        </button>
        {historicoAberto && (
          <div className="flex min-h-0 flex-1 flex-col">
            <header className="flex items-center justify-between gap-2 px-3 pb-3">
              <div className="flex items-center gap-2">
                <Logo className="h-9 w-9 rounded-xl" />
                <div className="leading-tight"><strong className="block text-sm text-ink">CaféIA</strong><small className="text-[11px] text-ink-faint">Portal URE Leste 3</small></div>
              </div>
              <button type="button" onClick={novaConversa} className="btn btn-outline min-h-8 px-2.5 text-xs"><Plus className="h-3.5 w-3.5" /> Nova</button>
            </header>
            <nav aria-label="Conversas salvas" className="thin-scrollbar flex-1 space-y-0.5 overflow-y-auto px-2">
              {ordenadas.map((c) => (
                <div key={c.id} className={`group flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm ${c.id === convId ? 'bg-accent/15 text-ink' : 'text-ink-soft hover:bg-[var(--campo-bg)]'}`}>
                  <button type="button" onClick={() => setConvId(c.id)} className="flex min-h-0 min-w-0 flex-1 items-center gap-2 text-left" aria-current={c.id === convId ? 'true' : undefined}>
                    <MessageSquare className="h-3.5 w-3.5 flex-none" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.title}</span><span className="text-[10.5px] text-ink-faint">{quando(c.atualizado)}</span></span>
                  </button>
                  <button type="button" onClick={() => excluirConversa(c.id)} className="icon-button h-7 min-h-0 w-7 opacity-60 hover:!text-crit group-hover:opacity-100" aria-label={`Excluir conversa ${c.title}`}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </nav>
            <footer className="border-t border-line p-2">
              <button type="button" onClick={recarregar} disabled={carregandoBase} className="btn btn-ghost w-full min-h-9 text-xs">
                <RefreshCw className={`h-3.5 w-3.5 ${carregandoBase ? 'animate-spin' : ''}`} /> {carregandoBase ? 'Carregando...' : 'Atualizar dados'}
              </button>
            </footer>
          </div>
        )}
      </aside>

      <section className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            {compacto && !historicoAberto && <button type="button" onClick={() => setHistoricoAberto(true)} className="icon-button h-8 min-h-0 w-8" aria-label="Expandir histórico"><PanelLeftOpen className="h-4 w-4" /></button>}
            <div><h1 className="text-lg font-extrabold text-ink">CaféIA</h1><p className="text-[11px] text-ink-faint">Assistente do portal</p></div>
          </div>
          <button type="button" onClick={() => { setPainelModelos((p) => !p); if (!modelos.length) void carregarModelos() }} disabled={carregandoModelos} className="btn btn-outline min-h-9 max-w-[60%] px-3 text-xs">
            <Cpu className="h-3.5 w-3.5 flex-none" /> Modelos NIM <span className="model-atual truncate font-mono text-[10.5px] text-ink-faint">{modelo}</span>
          </button>
          <AnimatePresence>
            {painelModelos && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="glass-strong absolute right-3 top-14 z-20 w-80 max-w-[calc(100%-1.5rem)] space-y-2 rounded-2xl p-3">
                <div className="flex items-center justify-between"><strong className="text-sm text-ink">Modelos disponíveis</strong><button type="button" onClick={() => setPainelModelos(false)} className="icon-button h-7 min-h-0 w-7" aria-label="Fechar lista de modelos"><X className="h-4 w-4" /></button></div>
                <input value={buscaModelo} onChange={(e) => setBuscaModelo(e.target.value)} className="model-search input" placeholder="Filtrar modelo..." spellCheck={false} aria-label="Filtrar modelo" />
                <div className="thin-scrollbar max-h-64 space-y-0.5 overflow-y-auto">
                  {modelosFiltrados.map((m) => (
                    <button key={m} type="button" onClick={() => { setModelo(m); setPainelModelos(false); setBuscaModelo('') }} className={`model-item block w-full min-h-0 truncate rounded-lg px-2 py-1.5 text-left font-mono text-xs ${m === modelo ? 'bg-accent/20 text-ink' : 'text-ink-soft hover:bg-[var(--campo-bg)]'}`}>{m}</button>
                  ))}
                  {carregandoModelos ? <p className="text-xs text-ink-faint">Carregando...</p> : !modelosFiltrados.length && <p className="text-xs text-ink-faint">Nenhum modelo encontrado.</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {status && (
          <div className="flex items-center gap-1.5 border-b border-line px-4 py-1.5 text-[11px] text-ink-faint" role="status">
            {carregandoBase ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 text-good" />} {status}
          </div>
        )}

        <div ref={fluxo} className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
          {!mensagens.length && (
            <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-8 text-center">
              <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}><Logo className="h-16 w-16 rounded-2xl" /></motion.div>
              <h2 className="text-2xl font-extrabold text-ink">Olá, {nomeUsuario}</h2>
              <p className="text-sm text-ink-soft">{carregandoBase ? 'Espere um pouco, o café já está passando!' : 'Pergunte sobre chamados, equipamentos, técnicos e escolas. Eu consulto os dois bancos de dados do portal.'}</p>
              {!carregandoBase && !compacto && (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {SUGESTOES.map((s) => <button key={s} type="button" onClick={() => void enviar(s)} className="rounded-full border border-[var(--card-borda)] bg-[var(--campo-bg)] px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-accent/60 hover:text-ink">{s}</button>)}
                </div>
              )}
            </div>
          )}
          {mensagens.map((m, i) => (
            <motion.article key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`msg ${m.role} flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <span className="flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-full bg-blue-soft text-xs font-bold text-blue">
                {m.role === 'user' ? nomeUsuario.charAt(0).toUpperCase() : <Logo className="h-8 w-8" />}
              </span>
              <div className={`flex max-w-[80%] flex-col gap-0.5 ${m.role === 'user' ? 'items-end' : ''}`}>
                <span className="text-[11px] font-semibold text-ink-faint">{m.role === 'user' ? nomeUsuario : 'CaféIA'}</span>
                <div className={`bubble rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'bg-accent text-[#081A33]' : 'bg-[var(--campo-bg)] text-ink'}`} dangerouslySetInnerHTML={{ __html: formatarTexto(m.content) }} />
              </div>
            </motion.article>
          ))}
          {enviando && (
            <article className="flex gap-2.5" aria-live="polite">
              <span className="h-8 w-8 flex-none overflow-hidden rounded-full"><Logo className="h-8 w-8" /></span>
              <div className="flex items-center gap-2 rounded-2xl bg-[var(--campo-bg)] px-3.5 py-2.5 text-xs text-ink-soft">
                <span className="flex gap-1">{[0, 1, 2].map((d) => <motion.i key={d} className="h-1.5 w-1.5 rounded-full bg-ink-faint" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: d * 0.2 }} />)}</span>
                {ROTULO_TOOL[ferramenta] || 'consultando os backends'}
              </div>
            </article>
          )}
        </div>

        <form onSubmit={aoEnviar} className="flex items-center gap-2 border-t border-line p-3">
          <label className="composer-field relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-text" />
            <input value={entrada} onChange={(e) => setEntrada(e.target.value)} disabled={enviando} className="input pl-10" placeholder="Ex.: quais escolas tem mais chamados abertos?" aria-label="Pergunta para a CaféIA" />
          </label>
          <button type="submit" disabled={enviando || !entrada.trim()} className="btn btn-primary h-11 w-11 min-h-0 p-0" aria-label="Enviar"><Send className="h-4 w-4" /></button>
        </form>
      </section>
    </div>
  )
}
