import { AnimatePresence, LayoutGroup, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import {
  ArrowLeft, BarChart3, Bell, CalendarDays, Check, CheckCircle2, ClipboardList, Copy,
  MessageSquareText, MonitorCog, RefreshCw, Sparkles, Wifi, Wrench,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatedNumber } from '@/components/motion/AnimatedNumber'
import { Reveal } from '@/components/motion/Reveal'
import {
  AZUL, BarraProgresso, BotaoOndulado, Dock, FundoVivo, OURO, TituloLetras, Vidro,
  curva, mola, molaSuave, moverLuz, type ItemDock,
} from '@/components/motion/LiquidGlass'

const secoes = [
  { id: 'cores', rotulo: 'Cores' },
  { id: 'tipografia', rotulo: 'Tipografia' },
  { id: 'vidro', rotulo: 'Vidro' },
  { id: 'componentes', rotulo: 'Componentes' },
  { id: 'movimento', rotulo: 'Movimento' },
]

const paletas = [
  {
    nome: 'Azul URE',
    descricao: 'Base da marca: navegação, superfícies escuras e foco.',
    tons: [
      { nome: 'Azul 950', hex: '#040B18' },
      { nome: 'Azul 900', hex: '#081A33' },
      { nome: 'Azul 700', hex: '#123A7A' },
      { nome: 'Azul 500', hex: '#2563EB' },
      { nome: 'Azul 300', hex: '#93C5FD' },
    ],
  },
  {
    nome: 'Dourado',
    descricao: 'Destaque: ação principal, estado ativo e conquistas.',
    tons: [
      { nome: 'Ouro 700', hex: '#B07A06' },
      { nome: 'Ouro 600', hex: '#D99A0B' },
      { nome: 'Ouro 500', hex: '#F5B921' },
      { nome: 'Ouro 300', hex: '#FFD873' },
      { nome: 'Ouro 100', hex: '#FFE9B3' },
    ],
  },
]

const semanticas = [
  { nome: 'Sucesso', hex: '#34D399' },
  { nome: 'Atenção', hex: '#FBBF24' },
  { nome: 'Crítico', hex: '#FB7185' },
  { nome: 'Informação', hex: '#60A5FA' },
]

const escalaTipografica = [
  { token: 'display', tamanho: 'clamp(2.75rem, 6vw, 4.5rem)', peso: 800, exemplo: 'Tecnologia a serviço' },
  { token: 'título 1', tamanho: '2.25rem', peso: 800, exemplo: 'Chamados da regional' },
  { token: 'título 2', tamanho: '1.5rem', peso: 700, exemplo: 'Inventário por situação' },
  { token: 'corpo', tamanho: '1rem', peso: 400, exemplo: 'O técnico registrou a visita e anexou o laudo do equipamento.' },
  { token: 'legenda', tamanho: '0.75rem', peso: 600, exemplo: 'ATUALIZADO HÁ 5 SEGUNDOS' },
]

const notificacoesCelular = [
  { app: 'Chamados', titulo: 'Chamado #1024 resolvido', texto: 'E.E. Belize · Projetor substituído', icone: CheckCircle2, cor: '#34D399' },
  { app: 'Inventário', titulo: '18 notebooks recebidos', texto: 'Lote conferido e etiquetado', icone: MonitorCog, cor: OURO },
  { app: 'Agenda', titulo: 'Visita às 14h', texto: 'E.E. Aquilino Ribeiro · Rede', icone: CalendarDays, cor: '#60A5FA' },
  { app: 'Wi-Fi', titulo: 'Access Point online', texto: 'Bloco B voltou a responder', icone: Wifi, cor: '#C084FC' },
]

const appsDock: ItemDock[] = [
  { rotulo: 'Chamados', icone: ClipboardList, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)' },
  { rotulo: 'Inventário', icone: MonitorCog, fundo: 'linear-gradient(145deg,#FFD873,#D99A0B)' },
  { rotulo: 'Agenda', icone: CalendarDays, fundo: 'linear-gradient(145deg,#60A5FA,#123A7A)' },
  { rotulo: 'Wi-Fi', icone: Wifi, fundo: 'linear-gradient(145deg,#34D399,#0F766E)' },
  { rotulo: 'Relatórios', icone: BarChart3, fundo: 'linear-gradient(145deg,#F5B921,#B07A06)' },
  { rotulo: 'Chat IA', icone: MessageSquareText, fundo: 'linear-gradient(145deg,#818CF8,#312E81)' },
]

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setAgora(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return agora
}

function Cabecalho() {
  const [hover, setHover] = useState<string | null>(null)
  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...molaSuave, delay: 0.1 }}
      className="fixed inset-x-0 top-4 z-50 flex justify-center px-4"
    >
      <Vidro className="flex w-full max-w-[920px] items-center justify-between gap-3 rounded-full py-2 pl-2 pr-2 sm:pl-3">
        <Link to="/" className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-sm font-semibold text-white transition-colors hover:bg-white/10">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></span>
          <span>URE Leste 3</span>
        </Link>
        <nav className="flex items-center" aria-label="Seções do design system" onMouseLeave={() => setHover(null)}>
          <LayoutGroup id="ds-nav">
            {secoes.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                onMouseEnter={() => setHover(s.id)}
                className="relative hidden rounded-full px-3.5 py-2 text-[13px] font-medium text-white/70 transition-colors hover:text-white md:block"
              >
                {hover === s.id && (
                  <motion.span layoutId="ds-nav-pilula" className="absolute inset-0 rounded-full bg-white/[0.12]" transition={mola} />
                )}
                <span className="relative">{s.rotulo}</span>
              </a>
            ))}
          </LayoutGroup>
        </nav>
        <a href="#componentes" className="ds-reflexo rounded-full px-4 py-2.5 text-[13px] font-bold text-[#081A33] shadow-[0_8px_24px_rgba(245,185,33,0.35)]" style={{ background: `linear-gradient(135deg, #FFD873, ${OURO})` }}>
          Explorar
        </a>
      </Vidro>
    </motion.header>
  )
}

