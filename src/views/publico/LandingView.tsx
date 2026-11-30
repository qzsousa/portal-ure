import { AnimatePresence, LayoutGroup, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import {
  Activity, ArrowRight, BarChart3, CheckCircle2, Clock, Heart, LayoutDashboard, LogIn,
  MessageSquareText, MonitorCog, Plus, School, Search, ShieldCheck, Sparkles, Star, Wrench,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { AnimatedNumber } from '@/components/motion/AnimatedNumber'
import {
  AZUL, BarraProgresso, Dock, FundoVivo, OURO, TituloLetras, Vidro,
  curva, fundoOuro, mola, molaSuave, moverLuz, type ItemDock,
} from '@/components/motion/LiquidGlass'
import { Reveal } from '@/components/motion/Reveal'
import { rotuloStatusChamado } from '@/api/chamados'
import {
  listarEscolasSilencioso,
  obterDashboardMatrizSilencioso,
  obterResumoEquipamentosPublico,
  type DashboardMatriz,
  type ResumoEquipamentosPublico,
} from '@/api/publico'
import { useAutoRefresh } from '@/composables/useAutoRefresh'

const INTERVALO_CHAMADOS_MS = 30_000
const INTERVALO_EQUIPAMENTOS_MS = 60_000

const secoes = [
  { id: 'modulos', rotulo: 'Módulos' },
  { id: 'numeros', rotulo: 'Números' },
  { id: 'recursos', rotulo: 'Recursos' },
  { id: 'perfis', rotulo: 'Perfis' },
]

const modulos: ItemDock[] = [
  { rotulo: 'Abrir chamado', icone: Plus, fundo: fundoOuro, para: '/chamado/novo' },
  { rotulo: 'Consultar protocolo', icone: Search, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)', para: '/consulta' },
  { rotulo: 'Painel geral', icone: LayoutDashboard, fundo: 'linear-gradient(145deg,#60A5FA,#123A7A)', para: '/matriz' },
  { rotulo: 'Painel do setor', icone: BarChart3, fundo: 'linear-gradient(145deg,#F5B921,#B07A06)', para: '/dirigente' },
  { rotulo: 'Elogios e sugestões', icone: Heart, fundo: 'linear-gradient(145deg,#34D399,#0F766E)', para: '/elogios' },
  { rotulo: 'Entrar', icone: LogIn, fundo: 'linear-gradient(145deg,#818CF8,#312E81)', para: '/login' },
]

const recursos = [
  { titulo: 'Chamados técnicos', descricao: 'Abertura, acompanhamento e resolução de chamados de suporte com SLA e notificações.', icone: MessageSquareText, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)' },
  { titulo: 'Inventário de equipamentos', descricao: 'Controle de equipamentos por escola, categorias e histórico de manutenção.', icone: MonitorCog, fundo: fundoOuro },
  { titulo: 'Monitoramento de rede', descricao: 'Painel de DVRs e levantamento de Access Points com status em tempo real.', icone: Activity, fundo: 'linear-gradient(145deg,#34D399,#0F766E)' },
]

const perfis = [
  { titulo: 'Técnico', descricao: 'Agenda de visitas, registro de ponto e levantamento de APs.', icone: Wrench },
  { titulo: 'Gestor', descricao: 'Painel de unidades, relatórios e acompanhamento de metas.', icone: BarChart3 },
  { titulo: 'Administrador', descricao: 'Configurações, usuários, chamados e monitoramento de DVRs.', icone: ShieldCheck },
]

const CORES_STATUS_EQUIPAMENTO: Record<string, string> = {
  'Disponível': '#34D399',
  'Emprestado': '#60A5FA',
  'Em verificação': '#C084FC',
  'Manutenção': OURO,
  'Quebrado': '#FB7185',
  'Extraviado': '#94A3B8',
}

function corStatusChamado(status: string) {
  if (status === 'RESOLVIDO') return '#34D399'
  if (status === 'ANDAMENTO') return '#60A5FA'
  if (status === 'ABERTO' || status === 'ENCAMINHADO') return '#FB7185'
  return OURO
}

function tempoRelativo(iso: string, agora: number): string {
  const ms = agora - new Date(iso).getTime()
  if (!Number.isFinite(ms)) return '—'
  const min = Math.floor(ms / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const horas = Math.floor(min / 60)
  if (horas < 24) return `há ${horas} h`
  const dias = Math.floor(horas / 24)
  return dias === 1 ? 'ontem' : `há ${dias} dias`
}

function useAgora(intervaloMs: number) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), intervaloMs)
    return () => clearInterval(timer)
  }, [intervaloMs])
  return agora
}

