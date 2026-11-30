import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, HelpCircle, KeyRound,
  Laptop, Loader2, LockKeyhole, Mail, ShieldCheck, Wrench,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AxiosError } from 'axios'
import { useAuthStore } from '@/stores/auth'
import { BarraProgresso, FundoVivo, OURO, TituloLetras, Vidro, curva, fundoOuro } from '@/components/motion/LiquidGlass'

type Etapa = 'email' | 'codigo' | 'senha'

const destaques = [
  { icone: Wrench, texto: 'Chamados técnicos com acompanhamento por protocolo' },
  { icone: Laptop, texto: 'Inventário de equipamentos de todas as escolas' },
  { icone: CheckCircle2, texto: 'Avaliação do atendimento pela própria escola' },
]

function mensagemErro(e: unknown, padrao: string): string {
  const err = e as AxiosError<{ message?: string }>
  return err.response?.data?.message || padrao
}

function validarForca(senha: string): string | null {
  if (senha.length < 8) return 'Mínimo de 8 caracteres.'
  if (!/[A-Z]/.test(senha)) return 'Inclua pelo menos uma letra maiúscula.'
  if (!/[a-z]/.test(senha)) return 'Inclua pelo menos uma letra minúscula.'
  if (!/[0-9]/.test(senha)) return 'Inclua pelo menos um número.'
  if (!/[^A-Za-z0-9]/.test(senha)) return 'Inclua pelo menos um caractere especial.'
  return null
}

const regrasSenha = [
  { rotulo: '8+ caracteres', ok: (s: string) => s.length >= 8 },
  { rotulo: 'Maiúscula', ok: (s: string) => /[A-Z]/.test(s) },
  { rotulo: 'Minúscula', ok: (s: string) => /[a-z]/.test(s) },
  { rotulo: 'Número', ok: (s: string) => /[0-9]/.test(s) },
  { rotulo: 'Símbolo', ok: (s: string) => /[^A-Za-z0-9]/.test(s) },
]