type EstadoIlha = 'compacta' | 'notificacao' | 'sincronizando'
const ciclosIlha: EstadoIlha[] = ['compacta', 'notificacao', 'sincronizando']

function IlhaDinamica() {
  const reduzirMovimento = useReducedMotion()
  const [estado, setEstado] = useState<EstadoIlha>('compacta')

  useEffect(() => {
    if (reduzirMovimento) return
    const timer = setInterval(() => setEstado((e) => ciclosIlha[(ciclosIlha.indexOf(e) + 1) % ciclosIlha.length]), 3800)
    return () => clearInterval(timer)
  }, [reduzirMovimento])

  const tamanhos: Record<EstadoIlha, { width: number; height: number; borderRadius: number }> = {
    compacta: { width: 112, height: 32, borderRadius: 20 },
    notificacao: { width: 260, height: 64, borderRadius: 30 },
    sincronizando: { width: 210, height: 36, borderRadius: 22 },
  }

  return (
    <motion.button
      type="button"
      aria-label="Dynamic Island: toque para trocar o estado"
      onClick={() => setEstado((e) => ciclosIlha[(ciclosIlha.indexOf(e) + 1) % ciclosIlha.length])}
      className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center overflow-hidden bg-black px-3 text-left text-white shadow-[0_6px_20px_rgba(0,0,0,0.5)]"
      initial={false}
      animate={tamanhos[estado]}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {estado === 'notificacao' && (
          <motion.span key="n" className="flex w-full items-center gap-3" initial={{ opacity: 0, scale: 0.8, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.8, filter: 'blur(6px)' }} transition={{ duration: 0.3 }}>
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#34D399]/20 text-[#34D399]"><Check className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold">Chamado #1024</span>
              <span className="block truncate text-[11px] text-white/60">Resolvido agora</span>
            </span>
          </motion.span>
        )}
        {estado === 'sincronizando' && (
          <motion.span key="s" className="flex w-full items-center justify-between gap-2" initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.3 }}>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: OURO }}>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Inventário
            </span>
            <span className="flex items-end gap-[3px]" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <motion.span key={i} className="w-[3px] rounded-full" style={{ backgroundColor: OURO }} animate={{ height: [6, 14, 6] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }} />
              ))}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