function useDadosAoVivo() {
  const [matriz, setMatriz] = useState<DashboardMatriz | null>(null)
  const [equipamentos, setEquipamentos] = useState<ResumoEquipamentosPublico | null>(null)
  const [escolas, setEscolas] = useState<string[]>([])
  const [online, setOnline] = useState(true)
  const [atualizadoEm, setAtualizadoEm] = useState<number | null>(null)

  const carregarChamados = useCallback(async () => {
    if (document.hidden) return
    try {
      setMatriz(await obterDashboardMatrizSilencioso())
      setOnline(true)
      setAtualizadoEm(Date.now())
    } catch {
      setOnline(false)
    }
  }, [])

  const carregarEquipamentos = useCallback(async () => {
    if (document.hidden) return
    try {
      setEquipamentos(await obterResumoEquipamentosPublico())
    } catch {
      return
    }
  }, [])

  useEffect(() => {
    void carregarChamados()
    void carregarEquipamentos()
    listarEscolasSilencioso().then(setEscolas).catch(() => {})
  }, [carregarChamados, carregarEquipamentos])

  useAutoRefresh(carregarChamados, INTERVALO_CHAMADOS_MS)
  useAutoRefresh(carregarEquipamentos, INTERVALO_EQUIPAMENTOS_MS)

  const kpis = matriz?.kpis
  const taxaResolucao = kpis && kpis.total > 0 ? (kpis.resolvidos / kpis.total) * 100 : null
  const recentes = useMemo(
    () => [...(matriz?.chamados ?? [])]
      .sort((a, b) => new Date(b.ultimaAtualizacao).getTime() - new Date(a.ultimaAtualizacao).getTime())
      .slice(0, 4),
    [matriz],
  )

  return {
    kpis,
    equipamentos,
    escolas,
    totalEscolas: escolas.length || equipamentos?.unidades || null,
    notaMedia: matriz ? (matriz.avaliacoes?.media ?? '—') : null,
    totalAvaliacoes: matriz?.avaliacoes?.total ?? null,
    taxaResolucao,
    recentes,
    online,
    atualizadoEm,
  }
}

type DadosAoVivo = ReturnType<typeof useDadosAoVivo>

function PontoAoVivo({ ativo = true, cor = '#34D399' }: { ativo?: boolean; cor?: string }) {
  const reduzirMovimento = useReducedMotion()
  return (
    <span className="relative flex h-2 w-2 flex-none" aria-hidden="true">
      {ativo && !reduzirMovimento && (
        <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full" style={{ backgroundColor: cor }} />
      )}
      <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: ativo ? cor : '#94A3B8' }} />
    </span>
  )
}

function AtualizadoHa({ desde, online }: { desde: number | null; online: boolean }) {
  const agora = useAgora(1000)
  if (!online) return <>Reconectando…</>
  if (!desde) return <>Conectando…</>
  const segundos = Math.max(0, Math.floor((agora - desde) / 1000))
  return <>Atualizado {segundos < 5 ? 'agora' : `há ${segundos}s`}</>
}

function Valor({ valor, decimais = 0, sufixo = '' }: { valor: number | string | null | undefined; decimais?: number; sufixo?: string }) {
  if (valor === null || valor === undefined) {
    return <span className="inline-block h-[0.8em] w-[2.2ch] animate-pulse rounded-md bg-current opacity-20 align-middle" />
  }
  if (typeof valor === 'string') return <>{valor}</>
  return <><AnimatedNumber value={valor} decimals={decimais} />{sufixo}</>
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
      <Vidro className="flex w-full max-w-[980px] items-center justify-between gap-3 rounded-full py-2 pl-2 pr-2">
        <Link to="/" className="flex items-center gap-2.5 rounded-full pr-2" aria-label="Portal URE Leste 3 — início">
          <img src="/logo-ure.png" alt="" className="h-10 w-10 rounded-full object-contain p-1" style={{ background: fundoOuro }} />
          <span className="text-sm font-bold tracking-[-0.01em] text-white">Portal URE Leste 3</span>
        </Link>
        <nav className="flex items-center" aria-label="Navegação principal" onMouseLeave={() => setHover(null)}>
          <LayoutGroup id="landing-nav">
            {secoes.map((s) => (
              <a key={s.id} href={`#${s.id}`} onMouseEnter={() => setHover(s.id)} className="relative hidden rounded-full px-3.5 py-2 text-[13px] font-medium text-white/70 transition-colors hover:text-white md:block">
                {hover === s.id && <motion.span layoutId="landing-nav-pilula" className="absolute inset-0 rounded-full bg-white/[0.12]" transition={mola} />}
                <span className="relative">{s.rotulo}</span>
              </a>
            ))}
          </LayoutGroup>
        </nav>
        <Link to="/login" className="ds-reflexo inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-bold text-[#081A33] shadow-[0_8px_24px_rgba(245,185,33,0.35)]" style={{ background: fundoOuro }}>
          Entrar <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Vidro>
    </motion.header>
  )
}