function Campo({ id, rotulo, icone: Icone, dica, children, direita }: {
  id: string
  rotulo: string
  icone: typeof Mail
  dica?: ReactNode
  children: ReactNode
  direita?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-semibold text-white/70">{rotulo}</label>
      <div className="group relative">
        <Icone className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40 transition-colors group-focus-within:text-[#F5B921]" aria-hidden="true" />
        {children}
        {direita && <span className="absolute right-2 top-1/2 -translate-y-1/2">{direita}</span>}
      </div>
      {dica && <small className="text-[11.5px] leading-relaxed text-white/60">{dica}</small>}
    </div>
  )
}

const classeInput = 'h-[52px] w-full rounded-2xl border border-white/12 bg-white/[0.06] pl-12 pr-12 text-[15px] text-white outline-none transition-all placeholder:text-white/40 focus:border-[#F5B921]/70 focus:bg-white/[0.09] focus:shadow-[0_0_0_4px_rgba(245,185,33,0.16)]'

function BotaoOlho({ visivel, alternar }: { visivel: boolean; alternar: () => void }) {
  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
      aria-pressed={visivel}
      className="flex h-10 min-h-0 w-10 items-center justify-center rounded-xl text-white/50 transition hover:bg-white/10 hover:text-white"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={visivel ? 'a' : 'b'} initial={{ opacity: 0, rotate: -40, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0, rotate: 40, scale: 0.7 }} transition={{ duration: 0.18 }}>
          {visivel ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

function BotaoEnviar({ children, desabilitado, carregando }: { children: ReactNode; desabilitado?: boolean; carregando?: boolean }) {
  return (
    <motion.button
      type="submit"
      disabled={desabilitado}
      whileHover={desabilitado ? undefined : { y: -2 }}
      whileTap={desabilitado ? undefined : { scale: 0.97 }}
      className="login-submit ds-reflexo flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold text-[#081A33] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_14px_34px_-10px_rgba(245,185,33,0.65)] transition-opacity disabled:opacity-45"
      style={{ background: fundoOuro }}
    >
      {carregando && <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />}
      {children}
    </motion.button>
  )
}

function LinkBotao({ children, onClick, desabilitado }: { children: ReactNode; onClick: () => void; desabilitado?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={desabilitado} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1.5 text-[12.5px] font-semibold text-white/60 transition hover:text-[#FFD873] disabled:opacity-50">
      {children}
    </button>
  )
}

export default function LoginView() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const reduzirMovimento = useReducedMotion()
  const tremor = useAnimationControls()

  const [etapa, setEtapa] = useState<Etapa>('email')
  const [email, setEmail] = useState('')
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [verificandoEmail, setVerificandoEmail] = useState(false)
  const [verificacaoFalhou, setVerificacaoFalhou] = useState(false)
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mostrarNova, setMostrarNova] = useState(false)
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false)
  const [capsAtivo, setCapsAtivo] = useState(false)
  const [tokenCriacao, setTokenCriacao] = useState('')
  const [criandoSenha, setCriandoSenha] = useState(false)
  const senhaProvisoria = useAuthStore((s) => s.senhaProvisoria)

  const emailRef = useRef<HTMLInputElement>(null)
  const codigoRef = useRef<HTMLInputElement>(null)
  const senhaRef = useRef<HTMLInputElement>(null)
  const novaRef = useRef<HTMLInputElement>(null)
  const debounce = useRef<number>()

  const destino = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname

  useEffect(() => {
    const emailDaUrl = params.get('email') || ''
    if (emailDaUrl.includes('@')) {
      setEmail(emailDaUrl.trim().toLowerCase())
      setEtapa('codigo')
    }
    return () => window.clearTimeout(debounce.current)
  }, [params])

  useEffect(() => {
    const alvo = etapa === 'email' ? emailRef : etapa === 'codigo' ? codigoRef : criandoSenha ? novaRef : senhaRef
    const t = window.setTimeout(() => alvo.current?.focus(), 280)
    return () => window.clearTimeout(t)
  }, [etapa, criandoSenha])

  function sacudir() {
    if (reduzirMovimento) return
    void tremor.start({ x: [0, -12, 11, -8, 6, -3, 0], transition: { duration: 0.45 } })
  }

  function irPara(proxima: Etapa, opcoes: { criando?: boolean } = {}) {
    setErro('')
    setEtapa(proxima)
    setCriandoSenha(!!opcoes.criando)
    if (!opcoes.criando) {
      setTokenCriacao('')
      setNovaSenha('')
      setConfirmarSenha('')
    }
  }

  function aoDigitarEmail(valor: string) {
    setEmail(valor)
    window.clearTimeout(debounce.current)
    const limpo = valor.trim()
    if (!limpo.includes('@')) {
      setVerificandoEmail(false)
      return
    }
    debounce.current = window.setTimeout(async () => {
      setVerificandoEmail(true)
      const info = await useAuthStore.getState().verificarEmail(limpo)
      setVerificandoEmail(false)
      setVerificacaoFalhou(info === null)
      if (info?.primeiroAcesso) irPara('codigo')
    }, 600)
  }

  function voltarParaEmail() {
    setCodigo('')
    setSenha('')
    setVerificacaoFalhou(false)
    irPara('email')
  }

  function esqueciSenha() {
    navigate({ pathname: '/chamado/novo', search: '?categoria=sistemas&respostaSeed=seed-perg-sist-1&resposta=PortalNet' })
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    setCapsAtivo(e.getModifierState?.('CapsLock') ?? false)
  }

  function irAposLogin() {
    const estado = useAuthStore.getState()
    if (estado.mustChangePassword) return navigate('/trocar-senha', { replace: true })
    navigate(destino ?? (estado.rotaInicial === 'chamados' ? '/chamados' : '/painel'), { replace: true })
  }

  async function confirmarCodigo(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (!/^\d{6}$/.test(codigo.trim())) {
      setErro('Digite os 6 dígitos do código.')
      sacudir()
      return
    }
    setCarregando(true)
    try {
      const res = await useAuthStore.getState().confirmarCodigoPrimeiroAcesso(email, codigo)
      setTokenCriacao(res.token)
      irPara('senha', { criando: true })
    } catch (err) {
      setErro(mensagemErro(err, 'Código inválido ou expirado. Peça um novo código à Matriz.'))
      sacudir()
      setCodigo('')
      codigoRef.current?.focus()
    } finally {
      setCarregando(false)
    }
  }

  async function enviarSenha(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const auth = useAuthStore.getState()
    if (criandoSenha) {
      if (novaSenha !== confirmarSenha) {
        setErro('A confirmação não confere com a nova senha.')
        sacudir()
        return
      }
      const problema = validarForca(novaSenha)
      if (problema) {
        setErro(problema)
        sacudir()
        return
      }
    } else if (!senha) {
      setErro('Informe sua senha.')
      sacudir()
      return
    }

    setCarregando(true)
    try {
      if (criandoSenha) {
        await auth.criarSenhaPrimeiroAcesso({ token: tokenCriacao, novaSenha, confirmarSenha })
      } else {
        const res = await auth.login({ email: email.trim().toLowerCase(), senha })
        if (res.primeiroLogin) return navigate('/trocar-senha', { replace: true })
      }
      irAposLogin()
    } catch (err) {
      setErro(mensagemErro(err, 'Não foi possível entrar. Tente novamente.'))
      sacudir()
      setSenha('')
    } finally {
      setCarregando(false)
    }
  }

  const titulo = etapa === 'codigo'
    ? 'Primeiro acesso'
    : etapa === 'senha' && criandoSenha
      ? (senhaProvisoria ? 'Trocar a senha provisória' : 'Criar sua senha')
      : 'Entrar'

  const subtitulo: ReactNode = etapa === 'email'
    ? 'Use seu e-mail institucional e senha.'
    : etapa === 'codigo'
      ? <>Digite o código de 6 dígitos que a <strong className="text-white">Matriz</strong> entregou para <strong className="text-white">{email}</strong>.</>
      : criandoSenha && senhaProvisoria
        ? <>A senha que a <strong className="text-white">Matriz</strong> entregou é provisória. Escolha uma nova agora — ela não vai mais valer depois.</>
        : criandoSenha
          ? 'Escolha uma senha para acessar o portal.'
          : <>Digite sua senha para continuar como <strong className="text-white">{email}</strong>.</>

  const mostrarTrilha = etapa === 'codigo' || (etapa === 'senha' && criandoSenha)
  const chaveEtapa = `${etapa}-${criandoSenha ? 'criar' : 'entrar'}`
  const transicaoEtapa = {
    initial: reduzirMovimento ? false : { opacity: 0, x: 28, filter: 'blur(6px)' },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: reduzirMovimento ? undefined : { opacity: 0, x: -28, filter: 'blur(6px)' },
    transition: { duration: 0.35, ease: curva },
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden font-sans text-white antialiased selection:bg-[#F5B921]/40">
      <FundoVivo />
      <BarraProgresso />

      <main className="mx-auto grid min-h-screen max-w-[1280px] items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <section className="hidden lg:block" aria-label="Sobre o portal">
          <motion.div initial={reduzirMovimento ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="flex items-center gap-3">
            <img src="/logo-ure.png" alt="Brasão da URE Leste 3" className="h-12 w-12 rounded-2xl object-contain p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_10px_26px_-8px_rgba(245,185,33,0.6)]" style={{ background: fundoOuro }} />
            <div>
              <strong className="block text-sm font-extrabold tracking-[0.06em]">PORTAL URE LESTE 3</strong>
              <span className="text-xs text-white/50">Unidade Regional de Ensino</span>
            </div>
          </motion.div>

          <h1 className="mt-14 text-[clamp(2.75rem,5vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.05em]">
            <TituloLetras texto="Chamados e equipamentos" atraso={0.15} />{' '}
            <TituloLetras texto="em um só lugar." className="ds-ouro" atraso={0.95} />
          </h1>

          <ul className="mt-10 flex max-w-[480px] flex-col gap-3">
            {destaques.map((d, i) => (
              <motion.li key={d.texto} initial={reduzirMovimento ? false : { opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 1.3 + i * 0.12, ease: curva }}>
                <Vidro nivel="fino" className="flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm text-white/75">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-white/10" style={{ color: OURO }}>
                    <d.icone className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  {d.texto}
                </Vidro>
              </motion.li>
            ))}
          </ul>
        </section>

        <section className="flex justify-center lg:justify-end">
          <motion.div
            initial={reduzirMovimento ? false : { opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1, ease: curva }}
            className="relative w-full max-w-[460px]"
          >
            <motion.div
              className="pointer-events-none absolute -inset-3 -z-10 rounded-[44px] opacity-35 blur-[40px]"
              style={{ background: `conic-gradient(from 0deg, #2563EB, ${OURO}, #38BDF8, #2563EB)` }}
              animate={reduzirMovimento ? undefined : { rotate: 360 }}
              transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
              aria-hidden="true"
            />
            <motion.div animate={tremor}>
              <Vidro nivel="espesso" className="rounded-[34px] p-7 [background:linear-gradient(160deg,rgba(14,32,62,0.9),rgba(6,16,34,0.94))] sm:p-9">
                <div className="mb-8 flex items-center gap-3 lg:hidden">
                  <img src="/logo-ure.png" alt="Brasão da URE Leste 3" className="h-11 w-11 rounded-xl object-contain p-1" style={{ background: fundoOuro }} />
                  <div>
                    <strong className="block text-xs font-extrabold tracking-[0.06em]">PORTAL URE LESTE 3</strong>
                    <span className="text-[11px] text-white/50">Chamados e equipamentos em um só lugar</span>
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.header key={titulo} {...transicaoEtapa}>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: OURO }}>
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Acesso institucional
                    </span>
                    <h2 className="mt-3 text-[30px] font-extrabold leading-tight tracking-[-0.035em]">{titulo}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/70">{subtitulo}</p>
                  </motion.header>
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {mostrarTrilha && (
                    <motion.ol
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-6 flex items-center gap-3 overflow-hidden text-xs font-semibold"
                      aria-label="Etapas do primeiro acesso"
                    >
                      {[
                        { rotulo: 'Verificar e-mail', ativo: etapa === 'codigo', feito: etapa === 'senha' },
                        { rotulo: 'Criar senha', ativo: etapa === 'senha', feito: false },
                      ].map((p, i) => (
                        <li key={p.rotulo} className={`flex items-center gap-2 ${p.ativo || p.feito ? 'text-white' : 'text-white/40'}`}>
                          {i > 0 && <motion.span className="h-px w-8 bg-white/20" />}
                          <motion.span
                            className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
                            animate={{ backgroundColor: p.ativo || p.feito ? OURO : 'rgba(255,255,255,0.1)', color: p.ativo || p.feito ? '#081A33' : 'rgba(255,255,255,0.6)' }}
                          >
                            {p.feito ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                          </motion.span>
                          {p.rotulo}
                        </li>
                      ))}
                    </motion.ol>
                  )}
                </AnimatePresence>

                <div className="mt-7">
                  <AnimatePresence mode="wait" initial={false}>
                    {etapa === 'email' && (
                      <motion.form key={chaveEtapa} {...transicaoEtapa} onSubmit={(e) => { e.preventDefault(); irPara('senha') }} className="flex flex-col gap-5" noValidate>
                        <Campo
                          id="email"
                          rotulo="E-mail"
                          icone={Mail}
                          dica="Se for seu primeiro acesso, a Matriz precisa ter gerado um código para você."
                          direita={verificandoEmail ? <Loader2 className="mr-2 h-4 w-4 animate-spin text-white/50" aria-label="Verificando e-mail" /> : undefined}
                        >
                          <input
                            id="email"
                            ref={emailRef}
                            type="email"
                            value={email}
                            onChange={(e) => aoDigitarEmail(e.target.value)}
                            onBlur={() => window.clearTimeout(debounce.current)}
                            className={classeInput}
                            placeholder="seu.email@educacao.sp.gov.br"
                            autoComplete="username"
                            required
                          />
                        </Campo>

                        <AnimatePresence>
                          {verificacaoFalhou && (
                            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" className="flex gap-3 rounded-2xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-3.5 text-[12.5px] leading-relaxed text-[#FDE68A]">
                              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                              <div>
                                <strong className="block">Não conseguimos verificar seu acesso agora.</strong>
                                Se a Matriz já passou um código para você, use-o mesmo assim — o código funciona sem esta verificação.
                                <button type="button" onClick={() => { setVerificacaoFalhou(false); irPara('codigo') }} className="mt-1 block min-h-0 font-bold text-white underline-offset-2 hover:underline">
                                  Já tenho um código
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <BotaoEnviar desabilitado={!email.includes('@')}>
                          Continuar <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
                        </BotaoEnviar>
                      </motion.form>
                    )}

                    {etapa === 'codigo' && (
                      <motion.form key={chaveEtapa} {...transicaoEtapa} onSubmit={confirmarCodigo} className="flex flex-col gap-5" noValidate>
                        <Campo id="codigo" rotulo="Código de primeiro acesso" icone={ShieldCheck} dica="O código vale por 24 horas e só pode ser usado uma vez. Se tiver expirado, peça outro à Matriz.">
                          <input
                            id="codigo"
                            ref={codigoRef}
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="000000"
                            maxLength={6}
                            value={codigo}
                            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            className={`${classeInput} font-mono text-xl tracking-[0.5em]`}
                            required
                          />
                        </Campo>
                        <Erro texto={erro} />
                        <BotaoEnviar desabilitado={carregando || codigo.length < 6} carregando={carregando}>
                          {!carregando && <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />}
                          {carregando ? 'Verificando...' : 'Confirmar código'}
                        </BotaoEnviar>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <LinkBotao onClick={voltarParaEmail} desabilitado={carregando}><ArrowLeft className="h-3.5 w-3.5" /> Usar outro e-mail</LinkBotao>
                          <LinkBotao onClick={() => irPara('senha')} desabilitado={carregando}>Já tenho senha — entrar</LinkBotao>
                        </div>
                      </motion.form>
                    )}

                    {etapa === 'senha' && (
                      <motion.form key={chaveEtapa} {...transicaoEtapa} onSubmit={enviarSenha} className="flex flex-col gap-5" noValidate>
                        {!criandoSenha ? (
                          <Campo
                            id="senha"
                            rotulo="Senha"
                            icone={LockKeyhole}
                            direita={<BotaoOlho visivel={mostrarSenha} alternar={() => { setMostrarSenha((v) => !v); senhaRef.current?.focus() }} />}
                            dica={
                              <AnimatePresence>
                                {capsAtivo && (
                                  <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="font-semibold text-[#FDE68A]">
                                    Caps Lock está ligado
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            }
                          >
                            <input
                              id="senha"
                              ref={senhaRef}
                              type={mostrarSenha ? 'text' : 'password'}
                              value={senha}
                              onChange={(e) => setSenha(e.target.value)}
                              onKeyDown={aoTeclar}
                              onKeyUp={aoTeclar}
                              onBlur={() => setCapsAtivo(false)}
                              className={classeInput}
                              placeholder="••••••••"
                              autoComplete="current-password"
                              required
                            />
                          </Campo>
                        ) : (
                          <>
                            <Campo id="nova" rotulo="Nova senha" icone={LockKeyhole} direita={<BotaoOlho visivel={mostrarNova} alternar={() => setMostrarNova((v) => !v)} />}>
                              <input id="nova" ref={novaRef} type={mostrarNova ? 'text' : 'password'} value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} className={classeInput} placeholder="••••••••" autoComplete="new-password" required />
                            </Campo>
                            <ul className="-mt-2 flex flex-wrap gap-1.5" aria-label="Requisitos da senha">
                              {regrasSenha.map((r) => {
                                const ok = r.ok(novaSenha)
                                return (
                                  <motion.li key={r.rotulo} layout animate={{ backgroundColor: ok ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.06)', color: ok ? '#6EE7B7' : 'rgba(255,255,255,0.5)' }} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                                    {ok && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}{r.rotulo}
                                  </motion.li>
                                )
                              })}
                            </ul>
                            <Campo id="confirmar" rotulo="Confirmar nova senha" icone={LockKeyhole} direita={<BotaoOlho visivel={mostrarConfirmacao} alternar={() => setMostrarConfirmacao((v) => !v)} />}>
                              <input id="confirmar" type={mostrarConfirmacao ? 'text' : 'password'} value={confirmarSenha} onChange={(e) => setConfirmarSenha(e.target.value)} className={classeInput} placeholder="••••••••" autoComplete="new-password" required />
                            </Campo>
                          </>
                        )}

                        <Erro texto={erro} />

                        <BotaoEnviar desabilitado={carregando} carregando={carregando}>
                          {criandoSenha
                            ? <>{!carregando && <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />}{carregando ? 'Criando senha...' : 'Criar senha e entrar'}</>
                            : <>{carregando ? 'Entrando...' : 'Entrar'}{!carregando && <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />}</>}
                        </BotaoEnviar>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {criandoSenha ? (
                            <LinkBotao onClick={() => irPara('codigo')}><ArrowLeft className="h-3.5 w-3.5" /> Voltar para o código</LinkBotao>
                          ) : (
                            <>
                              <LinkBotao onClick={voltarParaEmail}><ArrowLeft className="h-3.5 w-3.5" /> Usar outro e-mail</LinkBotao>
                              <LinkBotao onClick={esqueciSenha}><HelpCircle className="h-3.5 w-3.5" /> Esqueci minha senha</LinkBotao>
                            </>
                          )}
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>

                <p className="mt-8 flex items-center justify-center gap-2 border-t border-white/10 pt-5 text-[11px] text-white/40">
                  <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> Conexão protegida · acesso monitorado
                </p>
              </Vidro>
            </motion.div>
            <p className="mt-6 text-center text-xs italic text-white/40">Tecnologia a serviço da educação</p>
          </motion.div>
        </section>
      </main>
    </div>
  )
}

function Erro({ texto }: { texto: string }) {
  return (
    <AnimatePresence>
      {texto && (
        <motion.p
          initial={{ opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: 'auto', y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          role="alert"
          className="overflow-hidden rounded-2xl border border-[#FB7185]/30 bg-[#FB7185]/10 px-4 py-3 text-[12.5px] font-medium text-[#FECDD3]"
        >
          {texto}
        </motion.p>
      )}
    </AnimatePresence>
  )
}
