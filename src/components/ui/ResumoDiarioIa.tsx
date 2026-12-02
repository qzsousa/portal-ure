import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, Info, RefreshCw, Sparkles } from 'lucide-react'
import { gerarResumoDiario, mensagemErroIa, type NivelResumo, type ResumoDiario } from '@/api/ia'
import { useAuthStore } from '@/stores/auth'

const ETAPAS = ['Lendo chamados e urgências…', 'Conferindo DVRs e equipamentos…', 'Escrevendo o resumo do dia…']

const ESTILO_NIVEL: Record<NivelResumo, { rotulo: string; icone: typeof Info; cor: string }> = {
  critico: { rotulo: 'Crítico', icone: AlertOctagon, cor: 'bg-crit-soft text-crit-text' },
  atencao: { rotulo: 'Atenção', icone: AlertTriangle, cor: 'bg-warn-soft text-warn-text' },
  positivo: { rotulo: 'Positivo', icone: CheckCircle2, cor: 'bg-good-soft text-good-text' },
  info: { rotulo: 'Info', icone: Info, cor: 'bg-blue-soft text-blue' },
}

function chaveDoDia(email: string) {
  const d = new Date()
  const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return `resumo-diario:${email}:${dia}`
}

function lerSalvo(chave: string): ResumoDiario | null {
  try {
    const bruto = localStorage.getItem(chave)
    return bruto ? (JSON.parse(bruto) as ResumoDiario) : null
  } catch {
    return null
  }
}

function salvar(chave: string, resumo: ResumoDiario) {
  try { localStorage.setItem(chave, JSON.stringify(resumo)) } catch { return }
}

export default function ResumoDiarioIa() {
  const auth = useAuthStore()
  const reduzirMovimento = useReducedMotion()
  const chave = chaveDoDia(auth.user?.email || 'anonimo')
  const [resumo, setResumo] = useState<ResumoDiario | null>(() => lerSalvo(chave))
  const [gerando, setGerando] = useState(false)
  const [etapa, setEtapa] = useState(0)
  const [erro, setErro] = useState('')
  const emVoo = useRef(false)

  const gerar = useCallback(async () => {
    if (emVoo.current) return
    emVoo.current = true
    setGerando(true)
    setErro('')
    setEtapa(0)
    const relogio = window.setInterval(() => setEtapa((e) => Math.min(e + 1, ETAPAS.length - 1)), 2500)
    try {
      const novo = await gerarResumoDiario()
      setResumo(novo)
      salvar(chave, novo)
    } catch (e) {
      setErro(e instanceof Error && e.message.startsWith('A IA') ? e.message : mensagemErroIa(e))
    } finally {
      window.clearInterval(relogio)
      emVoo.current = false
      setGerando(false)
    }
  }, [chave])

  useEffect(() => {
    if (!lerSalvo(chave)) void gerar()
  }, [chave, gerar])

  const hora = resumo ? new Date(resumo.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <section className="card relative overflow-hidden p-5 sm:p-6" aria-labelledby="resumo-dia-titulo" aria-busy={gerando}>
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/20 blur-3xl" aria-hidden="true" />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="eyebrow"><Sparkles className="h-3.5 w-3.5" /> Resumo do dia · IA</span>
          <h2 id="resumo-dia-titulo" className="mt-2 max-w-3xl text-lg font-extrabold leading-snug text-ink sm:text-xl">
            {gerando && !resumo ? 'Preparando o resumo de hoje…' : resumo?.manchete || 'Resumo do dia'}
          </h2>
          {resumo && <p className="mt-1 text-xs text-ink-faint">Gerado às {hora} com base nos chamados, equipamentos, DVRs e notificações.</p>}
        </div>
        <button type="button" onClick={() => void gerar()} disabled={gerando} className="btn btn-outline">
          <RefreshCw className={`h-4 w-4 ${gerando ? 'animate-spin' : ''}`} /> {gerando ? 'Gerando…' : 'Gerar de novo'}
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {gerando ? (
          <motion.div key="gerando" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative mt-5 space-y-3" role="status">
            <p className="text-sm font-semibold text-accent-text">{ETAPAS[etapa]}</p>
            {[0.9, 0.75, 0.82].map((w, i) => <div key={i} className="skeleton h-12 rounded-2xl" style={{ width: `${w * 100}%` }} />)}
          </motion.div>
        ) : erro && !resumo ? (
          <motion.div key="erro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-crit-soft px-4 py-3 text-sm text-crit-text" role="alert">
            <span>{erro}</span>
            <button type="button" onClick={() => void gerar()} className="btn btn-outline">Tentar novamente</button>
          </motion.div>
        ) : resumo ? (
          <motion.ul key={resumo.geradoEm} initial={false} className="relative mt-5 grid gap-3 md:grid-cols-2">
            {resumo.itens.map((item, i) => {
              const estilo = ESTILO_NIVEL[item.nivel]
              const Icone = estilo.icone
              const conteudo = (
                <>
                  <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-xl ${estilo.cor}`}><Icone className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <strong className="text-sm font-bold text-ink">{item.titulo}</strong>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${estilo.cor}`}>{estilo.rotulo}</span>
                    </span>
                    {item.detalhe && <span className="mt-1 block text-xs leading-5 text-ink-soft">{item.detalhe}</span>}
                  </span>
                  {item.rota && <ArrowRight className="mt-2 h-4 w-4 flex-none text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-accent-text" />}
                </>
              )
              return (
                <motion.li
                  key={`${item.titulo}-${i}`}
                  initial={reduzirMovimento ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  {item.rota ? (
                    <Link to={item.rota} className="group flex h-full items-start gap-3 rounded-2xl border border-line bg-[var(--campo-bg)] p-3.5 transition hover:border-accent/50">{conteudo}</Link>
                  ) : (
                    <div className="flex h-full items-start gap-3 rounded-2xl border border-line bg-[var(--campo-bg)] p-3.5">{conteudo}</div>
                  )}
                </motion.li>
              )
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
      {erro && resumo && !gerando && <p className="relative mt-3 text-xs text-crit-text" role="alert">{erro} Mostrando o último resumo gerado.</p>}
    </section>
  )
}