function IlhaAoVivo({ dados }: { dados: DadosAoVivo }) {
  const reduzirMovimento = useReducedMotion()
  const [expandida, setExpandida] = useState(false)
  const ultimo = dados.recentes[0]

  useEffect(() => {
    if (!dados.atualizadoEm || !ultimo || reduzirMovimento) return
    setExpandida(true)
    const timer = setTimeout(() => setExpandida(false), 3800)
    return () => clearTimeout(timer)
  }, [dados.atualizadoEm, ultimo, reduzirMovimento])

  return (
    <motion.button
      type="button"
      onClick={() => setExpandida((e) => !e)}
      aria-label={expandida && ultimo ? `Último chamado: ${ultimo.tipo}` : 'Status ao vivo'}
      className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center overflow-hidden bg-black px-3 text-left text-white shadow-[0_6px_20px_rgba(0,0,0,0.5)]"
      initial={false}
      animate={expandida && ultimo ? { width: 300, height: 62, borderRadius: 30 } : { width: 132, height: 32, borderRadius: 20 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {expandida && ultimo ? (
          <motion.span key="e" className="flex w-full items-center gap-3" initial={{ opacity: 0, scale: 0.8, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.8, filter: 'blur(6px)' }} transition={{ duration: 0.3 }}>
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full" style={{ backgroundColor: `${corStatusChamado(ultimo.status)}33`, color: corStatusChamado(ultimo.status) }}>
              {ultimo.status === 'RESOLVIDO' ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold">{ultimo.tipo}</span>
              <span className="block truncate text-[11px] text-white/60">{rotuloStatusChamado(ultimo.status)} · {ultimo.unidade}</span>
            </span>
          </motion.span>
        ) : (
          <motion.span key="c" className="flex w-full items-center justify-center gap-2 text-[11px] font-semibold text-[#A7F3D0]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PontoAoVivo ativo={dados.online} /> ao vivo
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

function PainelAoVivo({ dados }: { dados: DadosAoVivo }) {
  const reduzirMovimento = useReducedMotion()
  const agora = useAgora(30_000)
  const { kpis, equipamentos, recentes } = dados
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotX = useSpring(useTransform(y, [-0.5, 0.5], [9, -9]), molaSuave)
  const rotY = useSpring(useTransform(x, [-0.5, 0.5], [-11, 11]), molaSuave)

  const blocos = [
    { rotulo: 'Em atendimento', valor: kpis?.andamento, detalhe: kpis ? `${kpis.abertos} na fila` : '', cor: '#93C5FD' },
    { rotulo: 'Resolvidos', valor: dados.taxaResolucao, sufixo: '%', detalhe: kpis ? `${kpis.resolvidos.toLocaleString('pt-BR')} chamados` : '', cor: '#6EE7B7' },
    { rotulo: 'Equipamentos', valor: equipamentos?.total, detalhe: equipamentos ? `${equipamentos.unidades} unidades` : '', cor: '#FFD873' },
  ]

  return (
    <div
      id="demonstracao"
      className="relative flex w-full justify-center [perspective:1400px] lg:max-w-[560px]"
      onPointerMove={(e) => {
        if (reduzirMovimento || e.pointerType === 'touch') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left) / r.width - 0.5)
        y.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-[90px]"
        style={{ background: `conic-gradient(from 0deg, ${AZUL}, ${OURO}, #38BDF8, ${AZUL})` }}
        animate={reduzirMovimento ? undefined : { rotate: 360 }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
        aria-hidden="true"
      />
      <motion.div
        initial={reduzirMovimento ? false : { opacity: 0, y: 80, rotateX: 25, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        transition={{ duration: 1.1, delay: 0.35, ease: curva }}
        style={{ rotateX: rotX, rotateY: rotY, transformStyle: 'preserve-3d' }}
        className="vidro vidro-espesso relative w-full rounded-[40px] p-2.5"
      >
        <div className="relative overflow-hidden rounded-[32px] bg-[#081A33]/80 px-4 pb-4 pt-16 sm:px-5">
          <IlhaAoVivo dados={dados} />
          <div className="flex items-end justify-between gap-3 px-1">
            <div>
              <p className="text-[13px] text-white/55">Agora na regional</p>
              <p className="mt-1 text-[30px] font-bold leading-[36px] tracking-[-0.03em] text-white">
                <Valor valor={kpis?.total} /> <span className="text-white/45">chamados</span>
              </p>
            </div>
            <p className="pb-1.5 text-[11px] font-semibold text-white/45" aria-live="polite">
              <AtualizadoHa desde={dados.atualizadoEm} online={dados.online} />
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
            {blocos.map((item, indice) => (
              <motion.div key={item.rotulo} initial={reduzirMovimento ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.6 + indice * 0.08, ease: curva }}>
                <Vidro nivel="fino" className="rounded-[20px] p-3 sm:p-3.5">
                  <p className="text-[10px] font-semibold leading-tight text-white/50 sm:truncate sm:uppercase sm:tracking-wider">{item.rotulo}</p>
                  <p className="mt-1.5 text-xl font-bold text-white sm:text-[28px] sm:leading-8">
                    <Valor valor={item.valor} sufixo={item.sufixo} />
                  </p>
                  <p className="mt-1 hidden truncate text-[11px] sm:block" style={{ color: item.cor }}>{item.detalhe || ' '}</p>
                </Vidro>
              </motion.div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between px-1 pb-2">
            <span className="text-sm font-bold text-white">Atividade recente</span>
            <Link to="/matriz" className="text-[11px] font-semibold hover:underline" style={{ color: OURO }}>Ver painel</Link>
          </div>
          <div className="flex min-h-[248px] flex-col gap-2">
            {recentes.length === 0 && [0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-[18px] bg-white/[0.06]" aria-hidden="true" />)}
            <AnimatePresence initial={false} mode="popLayout">
              {recentes.map((chamado, indice) => {
                const cor = corStatusChamado(chamado.status)
                return (
                  <motion.div
                    key={chamado.id}
                    layout={!reduzirMovimento}
                    initial={reduzirMovimento ? false : { opacity: 0, y: -24, scale: 0.94, filter: 'blur(8px)' }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                    exit={reduzirMovimento ? undefined : { opacity: 0, y: 24, scale: 0.9, filter: 'blur(8px)' }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28, delay: indice * 0.05 }}
                  >
                    <Vidro nivel="fino" className="flex items-center gap-2.5 rounded-[18px] p-2.5">
                      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px]" style={{ backgroundColor: `${cor}26`, color: cor }}>
                        {chamado.status === 'RESOLVIDO' ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Clock className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-white">{chamado.tipo}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-white/55">{chamado.unidade} · {tempoRelativo(chamado.ultimaAtualizacao, agora)}</span>
                      </span>
                      <span className="hidden flex-none rounded-full px-2 py-1 text-[10px] font-semibold min-[420px]:block" style={{ backgroundColor: `${cor}22`, color: cor }}>
                        {rotuloStatusChamado(chamado.status)}
                      </span>
                    </Vidro>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function Hero({ dados }: { dados: DadosAoVivo }) {
  const reduzirMovimento = useReducedMotion()
  const entrada = (atraso: number) => ({
    initial: reduzirMovimento ? false : { opacity: 0, y: 24, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.8, delay: atraso, ease: curva },
  })

  const chips = [
    { rotulo: 'resolvidos', valor: dados.kpis?.resolvidos, icone: CheckCircle2, cor: '#34D399' },
    { rotulo: 'equipamentos', valor: dados.equipamentos?.total, icone: MonitorCog, cor: OURO },
    { rotulo: 'escolas', valor: dados.totalEscolas, icone: School, cor: '#60A5FA' },
  ]

  return (
    <section className="mx-auto grid min-h-[100svh] max-w-[1280px] items-center gap-14 px-5 pb-16 pt-32 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-28" aria-labelledby="titulo-principal">
      <div>
        <motion.span {...entrada(0.1)} className="vidro vidro-fino inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white/85">
          <PontoAoVivo ativo={dados.online} /> Portal de gestão educacional · ao vivo
        </motion.span>
        <h1 id="titulo-principal" className="mt-7 text-[clamp(2.6rem,6vw,4.75rem)] font-extrabold leading-[1.02] tracking-[-0.05em] text-white">
          <TituloLetras texto="Gestão de chamados e equipamentos" atraso={0.15} />{' '}
          <TituloLetras texto="em um só lugar." className="ds-ouro" atraso={1.1} />
        </h1>
        <motion.p {...entrada(1.3)} className="mt-6 max-w-[540px] text-lg leading-relaxed text-white/65">
          Centralize o atendimento técnico das escolas, acompanhe o inventário de equipamentos e monitore o desempenho da rede em tempo real.
        </motion.p>
        <motion.div {...entrada(1.45)} className="mt-9 flex flex-col gap-3 min-[420px]:flex-row">
          <Link to="/login" className="ds-reflexo group inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl px-7 text-base font-bold text-[#081A33] shadow-[0_14px_40px_-8px_rgba(245,185,33,0.6)] transition-transform hover:-translate-y-0.5" style={{ background: fundoOuro }}>
            Acessar o portal <ArrowRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
          <Link to="/chamado/novo" onPointerMove={moverLuz} className="vidro inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl px-7 text-base font-semibold text-white transition-transform hover:-translate-y-0.5">
            <Plus className="h-[18px] w-[18px]" style={{ color: OURO }} aria-hidden="true" /> Abrir um chamado
          </Link>
        </motion.div>
        <motion.div {...entrada(1.6)} className="mt-10 flex flex-wrap gap-2.5">
          {chips.map((c) => (
            <Vidro key={c.rotulo} nivel="fino" className="flex items-center gap-2 rounded-full py-2 pl-2.5 pr-4 text-sm text-white/65">
              <c.icone className="h-4 w-4" style={{ color: c.cor }} aria-hidden="true" />
              <strong className="font-bold text-white"><Valor valor={c.valor} /></strong> {c.rotulo}
            </Vidro>
          ))}
        </motion.div>
      </div>
      <PainelAoVivo dados={dados} />
    </section>
  )
}

function TituloSecao({ id, rotulo, titulo, descricao, centro = false }: { id: string; rotulo: string; titulo: React.ReactNode; descricao: string; centro?: boolean }) {
  return (
    <Reveal className={`mb-12 max-w-[680px] ${centro ? 'mx-auto text-center' : ''}`}>
      <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: OURO }}>{rotulo}</p>
      <h2 id={`titulo-${id}`} className="mt-3 text-[clamp(2rem,4.5vw,3.25rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-white">{titulo}</h2>
      <p className="mt-4 text-base leading-relaxed text-white/60">{descricao}</p>
    </Reveal>
  )
}

function SecaoModulos() {
  return (
    <section id="modulos" className="mx-auto max-w-[1280px] scroll-mt-28 px-5 py-20 sm:px-8" aria-labelledby="titulo-modulos">
      <TituloSecao id="modulos" centro rotulo="Acesso rápido" titulo={<>Tudo a <span className="ds-ouro">um toque</span>.</>} descricao="Abra um chamado, consulte um protocolo ou veja os painéis públicos sem precisar entrar. Passe o mouse ou o dedo pelo dock." />
      <Reveal>
        <Dock itens={modulos} />
      </Reveal>
    </section>
  )
}

function StatAoVivo({
  rotulo, valor, decimais = 0, sufixo, detalhe, icone: Icone, cor, indice,
}: {
  rotulo: string
  valor: number | string | null | undefined
  decimais?: number
  sufixo?: string
  detalhe: string
  icone: ComponentType<{ className?: string }>
  cor: string
  indice: number
}) {
  const reduzirMovimento = useReducedMotion()
  const anterior = useRef<number | null>(null)
  const [delta, setDelta] = useState<{ id: number; valor: number } | null>(null)

  useEffect(() => {
    if (typeof valor !== 'number') return
    const antes = anterior.current
    anterior.current = valor
    if (antes === null || decimais > 0) return
    const diferenca = Math.round(valor - antes)
    if (diferenca > 0) setDelta({ id: Date.now(), valor: diferenca })
  }, [valor, decimais])

  useEffect(() => {
    if (!delta) return
    const timer = setTimeout(() => setDelta(null), 2400)
    return () => clearTimeout(timer)
  }, [delta])

  return (
    <motion.div
      initial={reduzirMovimento ? false : { opacity: 0, y: 40, rotateX: -20 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, delay: indice * 0.08, ease: curva }}
      whileHover={reduzirMovimento ? undefined : { y: -8, scale: 1.02 }}
    >
      <Vidro className="h-full rounded-[28px] p-6 sm:p-7">
        <div className="flex items-center justify-between">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]" style={{ backgroundColor: `${cor}26`, color: cor }}>
            <Icone className="h-5 w-5" aria-hidden="true" />
          </span>
          <AnimatePresence>
            {delta && (
              <motion.span key={delta.id} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.4 }} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ backgroundColor: `${cor}26`, color: cor }}>
                +{delta.valor.toLocaleString('pt-BR')}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <p className="mt-7 text-[clamp(2.25rem,4vw,3.25rem)] font-extrabold leading-none tracking-[-0.04em] text-white">
          <Valor valor={valor} decimais={decimais} sufixo={sufixo} />
        </p>
        <p className="mt-3 text-sm font-semibold text-white">{rotulo}</p>
        <p className="mt-1 text-[13px] text-white/50">{detalhe}</p>
      </Vidro>
    </motion.div>
  )
}

function AnelResolucao({ taxa, resolvidos, total }: { taxa: number | null; resolvidos?: number; total?: number }) {
  const reduzirMovimento = useReducedMotion()
  const referencia = useRef<HTMLDivElement>(null)
  const visivel = useInView(referencia, { once: true, margin: '0px 0px -60px 0px' })
  const raio = 66
  const circunferencia = 2 * Math.PI * raio
  const progresso = taxa === null || !visivel ? 0 : Math.min(1, taxa / 100)

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
      <div ref={referencia} className="relative h-40 w-40 flex-none">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="landing-anel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={AZUL} />
              <stop offset="100%" stopColor={OURO} />
            </linearGradient>
          </defs>
          <circle cx="80" cy="80" r={raio} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="14" />
          <motion.circle
            cx="80" cy="80" r={raio} fill="none" stroke="url(#landing-anel)" strokeWidth="14" strokeLinecap="round"
            strokeDasharray={circunferencia}
            initial={{ strokeDashoffset: circunferencia }}
            animate={{ strokeDashoffset: circunferencia * (1 - progresso) }}
            transition={{ duration: reduzirMovimento ? 0 : 1.6, ease: curva }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tracking-[-0.03em] text-white"><Valor valor={taxa} sufixo="%" /></span>
          <span className="text-[11px] text-white/50">resolvidos</span>
        </div>
      </div>
      <div>
        <h3 className="text-lg font-bold text-white">Taxa de resolução</h3>
        <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-white/55">
          {resolvidos !== undefined && total !== undefined
            ? `${resolvidos.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} chamados abertos pelas escolas já foram concluídos.`
            : 'Carregando os chamados da regional…'}
        </p>
      </div>
    </div>
  )
}

function InventarioPorStatus({ equipamentos }: { equipamentos: ResumoEquipamentosPublico | null }) {
  const reduzirMovimento = useReducedMotion()
  const status = Object.entries(equipamentos?.porStatus ?? {}).sort((a, b) => b[1] - a[1])
  const total = equipamentos?.total || 1
  const maiorCategoria = equipamentos?.categorias[0]?.quantidade || 1

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold text-white">Inventário por situação</h3>
        <span className="text-xs text-white/50"><Valor valor={equipamentos?.total} /> itens</span>
      </div>

      <div className="mt-5 flex h-3.5 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label="Distribuição dos equipamentos por situação">
        {status.map(([nome, qtd], indice) => (
          <motion.div
            key={nome}
            initial={{ width: 0 }}
            whileInView={{ width: `${(qtd / total) * 100}%` }}
            viewport={{ once: true }}
            transition={{ duration: reduzirMovimento ? 0 : 1.1, delay: reduzirMovimento ? 0 : 0.15 + indice * 0.1, ease: curva }}
            style={{ backgroundColor: CORES_STATUS_EQUIPAMENTO[nome] ?? '#64748B' }}
            className="h-full"
          />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {status.map(([nome, qtd]) => (
          <li key={nome} className="flex items-center gap-2 text-xs text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CORES_STATUS_EQUIPAMENTO[nome] ?? '#64748B' }} />
            {nome} <span className="font-semibold tabular-nums text-white">{qtd.toLocaleString('pt-BR')}</span>
          </li>
        ))}
      </ul>

      <h4 className="mt-8 text-xs font-bold uppercase tracking-[0.14em] text-white/45">Categorias com mais itens</h4>
      <ul className="mt-4 flex flex-col gap-3">
        {(equipamentos?.categorias ?? []).map((categoria, indice) => (
          <li key={categoria.nome} className="grid grid-cols-[88px_1fr_56px] items-center gap-3 text-sm">
            <span className="truncate text-white/70">{categoria.nome}</span>
            <span className="h-2 overflow-hidden rounded-full bg-white/10">
              <motion.span
                className="block h-full rounded-full"
                style={{ background: `linear-gradient(90deg, #D99A0B, ${OURO}, #FFE9B3)` }}
                initial={{ width: 0 }}
                whileInView={{ width: `${(categoria.quantidade / maiorCategoria) * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: reduzirMovimento ? 0 : 1, delay: reduzirMovimento ? 0 : 0.2 + indice * 0.08, ease: curva }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums text-white">{categoria.quantidade.toLocaleString('pt-BR')}</span>
          </li>
        ))}
        {!equipamentos && [0, 1, 2, 3].map((i) => <li key={i} className="h-4 animate-pulse rounded bg-white/10" />)}
      </ul>
    </div>
  )
}

function SecaoNumeros({ dados }: { dados: DadosAoVivo }) {
  const { kpis, equipamentos } = dados

  return (
    <section id="numeros" className="mx-auto max-w-[1280px] scroll-mt-28 px-5 py-20 sm:px-8" aria-labelledby="titulo-numeros">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <TituloSecao id="numeros" rotulo="Ao vivo" titulo={<>A regional em números, <span className="ds-ouro">agora</span>.</>} descricao="Dados lidos direto dos sistemas de chamados e de inventário. Os números se atualizam sozinhos enquanto a página está aberta." />
        <Reveal className="mb-12">
          <Vidro nivel="fino" className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-white/70">
            <PontoAoVivo ativo={dados.online} />
            <span aria-live="polite"><AtualizadoHa desde={dados.atualizadoEm} online={dados.online} /></span>
          </Vidro>
        </Reveal>
      </div>

      <div className="grid gap-4 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        <StatAoVivo indice={0} rotulo="Chamados resolvidos" valor={kpis?.resolvidos} icone={CheckCircle2} cor="#34D399"
          detalhe={kpis ? `${kpis.andamento.toLocaleString('pt-BR')} em atendimento agora` : 'Carregando…'} />
        <StatAoVivo indice={1} rotulo="Equipamentos no inventário" valor={equipamentos?.total} icone={MonitorCog} cor={OURO}
          detalhe={equipamentos ? `${(equipamentos.porStatus['Disponível'] ?? 0).toLocaleString('pt-BR')} disponíveis para uso` : 'Carregando…'} />
        <StatAoVivo indice={2} rotulo="Escolas atendidas" valor={dados.totalEscolas} icone={School} cor="#60A5FA"
          detalhe="Unidades da URE Leste 3" />
        <StatAoVivo indice={3} rotulo="Nota do atendimento" valor={dados.notaMedia} decimais={1} sufixo=" / 5" icone={Star} cor="#FFD873"
          detalhe={dados.totalAvaliacoes ? `${dados.totalAvaliacoes.toLocaleString('pt-BR')} avaliações das escolas` : 'Média das avaliações'} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Reveal>
          <Vidro className="h-full rounded-[28px] p-6 sm:p-8">
            <AnelResolucao taxa={dados.taxaResolucao} resolvidos={kpis?.resolvidos} total={kpis?.total} />
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
              {[
                { rotulo: 'Na fila', valor: kpis?.abertos, cor: '#FB7185' },
                { rotulo: 'Aguardando escola', valor: kpis ? kpis.comunicado + kpis.aguardandoConferencia : undefined, cor: '#C084FC' },
                { rotulo: 'Alta prioridade', valor: kpis?.altaPrioridade, cor: OURO },
              ].map((item) => (
                <div key={item.rotulo}>
                  <p className="text-2xl font-bold text-white"><Valor valor={item.valor} /></p>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/50">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.cor }} />{item.rotulo}
                  </p>
                </div>
              ))}
            </div>
          </Vidro>
        </Reveal>
        <Reveal delay={0.08}>
          <Vidro className="h-full rounded-[28px] p-6 sm:p-8">
            <InventarioPorStatus equipamentos={equipamentos} />
          </Vidro>
        </Reveal>
      </div>
    </section>
  )
}

function FaixaEscolas({ escolas }: { escolas: string[] }) {
  if (escolas.length === 0) return null
  const lista = [...escolas, ...escolas]
  return (
    <section className="px-5 py-6 sm:px-8" aria-label={`${escolas.length} escolas atendidas pelo portal`}>
      <Vidro nivel="fino" className="landing-marquee mx-auto max-w-[1280px] overflow-hidden rounded-full py-4">
        <ul className="landing-marquee-trilho" aria-hidden="true">
          {lista.map((nome, indice) => (
            <li key={`${nome}-${indice}`} className="flex flex-none items-center gap-3 px-5 text-sm font-medium text-white/60">
              <School className="h-4 w-4" style={{ color: OURO }} />
              {nome}
            </li>
          ))}
        </ul>
      </Vidro>
    </section>
  )
}

function SecaoRecursos() {
  const reduzirMovimento = useReducedMotion()
  return (
    <section id="recursos" className="mx-auto max-w-[1280px] scroll-mt-28 px-5 py-20 sm:px-8" aria-labelledby="titulo-recursos">
      <TituloSecao id="recursos" rotulo="Recursos" titulo="Tudo que sua regional precisa." descricao="Ferramentas integradas para suporte técnico, inventário e monitoramento." />
      <div className="grid gap-5 [perspective:1200px] md:grid-cols-3">
        {recursos.map((r, indice) => (
          <motion.div
            key={r.titulo}
            initial={reduzirMovimento ? false : { opacity: 0, y: 40, rotateX: -18 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.8, delay: indice * 0.1, ease: curva }}
            whileHover={reduzirMovimento ? undefined : { y: -10, rotateX: 4 }}
          >
            <Vidro className="group h-full rounded-[30px] p-7 sm:p-8">
              <motion.span
                className="flex h-14 w-14 items-center justify-center rounded-[18px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_28px_rgba(0,0,0,0.35)]"
                style={{ background: r.fundo }}
                whileHover={reduzirMovimento ? undefined : { rotate: [0, -8, 8, 0], scale: 1.08 }}
                transition={{ duration: 0.5 }}
              >
                <r.icone className="h-6 w-6" aria-hidden="true" />
              </motion.span>
              <h3 className="mt-7 text-xl font-bold text-white">{r.titulo}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/60">{r.descricao}</p>
            </Vidro>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

function SecaoPerfis() {
  const reduzirMovimento = useReducedMotion()
  return (
    <section id="perfis" className="mx-auto max-w-[1280px] scroll-mt-28 px-5 py-20 sm:px-8" aria-labelledby="titulo-perfis">
      <TituloSecao id="perfis" rotulo="Perfis" titulo="Feito para cada função." descricao="Acesso por função com painéis dedicados." />
      <div className="grid gap-5 md:grid-cols-3">
        {perfis.map((p, indice) => (
          <motion.div key={p.titulo} initial={reduzirMovimento ? false : { opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-50px' }} transition={{ duration: 0.7, delay: indice * 0.1, ease: curva }}>
            <Vidro nivel="fino" className="flex h-full items-start gap-4 rounded-[26px] p-6">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-white/10" style={{ color: OURO }}>
                <p.icone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-lg font-bold text-white">{p.titulo}</span>
                <span className="mt-1 block text-sm leading-relaxed text-white/55">{p.descricao}</span>
              </span>
            </Vidro>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

function SecaoChamada() {
  const reduzirMovimento = useReducedMotion()
  return (
    <section className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8" aria-labelledby="titulo-chamada">
      <Reveal>
        <div className="relative">
          <motion.div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 blur-[100px]"
            style={{ background: `conic-gradient(from 90deg, ${AZUL}, ${OURO}, ${AZUL})` }}
            animate={reduzirMovimento ? undefined : { rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            aria-hidden="true"
          />
          <Vidro nivel="espesso" className="flex flex-col items-center rounded-[40px] px-6 py-16 text-center sm:py-20">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/70">
              <Sparkles className="h-4 w-4" style={{ color: OURO }} aria-hidden="true" /> Tecnologia a serviço da educação
            </span>
            <h2 id="titulo-chamada" className="mt-5 text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[1.05] tracking-[-0.045em] text-white">
              Pronto para <span className="ds-ouro">começar</span>?
            </h2>
            <p className="mt-4 max-w-[460px] text-base text-white/65">Acesse com suas credenciais institucionais e comece a usar hoje.</p>
            <Link to="/login" className="ds-reflexo group mt-9 inline-flex min-h-[56px] items-center gap-2 rounded-2xl px-8 text-base font-bold text-[#081A33] shadow-[0_14px_40px_-8px_rgba(245,185,33,0.6)] transition-transform hover:-translate-y-0.5" style={{ background: fundoOuro }}>
              Entrar no portal <ArrowRight className="h-[18px] w-[18px] transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </Vidro>
        </div>
      </Reveal>
    </section>
  )
}

export default function LandingView() {
  const dados = useDadosAoVivo()

  return (
    <div className="relative min-h-screen overflow-x-hidden font-sans text-white antialiased selection:bg-[#F5B921]/40">
      <a href="#conteudo" className="fixed left-4 top-3 z-[90] -translate-y-24 rounded-lg bg-[#F5B921] px-4 py-3 text-sm font-semibold text-[#081A33] transition-transform focus:translate-y-0">
        Ir para o conteúdo
      </a>
      <FundoVivo />
      <BarraProgresso />
      <Cabecalho />
      <main id="conteudo">
        <Hero dados={dados} />
        <SecaoModulos />
        <SecaoNumeros dados={dados} />
        <FaixaEscolas escolas={dados.escolas} />
        <SecaoRecursos />
        <SecaoPerfis />
        <SecaoChamada />
      </main>
      <footer className="mx-auto flex max-w-[1280px] flex-col gap-4 border-t border-white/10 px-5 py-8 text-[13px] text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>© 2026 Portal URE Leste 3 — SETEC</p>
        <nav className="flex flex-wrap gap-5" aria-label="Rodapé">
          <Link to="/matriz" className="transition-colors hover:text-white">Painel geral</Link>
          <Link to="/design-system" className="transition-colors hover:text-white">Design System</Link>
          <Link to="/login" className="transition-colors hover:text-white">Entrar</Link>
        </nav>
      </footer>
    </div>
  )
}
