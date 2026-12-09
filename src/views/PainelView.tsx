import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle, ArrowRight, BookOpen, CheckCircle2, ClipboardList, Headset, Layers,
  MessageCircle, Monitor, Plus, Radar, Radio, School, ShieldCheck, Sparkles, Star, Wrench,
} from 'lucide-react'
import { Reveal, Stagger, staggerItem } from '@/components/motion/Reveal'
import { AnimatedNumber } from '@/components/motion/AnimatedNumber'
import { Magnetic } from '@/components/motion/Magnetic'
import { curva, fundoOuro, moverLuz } from '@/components/motion/LiquidGlass'
import DonutCard from '@/components/ui/DonutCard'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import ResumoDiarioIa from '@/components/ui/ResumoDiarioIa'
import { ProgressRing } from '@/components/ui/ProgressRing'
import AtividadesRecentes from '@/components/ui/AtividadesRecentes'
import { listarEquipamentosGlobal, listarEquipamentosDaFilial, listarCatalogo, pct, resumirStatus } from '@/api/sce'
import { listarChamados, rotuloStatusChamado } from '@/api/chamados'
import { getFeedbackStats, type FeedbackStats } from '@/api/feedback'
import { useAuthStore } from '@/stores/auth'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import type { Chamado, Equipamento } from '@/types'

const CORES_STATUS: Record<string, string> = {
  Disponível: '#22C55E',
  Manutenção: '#F5B921',
  Quebrado: '#F43F5E',
  Extraviado: '#64748B',
  Emprestado: '#3B82F6',
  Inservível: '#9333EA',
  'Em verificação': '#06B6D4',
}

const PRIORIDADE_STATUS = ['Quebrado', 'Manutenção', 'Em verificação', 'Extraviado', 'Emprestado']

function prioridade(status: string) {
  const i = PRIORIDADE_STATUS.indexOf(status)
  return i === -1 ? PRIORIDADE_STATUS.length : i
}

const CORES_NOTA = ['#F43F5E', '#FB923C', '#FBBF24', '#60A5FA', '#22C55E']
const PALETA_CATEGORIAS = ['#2563EB', '#F5B921', '#22C55E', '#06B6D4', '#9333EA', '#F43F5E', '#64748B', '#FB923C', '#0F766E', '#93C5FD']

function saudacao() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

function contarPor(equipamentos: Equipamento[], campo: 'status' | 'categoria') {
  const contagem: Record<string, number> = {}
  for (const eq of equipamentos) {
    const chave = (campo === 'status' ? eq.status : eq.categoria) || 'Não informado'
    contagem[chave] = (contagem[chave] ?? 0) + 1
  }
  return contagem
}

function tempoRelativo(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (!Number.isFinite(min)) return '—'
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'ontem' : `há ${d} dias`
}

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return agora
}

function CabecalhoCard({ eyebrow, icone: Icone, titulo, descricao, direita }: { eyebrow: string; icone: typeof Monitor; titulo: string; descricao?: string; direita?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <span className="eyebrow"><Icone className="h-3.5 w-3.5" /> {eyebrow}</span>
        <h2 className="mt-2 text-base font-extrabold text-ink">{titulo}</h2>
        {descricao && <p className="mt-1 text-xs text-ink-faint">{descricao}</p>}
      </div>
      {direita}
    </div>
  )
}

