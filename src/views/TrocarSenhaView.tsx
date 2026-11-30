import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth'
import { apiError } from '@/utils/apiError'
import { FundoVivo, OURO, Vidro, curva, fundoOuro } from '@/components/motion/LiquidGlass'

type Fluxo = 'primeiroAcesso' | 'provisoria' | 'troca'

const TEXTOS: Record<Fluxo, { titulo: string; dica: string }> = {
  primeiroAcesso: { titulo: 'Defina sua senha', dica: 'Este é seu primeiro acesso. Crie uma senha definitiva para continuar.' },
  provisoria: { titulo: 'Trocar senha provisória', dica: 'A Matriz acabou de gerar uma senha provisória para você. Crie agora a sua senha definitiva.' },
  troca: { titulo: 'Trocar senha', dica: 'Após trocar a senha, você precisará entrar novamente.' },
}

const REQUISITOS = [
  { id: 'tamanho', rotulo: 'Pelo menos 8 caracteres', ok: (s: string) => s.length >= 8 },
  { id: 'maiuscula', rotulo: 'Uma letra maiúscula', ok: (s: string) => /[A-Z]/.test(s) },
  { id: 'minuscula', rotulo: 'Uma letra minúscula', ok: (s: string) => /[a-z]/.test(s) },
  { id: 'numero', rotulo: 'Um número', ok: (s: string) => /[0-9]/.test(s) },
  { id: 'especial', rotulo: 'Um caractere especial', ok: (s: string) => /[^A-Za-z0-9]/.test(s) },
]

const classeInput = 'h-[52px] w-full rounded-2xl border border-white/12 bg-white/[0.06] pl-12 pr-12 text-[15px] text-white outline-none transition-all placeholder:text-white/40 focus:border-[#F5B921]/70 focus:bg-white/[0.09] focus:shadow-[0_0_0_4px_rgba(245,185,33,0.16)]'

function CampoSenha({ id, rotulo, valor, aoMudar, autoComplete, dica, comOlho = true }: {
  id: string
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  autoComplete: string
  dica?: string
  comOlho?: boolean
}) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-semibold text-white/70">{rotulo}</label>
      <div className="group relative">
        <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 transition-colors group-focus-within:text-[#F5B921]" aria-hidden="true" />
        <input id={id} type={visivel ? 'text' : 'password'} value={valor} onChange={(e) => aoMudar(e.target.value)} autoComplete={autoComplete} className={classeInput} required />
        {comOlho && (
          <button
            type="button"
            onClick={() => setVisivel((v) => !v)}
            aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={visivel}
            className="absolute right-2 top-1/2 flex h-10 min-h-0 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            {visivel ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
          </button>
        )}
      </div>
      {dica && <small className="text-[11.5px] text-white/60">{dica}</small>}
    </div>
  )
}

