import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from 'framer-motion'
import {
  Activity, ArrowLeftRight, CheckCheck, CheckCircle2, Hand, Headset, Monitor, PackageMinus, PackagePlus, PencilLine, Siren, Trash2, Wrench,
} from 'lucide-react'
import { listarAuditoria, type AuditoriaItem } from '@/api/sce'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import type { Chamado } from '@/types'

type Origem = 'chamados' | 'equipamentos'
type Filtro = 'tudo' | Origem

interface Evento {
  id: string
  origem: Origem
  quando: number
  icone: typeof Activity
  cor: string
  titulo: string
  detalhe: string
  rota: string
}

const DIA_MS = 86400000
const JANELA_DIAS = 7
const LIMITE = 40

const COR = {
  azul: 'bg-blue-soft text-blue',
  verde: 'bg-good-soft text-good-text',
  amarelo: 'bg-warn-soft text-warn-text',
  vermelho: 'bg-crit-soft text-crit-text',
  ouro: 'bg-accent-soft text-accent-text',
}

const ACOES_EQUIPAMENTO: Record<string, { icone: typeof Activity; cor: string; texto: string }> = {
  createEquipamento: { icone: PackagePlus, cor: COR.verde, texto: 'cadastrou um equipamento' },
  cloneEquipamento: { icone: PackagePlus, cor: COR.verde, texto: 'duplicou um equipamento' },
  updateEquipamento: { icone: PencilLine, cor: COR.azul, texto: 'alterou um equipamento' },
  registrarManutencao: { icone: Wrench, cor: COR.amarelo, texto: 'registrou uma manutenção' },
  atualizarStatusManutencao: { icone: Wrench, cor: COR.amarelo, texto: 'atualizou o status de manutenção' },
  registrarEmprestimo: { icone: ArrowLeftRight, cor: COR.ouro, texto: 'registrou um empréstimo' },
  registrarDevolucao: { icone: PackageMinus, cor: COR.azul, texto: 'registrou uma devolução' },
  removerEquipamento: { icone: Trash2, cor: COR.vermelho, texto: 'removeu um equipamento' },
}

const instante = (iso?: string | null) => (iso ? new Date(iso).getTime() : NaN)
const pessoa = (email: string) => {
  const nome = (email || '').split('@')[0].replace(/[._]+/g, ' ').trim()
  return nome ? nome.replace(/\b\w/g, (l) => l.toUpperCase()) : 'Alguém'
}

function eventosDeChamados(chamados: Chamado[]): Evento[] {
  const eventos: Evento[] = []
  for (const c of chamados) {
    const urgente = c.urgencia === 'Alta'
    eventos.push({
      id: `${c.id}:aberto`, origem: 'chamados', quando: instante(c.timestamp), rota: '/chamados',
      icone: urgente ? Siren : Headset, cor: urgente ? COR.vermelho : COR.azul,
      titulo: `${urgente ? 'Chamado urgente' : 'Novo chamado'} na ${c.unidade}`, detalhe: c.tipo,
    })
    if (c.aceitoEm) {
      eventos.push({
        id: `${c.id}:aceito`, origem: 'chamados', quando: instante(c.aceitoEm), rota: '/chamados', icone: Hand, cor: COR.ouro,
        titulo: `${c.aceitoPor || c.responsavel || 'Um técnico'} assumiu um chamado`, detalhe: `${c.unidade} · ${c.tipo}`,
      })
    }
    if (c.concluidoEm) {
      eventos.push({
        id: `${c.id}:concluido`, origem: 'chamados', quando: instante(c.concluidoEm), rota: '/chamados', icone: CheckCircle2, cor: COR.verde,
        titulo: `${c.tecnicoResolucao || c.responsavel || 'Um técnico'} concluiu um chamado`, detalhe: `${c.unidade} · ${c.tipo}`,
      })
    }
    if (c.conferidoEm) {
      eventos.push({
        id: `${c.id}:conferido`, origem: 'chamados', quando: instante(c.conferidoEm), rota: '/chamados', icone: CheckCheck, cor: COR.verde,
        titulo: `${c.unidade} conferiu a solução`, detalhe: c.tipo,
      })
    }
  }
  return eventos
}

function eventosDeAuditoria(itens: AuditoriaItem[]): Evento[] {
  return itens.flatMap((a) => {
    const acao = ACOES_EQUIPAMENTO[a.acao]
    if (!acao) return []
    const d = a.detalhes || {}
    const qtd = Array.isArray(d.ids) ? d.ids.length : 0
    const complemento = [d.unidade, d.novoStatus || d.status, qtd > 1 ? `${qtd} itens` : ''].filter(Boolean).map(String)
    return [{
      id: `aud:${a.id}`, origem: 'equipamentos' as const, quando: instante(a.data), rota: '/equipamentos',
      icone: acao.icone, cor: acao.cor, titulo: `${pessoa(a.usuario)} ${acao.texto}`, detalhe: complemento.join(' · ') || 'Inventário',
    }]
  })
}

function rotuloDia(quando: number, hoje: number) {
  const dias = Math.round((hoje - new Date(quando).setHours(0, 0, 0, 0)) / DIA_MS)
  if (dias <= 0) return 'Hoje'
  if (dias === 1) return 'Ontem'
  return new Date(quando).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
}