function DistribuicaoNotas({ stats }: { stats: FeedbackStats }) {
  const reduzirMovimento = useReducedMotion()
  const porNota = stats.avaliacoes.porNota
  const maior = Math.max(1, ...[1, 2, 3, 4, 5].map((n) => porNota[String(n)] ?? 0))
  const media = typeof stats.avaliacoes.media === 'number' ? stats.avaliacoes.media : null

  return (
    <div>
      <div className="flex items-end gap-3">
        <span className="text-5xl font-extrabold tracking-[-0.04em] text-ink">
          {media !== null ? <AnimatedNumber value={media} decimals={1} /> : '—'}
        </span>
        <span className="pb-2 text-sm text-ink-faint">/ 5 · {stats.avaliacoes.total} avaliações</span>
      </div>
      <div className="mt-1 flex gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={`h-4 w-4 ${media !== null && n <= Math.round(media) ? 'fill-[#F5B921] text-[#F5B921]' : 'text-line-soft'}`} />
        ))}
      </div>
      <ul className="mt-5 flex flex-col gap-2.5">
        {[5, 4, 3, 2, 1].map((n) => {
          const qtd = porNota[String(n)] ?? 0
          return (
            <li key={n} className="grid grid-cols-[42px_1fr_32px] items-center gap-3 text-xs">
              <span className="font-semibold text-ink-soft">Nota {n}</span>
              <span className="h-2 overflow-hidden rounded-full bg-line/70">
                <motion.span
                  className="block h-full rounded-full"
                  style={{ backgroundColor: CORES_NOTA[n - 1] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${(qtd / maior) * 100}%` }}
                  transition={{ duration: reduzirMovimento ? 0 : 0.9, delay: reduzirMovimento ? 0 : (5 - n) * 0.07, ease: curva }}
                />
              </span>
              <span className="text-right font-bold tabular-nums text-ink">{qtd}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function PainelView() {
  const auth = useAuthStore()
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const agora = useRelogio()
  const ehMatriz = ['ADMIN', 'TECNICO'].includes(auth.user?.nivel || '')
  const ehEscola = ['GESTOR', 'VISUALIZADOR'].includes(auth.user?.nivel || '')
  const ehAdmin = auth.user?.nivel === 'ADMIN'
  const [porStatus, setPorStatus] = useState<Record<string, number>>({})
  const [porCategoria, setPorCategoria] = useState<Record<string, number>>({})
  const [totalEquip, setTotalEquip] = useState(0)
  const [equipUnidade, setEquipUnidade] = useState<Equipamento[]>([])
  const [chamados, setChamados] = useState<Chamado[]>([])
  const [totalChamados, setTotalChamados] = useState(0)
  const [totalModelos, setTotalModelos] = useState<number | null>(null)
  const [avaliacao, setAvaliacao] = useState<FeedbackStats | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = async (silencioso = false) => {
    if (!silencioso) setCarregando(true)
    try {
      if (ehMatriz) {
        const r = await listarEquipamentosGlobal({ limite: 8 })
        setPorStatus(r.stats?.porStatus ?? {})
        setPorCategoria(r.stats?.porCategoria ?? {})
        setTotalEquip(r.total ?? 0)
      } else {
        const itens = (await listarEquipamentosDaFilial()) ?? []
        setPorStatus(contarPor(itens, 'status'))
        setPorCategoria(contarPor(itens, 'categoria'))
        setTotalEquip(itens.length)
        setEquipUnidade(itens)
      }
      setErro('')
    } catch {
      if (!silencioso) setErro('Não foi possível carregar o inventário agora.')
    }

    try {
      const r = await listarChamados({ page: 1, limit: 50 })
      setChamados(r.data ?? [])
      setTotalChamados(r.meta?.total ?? 0)
    } catch {
      setChamados([])
    }

    if (ehMatriz) {
      try { setTotalModelos((await listarCatalogo()).length) } catch { setTotalModelos(null) }
    }
    if (ehAdmin) {
      try { setAvaliacao(await getFeedbackStats()) } catch { setAvaliacao(null) }
    }
    if (!silencioso) setCarregando(false)
  }

  useEffect(() => { void carregar() }, [])
  useAutoRefresh(() => carregar(true), AUTO_REFRESH_MS.normal, true)

  const resumo = useMemo(() => resumirStatus(porStatus), [porStatus])
  const coresCategoria = useMemo(
    () => Object.fromEntries(Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).map(([nome], i) => [nome, PALETA_CATEGORIAS[i % PALETA_CATEGORIAS.length]])),
    [porCategoria],
  )
  const total = resumo.total || totalEquip
  const nome = (auth.user?.nome ?? '').split(' ')[0]
  const pctDe = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const abertos = chamados.filter((c) => c.status !== 'RESOLVIDO').length
  const atencao = resumo.emManutencao + resumo.quebrados
  const equipDestaque = useMemo(
    () => [...equipUnidade].sort((a, b) => prioridade(a.status) - prioridade(b.status)).slice(0, 5),
    [equipUnidade],
  )
  const unidade = auth.user?.grupo || auth.user?.filial || ''
  const recentes = useMemo(
    () => [...chamados].sort((a, b) => new Date(b.ultimaAtualizacao).getTime() - new Date(a.ultimaAtualizacao).getTime()).slice(0, 5),
    [chamados],
  )

  const veEquipamentos = auth.podeAcessarRota('equipamentos')
  const atalhos: { titulo: string; desc: string; para: string; icone: typeof Monitor; fundo: string; externo?: boolean; rota?: string }[] = ehEscola
    ? [
        { titulo: 'Meus equipamentos', desc: 'Inventário da unidade', para: '/equipamentos', icone: Monitor, fundo: fundoOuro, rota: 'equipamentos' },
        { titulo: 'Meus chamados', desc: 'Acompanhe solicitações', para: '/chamados', icone: ClipboardList, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)', rota: 'chamados' },
        { titulo: 'Guias e manuais', desc: 'Consultas passo a passo', para: '/tutoriais', icone: BookOpen, fundo: 'linear-gradient(145deg,#34D399,#0F766E)', rota: 'tutoriais' },
        { titulo: 'Falar com SEINTEC', desc: 'lt3.seintec@educacao.sp.gov.br', para: 'mailto:lt3.seintec@educacao.sp.gov.br', icone: MessageCircle, fundo: 'linear-gradient(145deg,#818CF8,#312E81)', externo: true },
      ].filter((a: { rota?: string }) => !a.rota || auth.podeAcessarRota(a.rota))
    : [
        { titulo: 'Ver chamados', desc: 'Fila e atendimentos', para: '/chamados', icone: Headset, fundo: fundoOuro },
        { titulo: 'Inventário', desc: 'Equipamentos da rede', para: '/equipamentos', icone: Monitor, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)' },
        { titulo: 'Painel de APs', desc: 'Infraestrutura wireless', para: '/wifi-admin', icone: Radio, fundo: 'linear-gradient(145deg,#34D399,#0F766E)' },
        { titulo: 'Chat IA', desc: 'Assistente operacional', para: '/chat', icone: Sparkles, fundo: 'linear-gradient(145deg,#818CF8,#312E81)' },
      ]

  const kpis = [
    { label: 'Disponíveis', value: pctDe(resumo.disponiveis), color: 'good' as const, icon: CheckCircle2, desc: `${resumo.disponiveis.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`, link: '/equipamentos?status=disponivel' },
    { label: 'Em manutenção', value: pctDe(resumo.emManutencao), color: 'warn' as const, icon: Wrench, desc: `${resumo.emManutencao.toLocaleString('pt-BR')} itens`, link: '/equipamentos?status=manutencao' },
    { label: 'Quebrados', value: pctDe(resumo.quebrados), color: 'crit' as const, icon: AlertTriangle, desc: `${resumo.quebrados.toLocaleString('pt-BR')} precisam de atenção`, link: '/equipamentos?status=quebrado' },
    { label: 'Chamados abertos', value: chamados.length ? Math.round((abertos / chamados.length) * 100) : 0, color: 'accent' as const, icon: Headset, desc: `${abertos} dos últimos ${chamados.length}`, link: '/chamados' },
  ]

  return (
    <div className="space-y-6 pb-4">
      <Reveal>
        <section
          onPointerMove={moverLuz}
          className="vidro relative overflow-hidden rounded-[30px] bg-[#081A33] px-5 py-8 text-white lg:px-9 lg:py-10"
        >
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
            <motion.div
              className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#2563EB] opacity-50 blur-[90px]"
              animate={reduzirMovimento ? undefined : { x: [0, 60, 0], y: [0, 30, 0] }}
              transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-[#F5B921] opacity-30 blur-[100px]"
              animate={reduzirMovimento ? undefined : { x: [0, -50, 0], y: [0, -30, 0] }}
              transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            />
            <div className="ds-grade absolute inset-0" />
          </div>

          <div className="relative grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-end">
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
                <span className="inline-flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-[#34D399]" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
                  </span>
                  {ehEscola ? 'Painel da unidade' : 'Central de operações'}
                </span>
                {ehEscola && unidade && (
                  <>
                    <span className="text-white/35">·</span>
                    <span className="inline-flex min-w-0 items-center gap-1.5 normal-case tracking-normal text-white/75">
                      <School className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
                      <span className="truncate">{unidade}</span>
                    </span>
                  </>
                )}
                <span className="text-white/35">·</span>
                <span className="normal-case tracking-normal text-white/55">
                  {agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <motion.h1
                initial={reduzirMovimento ? false : { opacity: 0, y: 20, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.7, ease: curva }}
                className="m-0 text-4xl font-extrabold tracking-[-0.045em] sm:text-5xl lg:text-[56px] lg:leading-[1.02]"
              >
                {saudacao()}, <span className="ds-ouro">{nome || 'equipe'}</span>.
              </motion.h1>
              <motion.p
                initial={reduzirMovimento ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15, ease: curva }}
                className="mt-3 max-w-xl text-base leading-relaxed text-white/70 lg:text-lg"
              >
                {ehEscola
                  ? <>{totalChamados.toLocaleString('pt-BR')} chamado{totalChamados === 1 ? '' : 's'} no histórico da sua unidade e {total.toLocaleString('pt-BR')} equipamento{total === 1 ? '' : 's'} no inventário.{atencao > 0 && <> <strong className="text-[#FFD873]">{atencao.toLocaleString('pt-BR')} {atencao === 1 ? 'precisa' : 'precisam'} de atenção</strong>.</>}</>
                  : <>{totalChamados.toLocaleString('pt-BR')} chamados e {total.toLocaleString('pt-BR')} equipamentos na visão da rede. <strong className="text-[#FFD873]">{atencao.toLocaleString('pt-BR')} itens</strong> precisam de atenção.</>}
              </motion.p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {kpis.map((k, i) => (
                <motion.button
                  key={k.label}
                  type="button"
                  onClick={() => navigate(k.link)}
                  onPointerMove={moverLuz}
                  initial={reduzirMovimento ? false : { opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.15 + i * 0.07, ease: curva }}
                  whileHover={reduzirMovimento ? undefined : { y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  className="vidro vidro-fino group rounded-[22px] p-3 text-left sm:p-4"
                >
                  <div className="flex items-center gap-3">
                    <ProgressRing value={k.value} size={52} strokeWidth={6} color={k.color} className="text-white/30">
                      <k.icon className="h-[18px] w-[18px] text-white/85" aria-hidden="true" />
                    </ProgressRing>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase leading-tight tracking-wider text-white/55 sm:text-[11px]">{k.label}</p>
                      <p className="text-2xl font-extrabold tabular-nums">{k.value}%</p>
                    </div>
                  </div>
                  <p className="mt-2 flex items-center justify-between gap-2 text-xs text-white/60">
                    <span className="truncate">{k.desc}</span>
                    <ArrowRight className="h-4 w-4 flex-none -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
                  </p>
                </motion.button>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {ehAdmin && (
        <Reveal delay={0.05}>
          <ResumoDiarioIa />
        </Reveal>
      )}

      {ehEscola && (
        <Reveal delay={0.05}>
          <Magnetic className="block">
            <motion.a
              href="/chamado/novo"
              target="_blank"
              rel="noopener noreferrer"
              onPointerMove={moverLuz}
              whileHover={reduzirMovimento ? undefined : { y: -3 }}
              whileTap={{ scale: 0.98 }}
              className="vidro group relative flex items-center gap-4 overflow-hidden rounded-[26px] p-4 text-[#081A33] sm:p-5"
              style={{ background: fundoOuro }}
            >
              {!reduzirMovimento && (
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-white/40 blur-md"
                  animate={{ x: ['0%', '450%'] }}
                  transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 3.5, ease: 'easeInOut' }}
                />
              )}
              <motion.span
                className="relative flex h-14 w-14 flex-none items-center justify-center rounded-[18px] bg-[#081A33] text-[#FFD873] shadow-[0_12px_24px_-10px_rgba(8,26,51,0.7)]"
                whileHover={reduzirMovimento ? undefined : { rotate: [0, -8, 8, 0], scale: 1.06 }}
                transition={{ duration: 0.45 }}
              >
                <Headset className="h-6 w-6" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#081A33] shadow">
                  <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
              </motion.span>
              <span className="relative min-w-0 flex-1">
                <strong className="block text-lg font-extrabold tracking-[-0.02em]">Abrir novo chamado</strong>
                <span className="block text-sm text-[#081A33]/75">Solicite suporte para manutenção, dúvidas ou necessidades de equipamentos.</span>
              </span>
              <ArrowRight className="relative h-5 w-5 flex-none transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </motion.a>
          </Magnetic>
        </Reveal>
      )}

      {erro && (
        <div className="card flex items-center justify-between gap-4 border-crit/30 px-4 py-3 text-sm text-crit-text">
          <span>{erro}</span>
          <button onClick={() => carregar()} className="btn btn-outline">Tentar novamente</button>
        </div>
      )}

      <Stagger>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {carregando
            ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="card p-5"><div className="skeleton h-24 w-full" /></div>)
            : (
              <>
                <motion.div variants={staggerItem}><StatCard label="Equipamentos" value={total} tone="blue" detail="No inventário"><Monitor className="h-5 w-5" /></StatCard></motion.div>
                <motion.div variants={staggerItem}><StatCard label="Disponíveis" value={resumo.disponiveis} tone="green" detail={pct(resumo.disponiveis, total)}><CheckCircle2 className="h-5 w-5" /></StatCard></motion.div>
                <motion.div variants={staggerItem}><StatCard label="Em manutenção" value={resumo.emManutencao} tone="yellow" detail={pct(resumo.emManutencao, total)}><Wrench className="h-5 w-5" /></StatCard></motion.div>
                <motion.div variants={staggerItem}><StatCard label="Quebrados" value={resumo.quebrados} tone="red" detail={pct(resumo.quebrados, total)}><AlertTriangle className="h-5 w-5" /></StatCard></motion.div>
                {ehEscola
                  ? <motion.div variants={staggerItem}><StatCard label="Extraviados" value={resumo.extraviados} tone="slate" detail={pct(resumo.extraviados, total)}><Radar className="h-5 w-5" /></StatCard></motion.div>
                  : <motion.div variants={staggerItem}><StatCard label="Chamados" value={totalChamados} tone="purple" detail="Registros no escopo"><Headset className="h-5 w-5" /></StatCard></motion.div>}
              </>
            )}
        </div>
      </Stagger>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Reveal delay={0.05}>
          <section className="card h-full p-5 sm:p-6">
            <CabecalhoCard
              eyebrow="Inventário"
              icone={ShieldCheck}
              titulo="Status dos equipamentos"
              descricao="Distribuição atual do inventário"
              direita={totalModelos !== null ? (
                <div className="rounded-2xl bg-blue-soft px-3 py-2 text-center">
                  <strong className="block text-base text-blue"><AnimatedNumber value={totalModelos} /></strong>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue/70">modelos</span>
                </div>
              ) : undefined}
            />
            <DonutCard titulo="" fatias={porStatus} cores={CORES_STATUS} centerLabel={total ? total.toLocaleString('pt-BR') : ''} semCard />
          </section>
        </Reveal>

        <Reveal delay={0.1}>
          <section className="card h-full p-5 sm:p-6">
            <CabecalhoCard eyebrow="Inventário" icone={Layers} titulo="Equipamentos por categoria" descricao="Onde está concentrado o parque" />
            <DonutCard titulo="" fatias={porCategoria} cores={coresCategoria} centerLabel={String(Object.keys(porCategoria).length || '')} semCard />
          </section>
        </Reveal>

        <Reveal delay={0.15} className="lg:col-span-2 xl:col-span-1">
          <section className="card h-full p-5 sm:p-6">
            {ehAdmin && avaliacao?.avaliacoes ? (
              <>
                <CabecalhoCard eyebrow="Satisfação" icone={Star} titulo="Avaliação do atendimento" descricao="Notas dadas pelas escolas" />
                <DistribuicaoNotas stats={avaliacao} />
              </>
            ) : (
              <>
                <CabecalhoCard eyebrow="Atendimento" icone={Headset} titulo="Situação dos chamados" descricao={`Últimos ${chamados.length} registros`} />
                <DonutCard
                  titulo=""
                  fatias={{ Abertos: abertos, Resolvidos: chamados.length - abertos }}
                  cores={{ Abertos: '#F5B921', Resolvidos: '#22C55E' }}
                  centerLabel={String(chamados.length || '')}
                  semCard
                />
              </>
            )}
          </section>
        </Reveal>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {ehEscola && veEquipamentos && (
          <Reveal delay={0.05} className="xl:col-span-6">
            <section className="card h-full p-5 sm:p-6">
              <CabecalhoCard
                eyebrow="Inventário"
                icone={Monitor}
                titulo="Equipamentos da unidade"
                descricao="Os que pedem atenção aparecem primeiro"
                direita={<Link to="/equipamentos" className="btn btn-ghost min-h-9 px-3 text-xs">Ver todos <ArrowRight className="h-3.5 w-3.5" /></Link>}
              />
              <ul className="flex flex-col gap-2">
                {carregando && Array.from({ length: 4 }).map((_, i) => <li key={i} className="skeleton h-14" />)}
                {!carregando && equipDestaque.length === 0 && <li className="py-10 text-center text-sm text-ink-faint">Nenhum equipamento na unidade.</li>}
                {!carregando && equipDestaque.map((eq, i) => (
                  <motion.li
                    key={eq.id}
                    initial={reduzirMovimento ? false : { opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.45, delay: i * 0.06, ease: curva }}
                  >
                    <Link to={`/equipamentos?equipamento=${encodeURIComponent(eq.id)}`} className="group flex items-center gap-3 rounded-2xl border border-transparent px-3 py-2.5 transition hover:border-[var(--card-borda)] hover:bg-[var(--campo-bg)]">
                      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl text-white" style={{ background: CORES_STATUS[eq.status] ?? '#64748B' }}>
                        <Monitor className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{eq.modelo}</span>
                        <span className="block truncate text-[11px] text-ink-faint">{eq.categoria} · {eq.marca}{eq.patrimonio ? ` · ${eq.patrimonio}` : ''}</span>
                      </span>
                      <StatusPill status={eq.status} />
                    </Link>
                  </motion.li>
                ))}
              </ul>
            </section>
          </Reveal>
        )}

        <Reveal delay={0.05} className={ehEscola ? (veEquipamentos ? 'xl:col-span-6' : 'xl:col-span-12') : 'xl:col-span-5'}>
          <section className="card h-full p-5 sm:p-6">
            <CabecalhoCard
              eyebrow="Atendimento"
              icone={ClipboardList}
              titulo="Últimos chamados"
              direita={<Link to="/chamados" className="btn btn-ghost min-h-9 px-3 text-xs">Ver todos <ArrowRight className="h-3.5 w-3.5" /></Link>}
            />
            <ul className="flex flex-col gap-2">
              {carregando && Array.from({ length: 4 }).map((_, i) => <li key={i} className="skeleton h-14" />)}
              {!carregando && recentes.length === 0 && <li className="py-10 text-center text-sm text-ink-faint">Nenhum chamado no seu escopo.</li>}
              {recentes.map((c, i) => (
                <motion.li
                  key={c.id}
                  initial={reduzirMovimento ? false : { opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45, delay: i * 0.06, ease: curva }}
                >
                  <Link to={`/chamados?chamado=${encodeURIComponent(c.id)}`} className="group flex items-center gap-3 rounded-2xl border border-transparent px-3 py-2.5 transition hover:border-[var(--card-borda)] hover:bg-[var(--campo-bg)]">
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-soft font-mono text-[10px] font-bold text-blue">
                      #{c.protocolo.slice(-3)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">{c.tipo}</span>
                      <span className="block truncate text-[11px] text-ink-faint">{c.unidade} · {tempoRelativo(c.ultimaAtualizacao)}</span>
                    </span>
                    <StatusPill status={rotuloStatusChamado(c.status)} />
                  </Link>
                </motion.li>
              ))}
            </ul>
          </section>
        </Reveal>

        <Reveal delay={0.1} className={ehEscola ? 'xl:col-span-12' : 'xl:col-span-7'}>
          <AtividadesRecentes chamados={chamados} comEquipamentos={ehAdmin} carregando={carregando} />
        </Reveal>
      </div>

      <Reveal delay={0.1}>
        <section className="card p-5 sm:p-6">
          <CabecalhoCard eyebrow="Atalhos" icone={Sparkles} titulo="Acesso rápido" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {atalhos.map((atalho, i) => {
              const conteudo = (
                <>
                  <motion.span
                    className="flex h-12 w-12 flex-none items-center justify-center rounded-[15px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_22px_-8px_rgba(4,11,24,0.5)]"
                    style={{ background: atalho.fundo, color: atalho.fundo === fundoOuro ? '#081A33' : '#fff' }}
                    whileHover={reduzirMovimento ? undefined : { rotate: [0, -8, 8, 0], scale: 1.08 }}
                    transition={{ duration: 0.45 }}
                  >
                    <atalho.icone className="h-5 w-5" />
                  </motion.span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm font-bold text-ink">{atalho.titulo}</strong>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-faint">{atalho.desc}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 flex-none text-ink-faint transition group-hover:translate-x-1 group-hover:text-accent" />
                </>
              )
              const classe = 'group flex min-w-0 items-center gap-3 rounded-[20px] border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3.5 transition hover:-translate-y-1 hover:border-accent/50'
              return (
                <motion.div key={atalho.titulo} initial={reduzirMovimento ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: i * 0.06, ease: curva }}>
                  {atalho.externo
                    ? <a href={atalho.para} target="_blank" rel="noopener noreferrer" className={classe}>{conteudo}</a>
                    : <Link to={atalho.para} className={classe}>{conteudo}</Link>}
                </motion.div>
              )
            })}
          </div>
        </section>
      </Reveal>
    </div>
  )
}
