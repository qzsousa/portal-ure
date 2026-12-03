import { useEffect, useState, type ComponentType } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { AxiosError } from 'axios'
import { CheckCircle2, ClipboardList, Download, FileBarChart, Info, Loader2, Monitor, PieChart, School, Trophy, Wrench } from 'lucide-react'
import { listarChamados, rotuloStatusChamado } from '@/api/chamados'
import { exportarCsv, exportarPdf, listarEquipamentosDaFilial, listarRelatorioTecnicos, listarUnidadesResumo, type RelatorioTecnico } from '@/api/sce'
import { Reveal } from '@/components/motion/Reveal'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDate } from '@/utils/format'
import { STATUS_EM_ABERTO, type Chamado } from '@/types'

type Celula = string | number | null | undefined

const TECNICOS_RELATORIO = ['JESSICA', 'MATHEUS', 'PABLO', 'FABIO', 'FERNANDA', 'GUILHERME', 'JOAO', 'CHARLES', 'HEBERT', 'JOSEMIR', 'VALDEIR', 'CAROL', 'ANA - ASURE', 'ANDREW ISAC']

function csvCelula(v: Celula) {
  const s = v == null ? '' : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function montarCsv(cabecalho: string[], linhas: Celula[][]) {
  return '﻿' + [cabecalho, ...linhas].map((cols) => cols.map(csvCelula).join(';')).join('\r\n')
}

function baixarCsv(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

async function todosChamados(): Promise<Chamado[]> {
  const todos: Chamado[] = []
  for (let page = 1, total = Infinity; todos.length < total; page++) {
    const res = await listarChamados({ page, limit: 100 })
    todos.push(...res.data)
    total = res.meta.total
    if (!res.data.length) break
  }
  return todos
}

const normalizar = (s: string | null | undefined) => (s || '').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const pct = (parte: number, total: number) => (total > 0 ? `${Math.round((parte / total) * 100)}%` : '0%')

function csvDeChamados(chamados: Chamado[]) {
  return montarCsv(
    ['protocolo', 'data', 'unidade', 'tipo', 'descricao', 'urgencia', 'status', 'responsavel'],
    chamados.map((c) => [c.protocolo, formatDate(c.timestamp), c.unidade, c.tipo, c.descricao, c.urgencia, rotuloStatusChamado(c.status), c.responsavel || '']),
  )
}

async function chamadosAbertos() {
  const lista = (await todosChamados()).filter((c) => STATUS_EM_ABERTO.includes(c.status))
  baixarCsv(`chamados-abertos-atendimento-${Date.now()}.csv`, csvDeChamados(lista))
}

async function chamadosConcluidos() {
  const lista = (await todosChamados()).filter((c) => c.status === 'RESOLVIDO')
  baixarCsv(`chamados-concluidos-${Date.now()}.csv`, csvDeChamados(lista))
}

async function resolvidosPorTecnico() {
  const todos = await todosChamados()
  const contagem = new Map(TECNICOS_RELATORIO.map((n) => [normalizar(n), { nome: n, total: 0, resolvidos: 0, abertos: 0, andamento: 0, conferencia: 0, comunicado: 0 }]))
  for (const c of todos) {
    const g = contagem.get(normalizar(c.responsavel))
    if (!g) continue
    g.total++
    if (c.status === 'RESOLVIDO') g.resolvidos++
    else if (c.status === 'ABERTO') g.abertos++
    else if (c.status === 'ANDAMENTO') g.andamento++
    else if (c.status === 'AGUARDANDO_CONFERENCIA') g.conferencia++
    else if (c.status === 'COMUNICADO') g.comunicado++
  }
  const grupos = [...contagem.values()]
  const linhas: Celula[][] = grupos.map((g) => [g.nome, g.total, g.resolvidos, g.abertos, g.andamento, g.conferencia, g.comunicado, pct(g.resolvidos, g.total)])
  const total = grupos.reduce((t, g) => t + g.total, 0)
  const resolvidos = grupos.reduce((t, g) => t + g.resolvidos, 0)
  linhas.push(['TOTAL', total, resolvidos, '', '', '', '', pct(resolvidos, total)])
  baixarCsv(`chamados-resolvidos-por-tecnico-${Date.now()}.csv`, montarCsv(['Tecnico', 'Total chamados', 'Resolvidos', 'Abertos', 'Em andamento', 'Aguardando conferencia', 'Aguardando resposta', 'Taxa de conclusao'], linhas))
}

async function rankingResolvidos() {
  const todos = await todosChamados()
  const grupos = new Map<string, { nome: string; resolvidos: number; total: number }>()
  for (const c of todos) {
    const nome = (c.responsavel || '').trim()
    if (!nome) continue
    const chave = nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    const g = grupos.get(chave) ?? { nome, resolvidos: 0, total: 0 }
    g.total++
    if (c.status === 'RESOLVIDO') g.resolvidos++
    if (nome.length > g.nome.length) g.nome = nome
    grupos.set(chave, g)
  }
  const ordenados = [...grupos.values()].sort((a, b) => b.resolvidos - a.resolvidos || b.total - a.total)
  const resolvidos = ordenados.reduce((t, g) => t + g.resolvidos, 0)
  const linhas: Celula[][] = ordenados.map((g, i) => [i + 1, g.nome, g.resolvidos, g.total, pct(g.resolvidos, resolvidos), pct(g.resolvidos, g.total)])
  linhas.push(['', 'TOTAL', resolvidos, todos.length, '100%', pct(resolvidos, todos.length)])
  baixarCsv(`ranking-resolvidos-${Date.now()}.csv`, montarCsv(['Posicao', 'Tecnico', 'Chamados resolvidos', 'Total chamados', '% do total resolvidos', 'Taxa de conclusao'], linhas))
}

async function inventarioPorUnidade() {
  const unidades = await listarUnidadesResumo()
  baixarCsv(
    `inventario-por-unidade-${Date.now()}.csv`,
    montarCsv(
      ['codigo', 'unidade_escolar', 'diretoria', 'total_equipamentos', 'disponiveis', 'manutencao', 'quebrados', 'extraviados'],
      unidades.map((u, i) => [String(i + 1).padStart(3, '0'), u.nome, '', u.total, u.disponiveis, u.manutencao, u.quebrados, u.extraviados]),
    ),
  )
}

async function manutencoes() {
  const lista = (await listarEquipamentosDaFilial()).filter((e) => !!e.statusManutencao)
  baixarCsv(
    `manutencoes-${Date.now()}.csv`,
    montarCsv(['modelo', 'patrimonio', 'unidade', 'status_manutencao', 'data_ultima_atualizacao'], lista.map((e) => [e.modelo, e.patrimonio || '', e.unidade, e.statusManutencao || '', formatDate(e.dataUltimaAtualizacao)])),
  )
}

type Tom = 'blue' | 'green' | 'yellow' | 'red' | 'purple'
const TOM: Record<Tom, string> = { blue: 'bg-blue-soft text-blue', green: 'bg-good/15 text-good', yellow: 'bg-accent/20 text-accent-text', red: 'bg-crit-soft text-crit', purple: 'bg-purple/15 text-purple' }

interface Relatorio { id: string; titulo: string; descricao: string; formato: 'CSV' | 'PDF'; tom: Tom; icone: ComponentType<{ className?: string }>; executar: () => Promise<void> }

const RELATORIOS: Relatorio[] = [
  { id: 'inventario', titulo: 'Inventário de Equipamentos', descricao: 'Planilha completa do inventário de equipamentos do seu escopo, exportada pelo SCE.', formato: 'CSV', tom: 'blue', icone: Monitor, executar: () => exportarCsv() },
  { id: 'status-pdf', titulo: 'Equipamentos por Status', descricao: 'Documento em PDF com a distribuição dos equipamentos por status.', formato: 'PDF', tom: 'purple', icone: PieChart, executar: () => exportarPdf() },
  { id: 'chamados-abertos', titulo: 'Chamados em Aberto', descricao: 'Listagem de todos os chamados ainda não concluídos pela conferência da escola.', formato: 'CSV', tom: 'yellow', icone: ClipboardList, executar: chamadosAbertos },
  { id: 'chamados-concluidos', titulo: 'Chamados Concluídos', descricao: 'Listagem de todos os chamados já concluídos, com data e responsável.', formato: 'CSV', tom: 'green', icone: CheckCircle2, executar: chamadosConcluidos },
  { id: 'chamados-resolvidos-tecnico', titulo: 'Chamados Resolvidos por Técnico', descricao: `Resumo por técnico (${TECNICOS_RELATORIO.slice(0, 12).join(', ')}): total, resolvidos, abertos, em andamento, aguardando conferência e taxa de conclusão.`, formato: 'CSV', tom: 'green', icone: CheckCircle2, executar: resolvidosPorTecnico },
  { id: 'ranking-resolvidos', titulo: 'Ranking de Resolvidos', descricao: 'Ranking de todos os responsáveis por número de chamados resolvidos, com total, percentual do total e taxa de conclusão.', formato: 'CSV', tom: 'purple', icone: Trophy, executar: rankingResolvidos },
  { id: 'inventario-unidade', titulo: 'Inventário por Unidade', descricao: 'Resumo de equipamentos por unidade escolar (totais, disponíveis, manutenção...).', formato: 'CSV', tom: 'blue', icone: School, executar: inventarioPorUnidade },
  { id: 'manutencoes', titulo: 'Manutenções', descricao: 'Equipamentos com status de manutenção registrado, com última atualização.', formato: 'CSV', tom: 'red', icone: Wrench, executar: manutencoes },
]

export default function RelatoriosView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const [gerando, setGerando] = useState<string | null>(null)
  const veTecnicos = ['ADMIN', 'GESTOR'].includes(auth.user?.nivel || '')
  const [tecnicos, setTecnicos] = useState<RelatorioTecnico[]>([])
  const [carregandoTecnicos, setCarregandoTecnicos] = useState(true)

  useEffect(() => {
    if (!veTecnicos) return
    listarRelatorioTecnicos().then(setTecnicos).catch(() => setTecnicos([])).finally(() => setCarregandoTecnicos(false))
  }, [veTecnicos])

  async function gerar(r: Relatorio) {
    if (gerando) return
    setGerando(r.id)
    try {
      await r.executar()
      ui.success(`Relatório "${r.titulo}" gerado com sucesso.`)
    } catch (e) {
      const status = (e as AxiosError)?.response?.status
      ui.error(status === 401 || status === 403 ? 'Seu perfil não tem permissão para gerar este relatório (disponível apenas para ADMIN).' : apiError(e, 'Não foi possível gerar o relatório. Tente novamente.'))
    } finally {
      setGerando(null)
    }
  }

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header>
          <span className="eyebrow"><FileBarChart className="h-3.5 w-3.5" /> Exportações</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Relatórios</h1>
          <p className="mt-1 text-sm text-ink-soft">Planilhas e documentos de chamados e do inventário.</p>
        </header>
      </Reveal>

      {!auth.isAdmin && (
        <div className="card flex items-start gap-3 border-blue/30 p-4 text-sm text-ink-soft">
          <Info className="mt-0.5 h-5 w-5 flex-none text-blue" />
          <span>Alguns relatórios de equipamentos exigem perfil de Administrador. Se aparecer um erro de permissão, fale com um administrador.</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {RELATORIOS.map((r, i) => (
          <motion.article key={r.id} initial={reduzirMovimento ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: i * 0.04 }} className="card flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between">
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${TOM[r.tom]}`}><r.icone className="h-5 w-5" /></span>
              <span className="rounded-full bg-[var(--campo-bg)] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-ink-soft">{r.formato}</span>
            </div>
            <div className="flex-1">
              <h2 className="font-extrabold text-ink">{r.titulo}</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">{r.descricao}</p>
            </div>
            <button type="button" disabled={gerando !== null} onClick={() => void gerar(r)} className="btn btn-outline" aria-label={`Gerar ${r.titulo}`}>
              {gerando === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {gerando === r.id ? 'Gerando...' : 'Gerar'}
            </button>
          </motion.article>
        ))}
      </div>

      {veTecnicos && (
        <section className="card overflow-hidden">
          <h2 className="px-5 pt-5 font-bold text-ink">Técnicos × equipamentos arrumados</h2>
          <div className="thin-scrollbar overflow-x-auto p-2">
            <table className="data-table min-w-[480px]">
              <thead><tr><th>Técnico</th><th>Arrumados</th><th>Última manutenção</th></tr></thead>
              <tbody>
                {carregandoTecnicos && <tr><td colSpan={3}><div className="skeleton h-6" /></td></tr>}
                {!carregandoTecnicos && tecnicos.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-ink-faint">Nenhum registro.</td></tr>}
                {tecnicos.map((t) => (
                  <tr key={t.email}><td className="text-ink">{t.nome}</td><td className="font-bold tabular-nums">{t.total}</td><td>{formatDate(t.ultima)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