function Celular() {
  const reduzirMovimento = useReducedMotion()
  const agora = useRelogio()
  const [fila, setFila] = useState(() => notificacoesCelular.slice(0, 2).map((n, i) => ({ ...n, id: i })))
  const proximo = useRef(2)

  useEffect(() => {
    if (reduzirMovimento) return
    const timer = setInterval(() => {
      const n = notificacoesCelular[proximo.current % notificacoesCelular.length]
      setFila((f) => [{ ...n, id: proximo.current }, ...f].slice(0, 3))
      proximo.current += 1
    }, 3200)
    return () => clearInterval(timer)
  }, [reduzirMovimento])

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotX = useSpring(useTransform(y, [-0.5, 0.5], [12, -12]), molaSuave)
  const rotY = useSpring(useTransform(x, [-0.5, 0.5], [-14, 14]), molaSuave)
  const brilhoX = useTransform(x, [-0.5, 0.5], ['0%', '100%'])
  const brilho = useMotionTemplate`linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.16) ${brilhoX}, transparent 80%)`

  return (
    <div
      className="relative flex justify-center [perspective:1400px]"
      onPointerMove={(e) => {
        if (reduzirMovimento || e.pointerType === 'touch') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left) / r.width - 0.5)
        y.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      <motion.div
        className="pointer-events-none absolute top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full blur-[90px]"
        style={{ background: `conic-gradient(from 0deg, ${AZUL}, ${OURO}, #38BDF8, ${AZUL})` }}
        animate={reduzirMovimento ? undefined : { rotate: 360, scale: [1, 1.1, 1] }}
        transition={{ rotate: { duration: 18, repeat: Infinity, ease: 'linear' }, scale: { duration: 6, repeat: Infinity } }}
        aria-hidden="true"
      />
      <motion.div
        initial={reduzirMovimento ? false : { opacity: 0, y: 80, rotateX: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.35, ease: curva }}
        style={{ rotateX: rotX, rotateY: rotY, transformStyle: 'preserve-3d' }}
        className="vidro vidro-espesso relative h-[600px] w-[296px] rounded-[54px] p-[10px]"
      >
        <div className="relative h-full w-full overflow-hidden rounded-[45px] bg-[#081A33]">
          <motion.div
            className="absolute inset-[-30%]"
            style={{ background: `radial-gradient(circle at 30% 20%, ${AZUL} 0%, transparent 45%), radial-gradient(circle at 75% 70%, ${OURO} 0%, transparent 40%), radial-gradient(circle at 20% 85%, #1E40AF 0%, transparent 45%)` }}
            animate={reduzirMovimento ? undefined : { rotate: [0, 25, -15, 0], scale: [1, 1.12, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          />
          <motion.div className="pointer-events-none absolute inset-0 z-30" style={{ background: brilho }} aria-hidden="true" />
          <IlhaDinamica />

          <div className="relative z-10 flex h-full flex-col px-4 pb-5 pt-[88px] text-white">
            <p className="text-center text-[13px] font-semibold text-white/80">
              {agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <p className="text-center text-[76px] font-bold leading-none tracking-[-0.04em] tabular-nums [text-shadow:0_2px_30px_rgba(0,0,0,0.25)]">
              {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <Vidro nivel="fino" className="rounded-[22px] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Resolvidos</p>
                <p className="mt-1 text-2xl font-bold"><AnimatedNumber value={94} />%</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, #34D399, ${OURO})` }} initial={{ width: 0 }} animate={{ width: '94%' }} transition={{ duration: 1.6, delay: 1, ease: curva }} />
                </div>
              </Vidro>
              <Vidro nivel="fino" className="flex items-center gap-2 rounded-[22px] p-3">
                <AnelMini valor={0.72} />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Rede</p>
                  <p className="text-sm font-bold">72%</p>
                </div>
              </Vidro>
            </div>

            <div className="mt-auto flex flex-col gap-2">
              <AnimatePresence initial={false} mode="popLayout">
                {fila.map((n, i) => (
                  <motion.div
                    key={n.id}
                    layout
                    initial={{ opacity: 0, y: -30, scale: 0.9, filter: 'blur(8px)' }}
                    animate={{ opacity: 1 - i * 0.18, y: 0, scale: 1 - i * 0.03, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: 30, scale: 0.85, filter: 'blur(8px)' }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  >
                    <Vidro className="flex items-center gap-2.5 rounded-[20px] p-2.5">
                      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px]" style={{ backgroundColor: `${n.cor}33`, color: n.cor }}>
                        <n.icone className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between text-[10px] text-white/55"><span>{n.app}</span><span>agora</span></span>
                        <span className="block truncate text-[12px] font-semibold">{n.titulo}</span>
                        <span className="block truncate text-[11px] text-white/65">{n.texto}</span>
                      </span>
                    </Vidro>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="mx-auto mt-3 h-1 w-28 rounded-full bg-white/70" aria-hidden="true" />
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function AnelMini({ valor }: { valor: number }) {
  const r = 15
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="5" />
      <motion.circle cx="20" cy="20" r={r} fill="none" stroke={OURO} strokeWidth="5" strokeLinecap="round" strokeDasharray={c}
        initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - valor) }} transition={{ duration: 1.6, delay: 1.1, ease: curva }} />
    </svg>
  )
}

function Hero() {
  const reduzirMovimento = useReducedMotion()
  const entrada = (atraso: number) => ({
    initial: reduzirMovimento ? false : { opacity: 0, y: 24, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.8, delay: atraso, ease: curva },
  })

  return (
    <section className="mx-auto grid min-h-[100svh] max-w-[1240px] items-center gap-16 px-5 pb-20 pt-32 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-28">
      <div>
        <motion.span {...entrada(0.1)} className="vidro vidro-fino inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white/85">
          <Sparkles className="h-3.5 w-3.5" style={{ color: OURO }} aria-hidden="true" /> Design System · Portal URE Leste 3
        </motion.span>
        <h1 className="mt-7 text-[clamp(3.2rem,8vw,6.5rem)] font-extrabold leading-[0.95] tracking-[-0.055em] text-white">
          <TituloLetras texto="Liquid" atraso={0.2} />
          <br />
          <TituloLetras texto="Glass." className="ds-ouro" atraso={0.5} />
        </h1>
        <motion.p {...entrada(0.9)} className="mt-7 max-w-[520px] text-lg leading-relaxed text-white/65">
          A linguagem visual do portal: azul profundo, dourado de destaque e superfícies de vidro que reagem à luz e ao toque. Cada componente desta página é vivo — passe o mouse, clique, arraste.
        </motion.p>
        <motion.div {...entrada(1.05)} className="mt-9 flex flex-wrap gap-3">
          <a href="#componentes" className="ds-reflexo inline-flex min-h-[52px] items-center gap-2 rounded-2xl px-7 text-base font-bold text-[#081A33] shadow-[0_14px_40px_-8px_rgba(245,185,33,0.6)] transition-transform hover:-translate-y-0.5" style={{ background: `linear-gradient(135deg, #FFE9B3, ${OURO} 55%, #D99A0B)` }}>
            Ver componentes
          </a>
          <a href="#cores" onPointerMove={moverLuz} className="vidro inline-flex min-h-[52px] items-center rounded-2xl px-7 text-base font-semibold text-white transition-transform hover:-translate-y-0.5">
            Paleta de cores
          </a>
        </motion.div>
        <motion.dl {...entrada(1.2)} className="mt-12 grid max-w-[460px] grid-cols-3 gap-6">
          {[['10', 'tons de marca'], ['3', 'níveis de vidro'], ['60', 'fps nas animações']].map(([n, r]) => (
            <div key={r}>
              <dt className="sr-only">{r}</dt>
              <dd className="text-3xl font-extrabold text-white"><AnimatedNumber value={Number(n)} duration={1.6} /></dd>
              <dd className="mt-1 text-xs text-white/50">{r}</dd>
            </div>
          ))}
        </motion.dl>
      </div>
      <Celular />
    </section>
  )
}

function TituloSecao({ id, rotulo, titulo, descricao }: { id: string; rotulo: string; titulo: string; descricao: string }) {
  return (
    <Reveal className="mb-12 max-w-[640px]">
      <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: OURO }}>{rotulo}</p>
      <h2 id={`titulo-${id}`} className="mt-3 text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-white">{titulo}</h2>
      <p className="mt-4 text-base leading-relaxed text-white/60">{descricao}</p>
    </Reveal>
  )
}

function Amostra({ nome, hex, indice }: { nome: string; hex: string; indice: number }) {
  const reduzirMovimento = useReducedMotion()
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try { await navigator.clipboard.writeText(hex) } catch { /* sem permissão de área de transferência */ }
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1400)
  }

  return (
    <motion.button
      type="button"
      onClick={copiar}
      onPointerMove={moverLuz}
      initial={reduzirMovimento ? false : { opacity: 0, y: 30, rotateX: -25 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, delay: indice * 0.06, ease: curva }}
      whileHover={reduzirMovimento ? undefined : { y: -10, scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      className="vidro group rounded-[26px] p-2.5 text-left"
      aria-label={`Copiar ${nome} ${hex}`}
    >
      <span className="relative block h-28 overflow-hidden rounded-[18px] shadow-inner" style={{ backgroundColor: hex }}>
        <span className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-black/10" />
        <AnimatePresence>
          {copiado && (
            <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={mola}
              className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/35 text-sm font-bold text-white backdrop-blur-sm">
              <Check className="h-4 w-4" /> Copiado
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="flex items-center justify-between px-1.5 pb-1 pt-3">
        <span>
          <span className="block text-sm font-semibold text-white">{nome}</span>
          <span className="block font-mono text-xs text-white/50">{hex}</span>
        </span>
        <Copy className="h-4 w-4 text-white/30 transition-colors group-hover:text-white/80" aria-hidden="true" />
      </span>
    </motion.button>
  )
}

function SecaoCores() {
  return (
    <section id="cores" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 py-24 sm:px-8" aria-labelledby="titulo-cores">
      <TituloSecao id="cores" rotulo="01 · Cores" titulo="Azul de confiança, dourado de conquista." descricao="Duas famílias carregam a identidade. O azul sustenta a interface; o dourado aparece pouco e sempre onde importa. Clique em qualquer cor para copiar o hex." />
      <div className="flex flex-col gap-14">
        {paletas.map((p) => (
          <div key={p.nome}>
            <Reveal className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xl font-bold text-white">{p.nome}</h3>
              <p className="text-sm text-white/50">{p.descricao}</p>
            </Reveal>
            <div className="grid grid-cols-2 gap-4 [perspective:1000px] sm:grid-cols-3 lg:grid-cols-5">
              {p.tons.map((t, i) => <Amostra key={t.hex} nome={t.nome} hex={t.hex} indice={i} />)}
            </div>
          </div>
        ))}
        <div>
          <Reveal className="mb-5"><h3 className="text-xl font-bold text-white">Semânticas</h3></Reveal>
          <div className="grid grid-cols-2 gap-4 [perspective:1000px] lg:grid-cols-4">
            {semanticas.map((t, i) => <Amostra key={t.hex} nome={t.nome} hex={t.hex} indice={i} />)}
          </div>
        </div>
      </div>
    </section>
  )
}

function SecaoTipografia() {
  const reduzirMovimento = useReducedMotion()
  return (
    <section id="tipografia" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 py-24 sm:px-8" aria-labelledby="titulo-tipografia">
      <TituloSecao id="tipografia" rotulo="02 · Tipografia" titulo="Inter, do display à legenda." descricao="Uma única família com contraste de peso e espaçamento negativo nos títulos. Números sempre tabulares para que contadores não tremam." />
      <Vidro className="overflow-hidden rounded-[32px]">
        {escalaTipografica.map((t, i) => (
          <motion.div
            key={t.token}
            initial={reduzirMovimento ? false : { opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.7, delay: i * 0.08, ease: curva }}
            className="group grid items-center gap-3 border-b border-white/10 px-6 py-7 transition-colors last:border-0 hover:bg-white/[0.04] sm:grid-cols-[140px_1fr] sm:px-10"
          >
            <span className="font-mono text-xs text-white/45">
              <span className="block font-semibold" style={{ color: OURO }}>{t.token}</span>
              {t.tamanho.startsWith('clamp') ? '72px' : t.tamanho} · {t.peso}
            </span>
            <span
              className="block truncate text-white transition-transform duration-500 group-hover:translate-x-2"
              style={{ fontSize: t.tamanho, fontWeight: t.peso, letterSpacing: t.peso >= 700 ? '-0.04em' : t.token === 'legenda' ? '0.14em' : '0', lineHeight: 1.1 }}
            >
              {t.exemplo}
            </span>
          </motion.div>
        ))}
      </Vidro>
    </section>
  )
}

function SecaoVidro() {
  const reduzirMovimento = useReducedMotion()
  const [desfoque, setDesfoque] = useState(28)
  const [opacidade, setOpacidade] = useState(14)

  const niveis = [
    { nivel: 'fino' as const, nome: 'Fino', detalhe: 'blur 10 · 9%', uso: 'Chips, widgets pequenos' },
    { nivel: '' as const, nome: 'Regular', detalhe: 'blur 28 · 15%', uso: 'Cartões, cabeçalho, menus' },
    { nivel: 'espesso' as const, nome: 'Espesso', detalhe: 'blur 48 · 24%', uso: 'Modais, folhas, dispositivo' },
  ]

  return (
    <section id="vidro" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 py-24 sm:px-8" aria-labelledby="titulo-vidro">
      <TituloSecao id="vidro" rotulo="03 · Materiais" titulo="Vidro que reage à luz." descricao="Três espessuras de material. Todas têm borda com reflexo, brilho interno e um ponto de luz que segue o cursor. Mova o mouse sobre os painéis." />

      <div className="relative overflow-hidden rounded-[36px] border border-white/10 p-6 sm:p-10">
        <div className="absolute inset-0 -z-10 bg-[#061429]" aria-hidden="true">
          {[
            { cor: OURO, x: ['-10%', '80%', '-10%'], y: ['10%', '60%', '10%'], t: 'h-56 w-56', d: 12 },
            { cor: AZUL, x: ['90%', '0%', '90%'], y: ['70%', '0%', '70%'], t: 'h-72 w-72', d: 15 },
            { cor: '#38BDF8', x: ['40%', '70%', '10%', '40%'], y: ['-20%', '50%', '80%', '-20%'], t: 'h-40 w-40', d: 10 },
          ].map((o) => (
            <motion.div key={o.cor} className={`absolute rounded-full ${o.t}`} style={{ backgroundColor: o.cor }}
              animate={reduzirMovimento ? undefined : { left: o.x, top: o.y }} transition={{ duration: o.d, repeat: Infinity, ease: 'easeInOut' }} />
          ))}
          <div className="absolute inset-0 flex items-center justify-center text-[18vw] font-black leading-none tracking-[-0.06em] text-white/10">URE</div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {niveis.map((n, i) => (
            <motion.div key={n.nome} initial={reduzirMovimento ? false : { opacity: 0, y: 40, scale: 0.95 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.12, ease: curva }}>
              <Vidro nivel={n.nivel} className="flex h-64 flex-col justify-between rounded-[30px] p-7">
                <span className="font-mono text-xs text-white/60">{n.detalhe}</span>
                <span>
                  <span className="block text-3xl font-extrabold tracking-[-0.03em] text-white">{n.nome}</span>
                  <span className="mt-1 block text-sm text-white/65">{n.uso}</span>
                </span>
              </Vidro>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 grid items-center gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div
            className="relative h-56 rounded-[30px]"
            style={{
              background: `linear-gradient(145deg, rgb(255 255 255 / ${opacidade / 100}), rgb(255 255 255 / ${opacidade / 300}))`,
              backdropFilter: `blur(${desfoque}px) saturate(180%)`,
              WebkitBackdropFilter: `blur(${desfoque}px) saturate(180%)`,
              boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.4), 0 24px 60px -18px rgb(2 6 23 / 0.7)',
              border: '1px solid rgb(255 255 255 / 0.18)',
            }}
          >
            <span className="absolute bottom-6 left-7 font-mono text-sm text-white">blur({desfoque}px) · {opacidade}%</span>
          </div>
          <Vidro className="rounded-[30px] p-7">
            <p className="text-lg font-bold text-white">Laboratório de vidro</p>
            <p className="mt-1 text-sm text-white/55">Ajuste o material em tempo real.</p>
            <label className="mt-6 block text-sm text-white/80">
              <span className="flex justify-between"><span>Desfoque</span><span className="font-mono text-white/50">{desfoque}px</span></span>
              <input type="range" min={0} max={64} value={desfoque} onChange={(e) => setDesfoque(Number(e.target.value))} className="mt-2 w-full accent-[#F5B921]" />
            </label>
            <label className="mt-5 block text-sm text-white/80">
              <span className="flex justify-between"><span>Opacidade</span><span className="font-mono text-white/50">{opacidade}%</span></span>
              <input type="range" min={0} max={50} value={opacidade} onChange={(e) => setOpacidade(Number(e.target.value))} className="mt-2 w-full accent-[#F5B921]" />
            </label>
          </Vidro>
        </div>
      </div>
    </section>
  )
}

function Interruptor({ rotulo, inicial = false }: { rotulo: string; inicial?: boolean }) {
  const [ligado, setLigado] = useState(inicial)
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => setLigado((v) => !v)} className="flex w-full items-center justify-between gap-4 py-2 text-sm text-white/85">
      {rotulo}
      <motion.span
        className={`flex h-[31px] w-[51px] flex-none rounded-full p-[2px] ${ligado ? 'justify-end' : 'justify-start'}`}
        animate={{ backgroundColor: ligado ? OURO : 'rgba(255,255,255,0.16)' }}
        transition={{ duration: 0.25 }}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 700, damping: 32 }} whileTap={{ width: 34 }} className="h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.3)]" />
      </motion.span>
    </button>
  )
}

function Segmentado() {
  const opcoes = ['Hoje', 'Semana', 'Mês']
  const [ativo, setAtivo] = useState('Semana')
  return (
    <LayoutGroup id="ds-segmento">
      <div className="flex rounded-[14px] bg-black/25 p-1" role="tablist" aria-label="Período">
        {opcoes.map((o) => (
          <button key={o} type="button" role="tab" aria-selected={ativo === o} onClick={() => setAtivo(o)} className="relative flex-1 rounded-[10px] px-3 py-2 text-[13px] font-semibold text-white">
            {ativo === o && <motion.span layoutId="ds-segmento-fundo" className="absolute inset-0 rounded-[10px] bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.25)]" transition={mola} />}
            <span className={`relative transition-colors ${ativo === o ? 'text-white' : 'text-white/55'}`}>{o}</span>
          </button>
        ))}
      </div>
    </LayoutGroup>
  )
}

function CampoFlutuante() {
  return (
    <label className="relative block">
      <input placeholder=" " className="peer w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 pb-2.5 pt-6 text-sm text-white outline-none transition-all focus:border-[#F5B921]/70 focus:bg-white/10 focus:shadow-[0_0_0_4px_rgba(245,185,33,0.15)]" />
      <span className="pointer-events-none absolute left-4 top-1.5 text-[11px] font-semibold text-white/50 transition-all peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-semibold peer-focus:text-[#F5B921]">
        Número do protocolo
      </span>
    </label>
  )
}

function Fichas() {
  const opcoes = ['Notebook', 'Tablet', 'Projetor', 'Rede', 'Impressora']
  const [marcadas, setMarcadas] = useState<string[]>(['Notebook', 'Rede'])
  return (
    <div className="flex flex-wrap gap-2">
      {opcoes.map((o) => {
        const ativa = marcadas.includes(o)
        return (
          <motion.button
            key={o}
            type="button"
            layout
            whileTap={{ scale: 0.92 }}
            aria-pressed={ativa}
            onClick={() => setMarcadas((m) => (ativa ? m.filter((x) => x !== o) : [...m, o]))}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-colors ${ativa ? 'border-[#F5B921]/60 bg-[#F5B921]/15 text-[#FFE9B3]' : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'}`}
          >
            <AnimatePresence initial={false}>
              {ativa && (
                <motion.span initial={{ width: 0, opacity: 0 }} animate={{ width: 14, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="overflow-hidden">
                  <Check className="h-3.5 w-3.5" />
                </motion.span>
              )}
            </AnimatePresence>
            {o}
          </motion.button>
        )
      })}
    </div>
  )
}

function CartaoComponente({ titulo, children, className = '', indice }: { titulo: string; children: ReactNode; className?: string; indice: number }) {
  const reduzirMovimento = useReducedMotion()
  return (
    <motion.div
      initial={reduzirMovimento ? false : { opacity: 0, y: 40, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, delay: (indice % 3) * 0.08, ease: curva }}
      className={className}
    >
      <Vidro className="h-full rounded-[30px] p-6 sm:p-7">
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.14em] text-white/45">{titulo}</p>
        {children}
      </Vidro>
    </motion.div>
  )
}

function SecaoComponentes({ notificar }: { notificar: () => void }) {
  const [progresso, setProgresso] = useState(64)
  return (
    <section id="componentes" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 py-24 sm:px-8" aria-labelledby="titulo-componentes">
      <TituloSecao id="componentes" rotulo="04 · Componentes" titulo="Feitos para serem tocados." descricao="Molas em vez de durações fixas, feedback em cada toque e estados que se transformam em vez de trocar de repente." />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <CartaoComponente titulo="Botões" indice={0}>
          <div className="flex flex-col gap-3">
            <BotaoOndulado className="ds-reflexo rounded-2xl px-5 py-3.5 text-sm font-bold text-[#081A33] shadow-[0_12px_30px_-8px_rgba(245,185,33,0.55)]" style={{ background: `linear-gradient(135deg, #FFE9B3, ${OURO} 55%, #D99A0B)` }}>
              Abrir chamado
            </BotaoOndulado>
            <BotaoOndulado className="rounded-2xl px-5 py-3.5 text-sm font-bold text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.6)]" style={{ background: `linear-gradient(135deg, #3B82F6, #123A7A)` }}>
              Consultar protocolo
            </BotaoOndulado>
            <BotaoOndulado className="vidro rounded-2xl px-5 py-3.5 text-sm font-semibold text-white">
              Secundário em vidro
            </BotaoOndulado>
          </div>
        </CartaoComponente>

        <CartaoComponente titulo="Interruptores" indice={1}>
          <div className="divide-y divide-white/10">
            <Interruptor rotulo="Notificações de chamados" inicial />
            <Interruptor rotulo="Resumo diário por e-mail" />
            <Interruptor rotulo="Modo técnico em campo" inicial />
          </div>
        </CartaoComponente>

        <CartaoComponente titulo="Controle segmentado" indice={2}>
          <Segmentado />
          <div className="mt-6"><CampoFlutuante /></div>
        </CartaoComponente>

        <CartaoComponente titulo="Fichas de filtro" indice={3}>
          <Fichas />
        </CartaoComponente>

        <CartaoComponente titulo="Progresso" indice={4}>
          <div className="flex items-center gap-5">
            <div className="relative h-24 w-24 flex-none">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
                <motion.circle cx="50" cy="50" r="42" fill="none" stroke="url(#ds-anel)" strokeWidth="10" strokeLinecap="round" strokeDasharray={2 * Math.PI * 42}
                  animate={{ strokeDashoffset: 2 * Math.PI * 42 * (1 - progresso / 100) }} transition={molaSuave} />
                <defs><linearGradient id="ds-anel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={AZUL} /><stop offset="100%" stopColor={OURO} /></linearGradient></defs>
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xl font-extrabold text-white"><AnimatedNumber value={progresso} duration={0.6} />%</span>
            </div>
            <label className="flex-1 text-sm text-white/70">
              Meta do mês
              <input type="range" min={0} max={100} value={progresso} onChange={(e) => setProgresso(Number(e.target.value))} className="mt-3 w-full accent-[#F5B921]" />
            </label>
          </div>
        </CartaoComponente>

        <CartaoComponente titulo="Notificação" indice={5}>
          <p className="text-sm leading-relaxed text-white/60">Banners chegam de cima com mola e saem arrastando para cima, como no iPhone.</p>
          <BotaoOndulado onClick={notificar} className="vidro mt-5 w-full rounded-2xl px-5 py-3.5 text-sm font-semibold text-white">
            <Bell className="h-4 w-4" style={{ color: OURO }} /> Disparar notificação
          </BotaoOndulado>
        </CartaoComponente>

        <CartaoComponente titulo="Dock com ampliação" className="md:col-span-2 lg:col-span-3" indice={6}>
          <p className="text-sm text-white/60">Passe o mouse sobre os ícones: o tamanho segue a distância do cursor com física de mola.</p>
          <Dock itens={appsDock} />
        </CartaoComponente>
      </div>
    </section>
  )
}

function SecaoMovimento() {
  const [ativo, setAtivo] = useState(false)
  const reduzirMovimento = useReducedMotion()
  const molas = [
    { nome: 'Suave', uso: 'Painéis e páginas', t: { type: 'spring' as const, stiffness: 120, damping: 20 }, cor: AZUL },
    { nome: 'Padrão', uso: 'Botões e controles', t: { type: 'spring' as const, stiffness: 380, damping: 30 }, cor: '#60A5FA' },
    { nome: 'Elástica', uso: 'Conquistas e alertas', t: { type: 'spring' as const, stiffness: 260, damping: 9 }, cor: OURO },
  ]

  useEffect(() => {
    if (reduzirMovimento) return
    const timer = setInterval(() => setAtivo((a) => !a), 2200)
    return () => clearInterval(timer)
  }, [reduzirMovimento])

  return (
    <section id="movimento" className="mx-auto max-w-[1240px] scroll-mt-28 px-5 py-24 sm:px-8" aria-labelledby="titulo-movimento">
      <TituloSecao id="movimento" rotulo="05 · Movimento" titulo="Física, não cronômetro." descricao="Três molas cobrem toda a interface. Elas herdam a velocidade do gesto e nunca terminam de forma brusca." />
      <Vidro className="rounded-[32px] p-6 sm:p-10">
        <div className="flex flex-col gap-7">
          {molas.map((m) => (
            <div key={m.nome} className="grid items-center gap-4 sm:grid-cols-[170px_1fr]">
              <div>
                <p className="font-bold text-white">{m.nome}</p>
                <p className="font-mono text-[11px] text-white/45">k {m.t.stiffness} · c {m.t.damping}</p>
                <p className="text-xs text-white/50">{m.uso}</p>
              </div>
              <div className={`flex h-14 items-center rounded-2xl bg-black/25 px-2 ${ativo ? 'justify-end' : 'justify-start'}`}>
                <motion.span layout transition={m.t} className="h-10 w-10 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.5)]" style={{ background: `linear-gradient(145deg, ${m.cor}, ${m.cor}99)` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
          <p className="font-mono text-xs text-white/45">ease padrão: cubic-bezier(0.22, 1, 0.36, 1)</p>
          <BotaoOndulado onClick={() => setAtivo((a) => !a)} className="vidro rounded-full px-5 py-2.5 text-sm font-semibold text-white">
            Reproduzir
          </BotaoOndulado>
        </div>
      </Vidro>
    </section>
  )
}

function BannerNotificacao({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  useEffect(() => {
    if (!aberto) return
    const timer = setTimeout(fechar, 4200)
    return () => clearTimeout(timer)
  }, [aberto, fechar])

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          role="status"
          className="fixed inset-x-0 top-4 z-[80] mx-auto w-[min(92vw,380px)] cursor-grab active:cursor-grabbing"
          initial={{ y: -140, scale: 0.9, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: -140, scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.8, bottom: 0.15 }}
          onDragEnd={(_, info) => { if (info.offset.y < -40 || info.velocity.y < -300) fechar() }}
        >
          <Vidro nivel="espesso" className="flex items-center gap-3 rounded-[26px] p-3.5">
            <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[13px]" style={{ background: `linear-gradient(145deg, #FFD873, ${OURO})` }}>
              <Wrench className="h-5 w-5 text-[#081A33]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex justify-between text-[11px] text-white/55"><span>Portal URE</span><span>agora</span></span>
              <span className="block text-sm font-semibold text-white">Técnico a caminho</span>
              <span className="block truncate text-[13px] text-white/70">Chegada prevista às 14h na E.E. Belize</span>
            </span>
          </Vidro>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function DesignSystemView() {
  const [banner, setBanner] = useState(false)
  const fecharBanner = useCallback(() => setBanner(false), [])

  return (
    <div className="relative min-h-screen overflow-x-hidden font-sans text-white antialiased selection:bg-[#F5B921]/40">
      <FundoVivo />
      <BarraProgresso />
      <Cabecalho />
      <BannerNotificacao aberto={banner} fechar={fecharBanner} />
      <main>
        <Hero />
        <SecaoCores />
        <SecaoTipografia />
        <SecaoVidro />
        <SecaoComponentes notificar={() => setBanner(true)} />
        <SecaoMovimento />
      </main>
      <footer className="mx-auto flex max-w-[1240px] flex-col items-center gap-3 px-5 pb-16 pt-10 text-center text-sm text-white/45 sm:px-8">
        <span className="ds-ouro text-lg font-bold">Tecnologia a serviço da educação</span>
        <span>Design System · Portal URE Leste 3 — SETEC</span>
        <Link to="/" className="mt-2 inline-flex items-center gap-1.5 text-white/70 transition-colors hover:text-white"><ArrowLeft className="h-4 w-4" /> Voltar ao início</Link>
      </footer>
    </div>
  )
}