export default function TrocarSenhaView() {
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const senhaProvisoria = useAuthStore((s) => s.senhaProvisoria)
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword)
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  const fluxo: Fluxo = senhaProvisoria ? 'provisoria' : mustChangePassword ? 'primeiroAcesso' : 'troca'
  const pedeAtual = fluxo === 'troca'
  const texto = TEXTOS[fluxo]
  const requisitos = REQUISITOS.map((r) => ({ ...r, cumprido: r.ok(novaSenha) }))
  const atendidos = requisitos.filter((r) => r.cumprido).length
  const requisitosOk = atendidos === REQUISITOS.length

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (pedeAtual && !senhaAtual) return setErro('Informe sua senha atual.')
    if (!requisitosOk) {
      const faltando = requisitos.filter((r) => !r.cumprido).map((r) => r.rotulo.toLowerCase())
      return setErro(`A senha nova ainda não cumpre: ${faltando.join(', ')}.`)
    }
    if (novaSenha !== confirmar) return setErro('A confirmação não confere com a nova senha.')
    setCarregando(true)
    try {
      await useAuthStore.getState().changePassword({ senhaAtual: pedeAtual ? senhaAtual : '', novaSenha })
      navigate('/login', { replace: true })
    } catch (err) {
      setErro(apiError(err, 'Não foi possível trocar a senha.'))
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden px-5 py-10 font-sans text-white antialiased">
      <FundoVivo />
      <motion.div
        initial={reduzirMovimento ? false : { opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: curva }}
        className="relative w-full max-w-[480px]"
      >
        <motion.div
          className="pointer-events-none absolute -inset-3 -z-10 rounded-[44px] opacity-35 blur-[40px]"
          style={{ background: `conic-gradient(from 0deg, #2563EB, ${OURO}, #38BDF8, #2563EB)` }}
          animate={reduzirMovimento ? undefined : { rotate: 360 }}
          transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        />
        <Vidro nivel="espesso" className="rounded-[34px] p-7 [background:linear-gradient(160deg,rgba(14,32,62,0.9),rgba(6,16,34,0.94))] sm:p-9">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-[#081A33] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_10px_24px_-8px_rgba(245,185,33,0.6)]" style={{ background: fundoOuro }}>
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-[30px] font-extrabold leading-tight tracking-[-0.035em]">{texto.titulo}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-white/70">{texto.dica}</p>

          <form onSubmit={enviar} className="mt-7 flex flex-col gap-5" noValidate>
            {pedeAtual && (
              <CampoSenha id="atual" rotulo="Senha atual" valor={senhaAtual} aoMudar={setSenhaAtual} autoComplete="current-password" dica="A senha definitiva que você usa hoje para entrar." comOlho={false} />
            )}
            <CampoSenha id="nova" rotulo="Nova senha" valor={novaSenha} aoMudar={setNovaSenha} autoComplete="new-password" />

            <div className={`rounded-2xl border p-4 transition-colors ${requisitosOk ? 'border-[#34D399]/40 bg-[#34D399]/10' : 'border-white/10 bg-white/[0.04]'}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-white/70">Requisitos da senha</span>
                <span className={requisitosOk ? 'text-[#6EE7B7]' : 'text-white/50'}>{atendidos} de {REQUISITOS.length}</span>
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5" role="progressbar" aria-label="Requisitos da senha já atendidos" aria-valuemin={0} aria-valuemax={REQUISITOS.length} aria-valuenow={atendidos}>
                {requisitos.map((r, i) => (
                  <span key={r.id} className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <motion.span
                      className="block h-full rounded-full"
                      initial={false}
                      animate={{ width: i < atendidos ? '100%' : '0%', backgroundColor: requisitosOk ? '#34D399' : OURO }}
                      transition={{ duration: 0.35, ease: curva }}
                    />
                  </span>
                ))}
              </div>
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {requisitos.map((r) => (
                  <li key={r.id} className={`flex items-center gap-1.5 text-[12px] transition-colors ${r.cumprido ? 'text-[#6EE7B7]' : 'text-white/45'}`}>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={r.cumprido ? 'ok' : 'x'} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
                        {r.cumprido ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                      </motion.span>
                    </AnimatePresence>
                    {r.rotulo}
                  </li>
                ))}
              </ul>
            </div>

            <CampoSenha id="confirmar" rotulo="Confirmar nova senha" valor={confirmar} aoMudar={setConfirmar} autoComplete="new-password" />

            <AnimatePresence>
              {erro && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="overflow-hidden rounded-2xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-4 py-3 text-[12.5px] font-medium text-[#FECDD3]">
                  {erro}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={carregando || !requisitosOk}
              whileHover={carregando || !requisitosOk ? undefined : { y: -2 }}
              whileTap={carregando || !requisitosOk ? undefined : { scale: 0.97 }}
              className="ds-reflexo flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold text-[#081A33] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_14px_34px_-10px_rgba(245,185,33,0.65)] transition-opacity disabled:opacity-45"
              style={{ background: fundoOuro }}
            >
              {carregando ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <KeyRound className="h-[18px] w-[18px]" />}
              Salvar nova senha
            </motion.button>
            {!requisitosOk && (
              <small className="-mt-2 text-center text-[11.5px] text-white/60">O botão só libera quando os {REQUISITOS.length} requisitos forem atendidos.</small>
            )}
          </form>
        </Vidro>
      </motion.div>
    </div>
  )
}
