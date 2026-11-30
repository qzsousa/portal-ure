import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Heart, Loader2, Send, Star } from 'lucide-react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { enviarFeedbackPublico, type NovoFeedbackPayload } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'

export default function ElogiosSugestoesView() {
  const ui = useUiStore()
  const [sp] = useSearchParams()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [unidade, setUnidade] = useState('')
  const [tipo, setTipo] = useState<'ELOGIO' | 'SUGESTAO'>('ELOGIO')
  const [mensagem, setMensagem] = useState('')
  const [nota, setNota] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    const u = sp.get('unidade'); if (u) setUnidade(u)
  }, [sp])

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mensagem.trim()) { ui.error('Escreva sua mensagem.'); return }
    setEnviando(true)
    try {
      const payload: NovoFeedbackPayload = { nome: nome.trim() || undefined, unidade: unidade.trim() || undefined, tipo, mensagem: mensagem.trim() }
      await enviarFeedbackPublico(payload)
      setEnviado(true)
    } catch (err) {
      ui.error(apiError(err, 'Não foi possível enviar.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PublicoLayout>
      <Reveal>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-ink-primary">Elogios e sugestões</h1>
          <p className="text-ink-muted mt-1">Sua opinião ajuda a melhorar o atendimento.</p>
        </div>
      </Reveal>
      {enviado ? (
        <div className="card p-8 text-center space-y-3">
          <Heart className="w-12 h-12 text-red mx-auto" />
          <h2 className="text-xl font-bold text-ink-primary">Obrigado!</h2>
          <p className="text-ink-secondary">Seu feedback foi enviado.</p>
        </div>
      ) : (
        <form onSubmit={enviar} className="card p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-ink-secondary">Nome</label>
              <input className="input mt-1" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">E-mail</label>
              <input className="input mt-1" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">Unidade</label>
              <input className="input mt-1" value={unidade} onChange={(e) => setUnidade(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">Tipo</label>
              <select className="input mt-1" value={tipo} onChange={(e) => setTipo(e.target.value as any)}>
                <option value="ELOGIO">Elogio</option>
                <option value="SUGESTAO">Sugestão</option>
                <option value="RECLAMACAO">Reclamação</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-ink-secondary">Mensagem *</label>
            <textarea className="input mt-1" rows={4} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-ink-secondary">Nota (opcional)</label>
            <div className="flex gap-1 mt-1">
              {[1,2,3,4,5].map((n) => (
                <button type="button" key={n} onClick={() => setNota(n)}>
                  <Star className={`w-6 h-6 ${n <= nota ? 'text-gold fill-gold' : 'text-ink-muted'}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <button disabled={enviando} className="btn-primary">
              {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar
            </button>
          </div>
        </form>
      )}
    </PublicoLayout>
  )
}
