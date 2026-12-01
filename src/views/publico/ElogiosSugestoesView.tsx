import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Heart, Lightbulb, Loader2, Send } from 'lucide-react'
import { enviarFeedbackPublico, listarEscolasPublico, type NovoFeedbackPayload, type TipoFeedback } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'
import { useUiStore } from '@/stores/ui'

const TIPOS: Array<{ valor: TipoFeedback; titulo: string; sub: string; icone: typeof Heart; cor: string }> = [
  { valor: 'ELOGIO', titulo: 'Elogio', sub: 'Reconhecer um bom atendimento', icone: Heart, cor: 'text-crit' },
  { valor: 'SUGESTAO', titulo: 'Sugestão', sub: 'Propor uma melhoria', icone: Lightbulb, cor: 'text-accent-text' },
]

export default function ElogiosSugestoesView() {
  const ui = useUiStore()
  const [tipo, setTipo] = useState<TipoFeedback>('ELOGIO')
  const [form, setForm] = useState({ nome: '', unidade: '', mensagem: '' })
  const [escolas, setEscolas] = useState<string[]>([])
  const [carregandoEscolas, setCarregandoEscolas] = useState(true)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    listarEscolasPublico()
      .then(setEscolas)
      .catch(() => ui.error('Não foi possível carregar a lista de escolas.'))
      .finally(() => setCarregandoEscolas(false))
  }, [])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    setErro('')
    if (form.mensagem.trim().length < 3) { setErro('Escreva sua mensagem (mínimo de 3 caracteres).'); return }
    setEnviando(true)
    try {
      const payload: NovoFeedbackPayload = { tipo, mensagem: form.mensagem.trim() }
      if (form.nome.trim()) payload.nome = form.nome.trim()
      if (form.unidade) payload.unidade = form.unidade
      await enviarFeedbackPublico(payload)
      setEnviado(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      ui.error('Não foi possível enviar agora. Tente novamente em instantes.')
    } finally {
      setEnviando(false)
    }
  }

  function enviarOutra() {
    setEnviado(false)
    setForm({ nome: '', unidade: '', mensagem: '' })
    setErro('')
  }

  return (
    <PublicoLayout>
      <AnimatePresence mode="wait">
        {enviado ? (
          <motion.div key="ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card mx-auto flex max-w-xl flex-col items-center gap-3 p-10 text-center">
            <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} className="flex h-16 w-16 items-center justify-center rounded-full bg-good/15 text-good"><CheckCircle2 className="h-8 w-8" /></motion.span>
            <h1 className="text-2xl font-extrabold text-ink">{tipo === 'ELOGIO' ? 'Elogio enviado!' : 'Sugestão enviada!'}</h1>
            <p className="text-sm text-ink-soft">Obrigado pelo seu retorno — ele ajuda a equipe de tecnologia da URE Leste 3 a atender cada vez melhor as escolas da região.</p>
            <button type="button" onClick={enviarOutra} className="btn btn-outline">Enviar outra mensagem</button>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto max-w-2xl space-y-5">
            <Reveal>
              <header>
                <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-ink">Elogios e sugestões</h1>
                <p className="mt-2 text-ink-soft">Gostou do atendimento ou tem uma ideia para melhorarmos? Conte para a gente — sua opinião chega diretamente à equipe de tecnologia (SETEC).</p>
              </header>
            </Reveal>
            <form noValidate onSubmit={(e) => void enviar(e)} className="card space-y-4 p-5 sm:p-6">
              <div role="radiogroup" aria-label="Tipo de mensagem" className="grid gap-2 sm:grid-cols-2">
                {TIPOS.map((t) => {
                  const ativo = tipo === t.valor
                  return (
                    <button key={t.valor} type="button" role="radio" aria-checked={ativo} onClick={() => setTipo(t.valor)} className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${ativo ? 'border-accent/70 bg-accent/10' : 'border-[var(--card-borda)] hover:border-accent/40'}`}>
                      <t.icone className={`h-5 w-5 ${t.cor}`} />
                      <span><strong className="block text-ink">{t.titulo}</strong><small className="text-ink-soft">{t.sub}</small></span>
                    </button>
                  )
                })}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="field">
                  <label htmlFor="es-nome">Seu nome <span className="font-normal text-ink-faint">(opcional)</span></label>
                  <input id="es-nome" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} className="input" placeholder="Ex.: Maria Silva" />
                </div>
                <div className="field">
                  <label htmlFor="es-unidade">Unidade escolar <span className="font-normal text-ink-faint">(opcional)</span></label>
                  <select id="es-unidade" value={form.unidade} onChange={(e) => setForm((f) => ({ ...f, unidade: e.target.value }))} className="input" disabled={carregandoEscolas}>
                    <option value="">{carregandoEscolas ? 'Carregando...' : '— Selecione a escola —'}</option>
                    {escolas.map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="es-mensagem">Mensagem *</label>
                <textarea id="es-mensagem" value={form.mensagem} onChange={(e) => setForm((f) => ({ ...f, mensagem: e.target.value }))} className="input min-h-32" rows={5} placeholder={tipo === 'ELOGIO' ? 'Conte o que aconteceu e quem atendeu você...' : 'Descreva sua sugestão com o máximo de detalhes...'} />
                {erro && <p role="alert" className="text-sm font-semibold text-crit-text">{erro}</p>}
              </div>
              <button type="submit" disabled={enviando} className="btn btn-primary ds-reflexo w-full sm:w-auto">
                {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {enviando ? 'Enviando...' : 'Enviar mensagem'}
              </button>
            </form>
            <p className="text-center text-sm text-ink-soft">Precisa de suporte técnico? <Link to="/chamado/novo" className="font-semibold text-blue hover:underline">Abrir um chamado</Link></p>
          </motion.div>
        )}
      </AnimatePresence>
    </PublicoLayout>
  )
}