function horario(quando: number) {
  const min = Math.floor((Date.now() - quando) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  return new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export default function AtividadesRecentes({ chamados, comEquipamentos, carregando }: { chamados: Chamado[]; comEquipamentos: boolean; carregando: boolean }) {
  const reduzirMovimento = useReducedMotion()
  const [auditoria, setAuditoria] = useState<AuditoriaItem[]>([])
  const [filtro, setFiltro] = useState<Filtro>('tudo')

  const carregarAuditoria = useCallback(async () => {
    if (!comEquipamentos) return
    try { setAuditoria(await listarAuditoria(150)) } catch { setAuditoria([]) }
  }, [comEquipamentos])

  useEffect(() => { void carregarAuditoria() }, [carregarAuditoria])
  useAutoRefresh(carregarAuditoria, AUTO_REFRESH_MS.normal, true)

  const eventos = useMemo(() => {
    const limite = Date.now() - JANELA_DIAS * DIA_MS
    return [...eventosDeChamados(chamados), ...eventosDeAuditoria(auditoria)]
      .filter((e) => Number.isFinite(e.quando) && e.quando >= limite && e.quando <= Date.now() + 60000)
      .sort((a, b) => b.quando - a.quando)
  }, [chamados, auditoria])

  const visiveis = useMemo(() => eventos.filter((e) => filtro === 'tudo' || e.origem === filtro).slice(0, LIMITE), [eventos, filtro])
  const grupos = useMemo(() => {
    const hoje = new Date().setHours(0, 0, 0, 0)
    const mapa = new Map<string, Evento[]>()
    for (const e of visiveis) {
      const rotulo = rotuloDia(e.quando, hoje)
      mapa.set(rotulo, [...(mapa.get(rotulo) ?? []), e])
    }
    return [...mapa.entries()]
  }, [visiveis])
  const hoje = eventos.filter((e) => e.quando >= new Date().setHours(0, 0, 0, 0)).length

  const filtros: Array<{ valor: Filtro; rotulo: string; icone: typeof Activity }> = [
    { valor: 'tudo', rotulo: 'Tudo', icone: Activity },
    { valor: 'chamados', rotulo: 'Chamados', icone: Headset },
    ...(comEquipamentos ? [{ valor: 'equipamentos' as const, rotulo: 'Equipamentos', icone: Monitor }] : []),
  ]

  return (
    <section className="card flex h-full flex-col p-5 sm:p-6" aria-labelledby="atividades-titulo">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="eyebrow">
            <span className="relative flex h-2 w-2">
              {!reduzirMovimento && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" />}
              <span className="relative inline-flex h-2 w-2 rounded-full bg-good" />
            </span>
            Ao vivo
          </span>
          <h2 id="atividades-titulo" className="mt-2 text-base font-extrabold text-ink">Atividades recentes</h2>
          <p className="mt-1 text-xs text-ink-faint">{hoje ? `${hoje} acontecimento(s) hoje` : 'Nada registrado hoje ainda'} · últimos {JANELA_DIAS} dias</p>
        </div>
        <LayoutGroup id="filtro-atividades">
          <div className="flex rounded-full border border-line bg-[var(--campo-bg)] p-1" role="radiogroup" aria-label="Filtrar atividades">
            {filtros.map((f) => {
              const ativo = filtro === f.valor
              return (
                <button key={f.valor} type="button" role="radio" aria-checked={ativo} onClick={() => setFiltro(f.valor)} className={`relative flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${ativo ? 'text-accent-ink' : 'text-ink-soft hover:text-ink'}`}>
                  {ativo && <motion.span layoutId="filtro-atividade-ativo" className="absolute inset-0 rounded-full bg-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <f.icone className="relative h-3.5 w-3.5" /> <span className="relative">{f.rotulo}</span>
                </button>
              )
            })}
          </div>
        </LayoutGroup>
      </div>

      <div className="thin-scrollbar -mr-2 max-h-[440px] flex-1 overflow-y-auto pr-2">
        {carregando && !eventos.length && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-12 rounded-2xl" />)}</div>}
        {!carregando && !visiveis.length && (
          <div className="flex min-h-60 flex-col items-center justify-center text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Activity className="h-5 w-5" /></span>
            <p className="text-sm font-bold text-ink">Nenhuma atividade nos últimos {JANELA_DIAS} dias</p>
            <p className="mt-1 text-xs text-ink-faint">Os acontecimentos aparecem aqui assim que forem registrados.</p>
          </div>
        )}
        {grupos.map(([dia, lista]) => (
          <div key={dia} className="mb-4 last:mb-0">
            <p className="mb-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-faint">{dia}</p>
            <ol className="relative ml-[18px] border-l border-line pl-0">
              <AnimatePresence initial={false}>
                {lista.map((e) => (
                  <motion.li
                    key={e.id}
                    layout={!reduzirMovimento}
                    initial={reduzirMovimento ? false : { opacity: 0, x: -10, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="relative"
                  >
                    <Link to={e.rota} className="group -ml-[18px] flex items-start gap-3 rounded-2xl py-2 pr-2 transition hover:bg-[var(--campo-bg)]">
                      <span className={`relative z-[1] flex h-9 w-9 flex-none items-center justify-center rounded-xl ${e.cor}`}><e.icone className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1 pt-0.5">
                        <span className="block truncate text-[13px] font-semibold text-ink">{e.titulo}</span>
                        <span className="block truncate text-[11px] text-ink-faint">{e.detalhe}</span>
                      </span>
                      <span className="flex-none pt-1 text-[11px] tabular-nums text-ink-faint">{horario(e.quando)}</span>
                    </Link>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </div>
        ))}
      </div>
    </section>
  )
}
