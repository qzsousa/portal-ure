import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity, Boxes, CheckCircle2, ClipboardList, Eye, FileWarning, Forward, ListTree, Loader2, Plug, Plus, RefreshCw, Search, Settings2,
  ShieldCheck, SlidersHorizontal, Trash2, Users, Wrench, X, XCircle,
} from 'lucide-react'
import CamposEquipamentoAdmin from '@/components/config/CamposEquipamentoAdmin'
import EncaminhamentoAdmin from '@/components/config/EncaminhamentoAdmin'
import EquipamentoModalAdmin from '@/components/config/EquipamentoModalAdmin'
import FormularioAdmin from '@/components/config/FormularioAdmin'
import { Reveal } from '@/components/motion/Reveal'
import { chamadosApi } from '@/api/http'
import { listarAuditoria, listarCatalogo, listarEquipamentosGlobal, listarUnidadesResumo, removerItemCatalogo, type AuditoriaItem, type ItemLista } from '@/api/sce'
import { apiError } from '@/utils/apiError'
import { formatDateTime } from '@/utils/format'
import { useAuthStore } from '@/stores/auth'
import { useErrorLogStore } from '@/stores/errorLog'
import { useFonteDadosStore } from '@/stores/fonteDados'
import { useUiStore } from '@/stores/ui'
import type { Nivel } from '@/types'

type Aba = 'catalogo' | 'status' | 'formulario' | 'equipamentoModal' | 'encaminhamento' | 'logs' | 'integracoes' | 'acesso'

const ABAS_BASE: Array<{ id: Aba; rotulo: string; icone: ComponentType<{ className?: string }> }> = [
  { id: 'catalogo', rotulo: 'Catálogo de equipamentos', icone: Boxes },
  { id: 'status', rotulo: 'Status do parque', icone: Activity },
  { id: 'formulario', rotulo: 'Formulário de chamados', icone: ListTree },
  { id: 'equipamentoModal', rotulo: 'Modal de equipamentos', icone: SlidersHorizontal },
  { id: 'encaminhamento', rotulo: 'Encaminhamento', icone: Forward },
  { id: 'logs', rotulo: 'Logs do sistema', icone: ClipboardList },
  { id: 'integracoes', rotulo: 'Integrações', icone: Plug },
]

const PERFIS_TESTE: Array<{ nivel: Nivel; rotulo: string; resumo: string; icone: ComponentType<{ className?: string }> }> = [
  { nivel: 'GESTOR', rotulo: 'Gestor', resumo: 'Painel da unidade, chamados, equipamentos e usuários da escola.', icone: Users },
  { nivel: 'TECNICO', rotulo: 'Técnico', resumo: 'Chamados com ações técnicas, equipamentos e manutenção.', icone: Wrench },
  { nivel: 'VISUALIZADOR', rotulo: 'Visualizador', resumo: 'Somente leitura — acompanha dados sem menus administrativos.', icone: Eye },
]

interface Teste { testado: boolean; ok: boolean; msg: string }
const NAO_TESTADO: Teste = { testado: false, ok: false, msg: '' }

function CatalogoAba() {
  const ui = useUiStore()
  const [catalogo, setCatalogo] = useState<ItemLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [erroAcao, setErroAcao] = useState('')
  const [busca, setBusca] = useState('')
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [excluindo, setExcluindo] = useState(false)
  const [modalAberto, setModalAberto] = useState(false)

  const carregarCatalogo = useCallback(async (mostrarCarregamento = false) => {
    if (mostrarCarregamento) setCarregando(true)
    setErroCarga('')
    try {
      setCatalogo(await listarCatalogo())
    } catch (erro) {
      setErroCarga(apiError(erro, 'Não foi possível carregar o catálogo.'))
    } finally {
      if (mostrarCarregamento) setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregarCatalogo(true) }, [carregarCatalogo])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    if (!termo) return catalogo
    return catalogo.filter((item) => `${item.categoria} ${item.marca} ${item.modelo}`.toLocaleLowerCase('pt-BR').includes(termo))
  }, [busca, catalogo])
  const idsFiltrados = filtrados.flatMap((item) => item.id != null ? [item.id] : [])
  const todosFiltradosSelecionados = idsFiltrados.length > 0 && idsFiltrados.every((id) => selecionados.has(id))
  const alternarSelecao = (id: number) => {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const excluirSelecionados = async () => {
    const ids = [...selecionados]
    if (!ids.length) return
    if (!window.confirm(`Excluir ${ids.length} ${ids.length === 1 ? 'item' : 'itens'} do catálogo? Equipamentos já cadastrados não serão apagados.`)) return
    setExcluindo(true)
    setErroAcao('')
    const resultados = await Promise.allSettled(ids.map((id) => removerItemCatalogo(id)))
    const falhas = ids.filter((_, indice) => resultados[indice]?.status === 'rejected')
    const sucesso = ids.length - falhas.length
    setSelecionados(new Set(falhas))
    await carregarCatalogo()
    if (sucesso) ui.success(`${sucesso} ${sucesso === 1 ? 'item excluído' : 'itens excluídos'} do catálogo.`)
    if (falhas.length) {
      const primeira = resultados.find((resultado) => resultado.status === 'rejected') as PromiseRejectedResult | undefined
      const mensagem = apiError(primeira?.reason, `${falhas.length} ${falhas.length === 1 ? 'item não pôde' : 'itens não puderam'} ser excluídos.`)
      setErroAcao(mensagem)
      ui.error(mensagem)
    }
    setExcluindo(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Categoria, marca e modelo</h2>
          <p className="mt-1 text-sm text-ink-soft">Os itens alimentam a seleção em cascata no cadastro de equipamentos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline" onClick={() => { void carregarCatalogo(true) }} disabled={carregando || excluindo}>
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} aria-hidden="true" /> Atualizar
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setModalAberto(true)} disabled={excluindo}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Novo item
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <label htmlFor="busca-catalogo" className="sr-only">Buscar no catálogo</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        <input id="busca-catalogo" type="search" className="input pl-10 pr-11" value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Buscar categoria, marca ou modelo" />
        {busca && <button type="button" className="icon-button absolute right-0 top-0" aria-label="Limpar busca" onClick={() => setBusca('')}><X className="h-4 w-4" aria-hidden="true" /></button>}
      </div>

      {erroAcao && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroAcao}</div>}
      {selecionados.size > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-crit/20 bg-crit-soft/50 p-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
          <span className="text-sm font-semibold text-ink">{selecionados.size} {selecionados.size === 1 ? 'item selecionado' : 'itens selecionados'}</span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setSelecionados(new Set())} disabled={excluindo}>Limpar seleção</button>
            <button type="button" className="btn btn-outline text-crit" onClick={() => { void excluirSelecionados() }} disabled={excluindo}>
              {excluindo ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              {excluindo ? 'Excluindo...' : 'Excluir selecionados'}
            </button>
          </div>
        </div>
      )}

      {carregando ? (
        <div className="space-y-2" aria-busy="true" aria-label="Carregando catálogo">
          {Array.from({ length: 6 }).map((_, indice) => <div key={indice} className="skeleton h-14 w-full" />)}
        </div>
      ) : erroCarga ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-crit/20 bg-crit-soft p-6 text-center">
          <p className="text-sm text-crit">{erroCarga}</p>
          <button type="button" className="btn btn-outline" onClick={() => { void carregarCatalogo(true) }}>Tentar novamente</button>
        </div>
      ) : !filtrados.length ? (
        <div className="rounded-xl border border-dashed border-line-soft px-6 py-10 text-center">
          <Boxes className="mx-auto h-10 w-10 text-ink-faint" aria-hidden="true" />
          <p className="mt-3 font-semibold text-ink">{busca ? 'Nenhum item encontrado' : 'Catálogo vazio'}</p>
          <p className="mt-1 text-sm text-ink-soft">{busca ? 'Tente outro termo ou limpe a busca.' : 'Adicione o primeiro item para começar.'}</p>
        </div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[620px]">
            <caption className="sr-only">Itens cadastrados no catálogo de equipamentos</caption>
            <thead>
              <tr>
                <th scope="col" className="w-12">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#F5B921]"
                    aria-label="Selecionar todos os itens filtrados"
                    checked={todosFiltradosSelecionados}
                    disabled={!idsFiltrados.length || excluindo}
                    onChange={(evento) => setSelecionados((atual) => {
                      const novo = new Set(atual)
                      idsFiltrados.forEach((id) => evento.target.checked ? novo.add(id) : novo.delete(id))
                      return novo
                    })}
                  />
                </th>
                <th scope="col">Categoria</th>
                <th scope="col">Marca</th>
                <th scope="col">Modelo</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((item) => (
                <tr key={item.id ?? `${item.categoria}|${item.marca}|${item.modelo}`}>
                  <td>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#F5B921]"
                      aria-label={`Selecionar ${item.categoria} ${item.marca} ${item.modelo}`}
                      checked={item.id != null && selecionados.has(item.id)}
                      disabled={item.id == null || excluindo}
                      title={item.id == null ? 'Este item pertence ao inventário e não pode ser excluído pelo catálogo gerenciado.' : undefined}
                      onChange={() => { if (item.id != null) alternarSelecao(item.id) }}
                    />
                  </td>
                  <td className="font-medium text-ink">{item.categoria}</td>
                  <td>{item.marca}</td>
                  <td>{item.modelo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!carregando && !erroCarga && <p className="text-xs text-ink-faint" aria-live="polite">{filtrados.length} de {catalogo.length} {catalogo.length === 1 ? 'item' : 'itens'}</p>}

      {modalAberto && <EquipamentoModalAdmin itens={catalogo} fechar={() => setModalAberto(false)} salvo={() => { void carregarCatalogo() }} />}
    </div>
  )
}

function StatusAba() {
  const [estado, setEstado] = useState<{ carregando: boolean; erro: string; porStatus: Record<string, number>; total: number }>({ carregando: true, erro: '', porStatus: {}, total: 0 })

  useEffect(() => {
    listarEquipamentosGlobal({ limite: 1 })
      .then((r) => setEstado({ carregando: false, erro: '', porStatus: r.stats.porStatus, total: r.total }))
      .catch(() => setEstado((e) => ({ ...e, carregando: false, erro: 'Não foi possível carregar os status do parque.' })))
  }, [])

  const ordenados = Object.entries(estado.porStatus).sort((a, b) => b[1] - a[1])
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold text-ink">Status dos equipamentos (visão geral do parque)</h2>
        <p className="mt-1 text-sm text-ink-soft">Distribuição atual do inventário por situação.</p>
      </div>
      {estado.carregando ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-8" />)}</div>
      ) : estado.erro ? (
        <p role="alert" className="text-sm text-crit-text">{estado.erro}</p>
      ) : (
        <ul className="space-y-3">
          {ordenados.map(([status, qtd], i) => {
            const pct = estado.total ? (qtd / estado.total) * 100 : 0
            return (
              <li key={status} className="grid grid-cols-[minmax(110px,160px)_1fr_auto] items-center gap-3 text-sm">
                <span className="font-semibold text-ink">{status}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--campo-bg)]" role="meter" aria-label={status} aria-valuemin={0} aria-valuemax={estado.total} aria-valuenow={qtd}>
                  <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #3B82F6, #F5B921)' }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }} />
                </div>
                <span className="text-right font-bold tabular-nums text-ink">{qtd.toLocaleString('pt-BR')}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function LogsAba() {
  const ui = useUiStore()
  const errorLog = useErrorLogStore()
  const [logs, setLogs] = useState<{ carregando: boolean; itens: AuditoriaItem[] }>({ carregando: true, itens: [] })
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set())

  useEffect(() => {
    listarAuditoria(80)
      .then((itens) => setLogs({ carregando: false, itens }))
      .catch(() => { setLogs({ carregando: false, itens: [] }); ui.error('Não foi possível carregar os logs.') })
  }, [])

  function alternar(chave: string) {
    setExpandidos((s) => { const n = new Set(s); if (n.has(chave)) n.delete(chave); else n.add(chave); return n })
  }

  function limpar() {
    if (!errorLog.total || !window.confirm('Limpar o histórico de erros dos backends?')) return
    errorLog.limpar()
  }

  const celulaDetalhe = (chave: string, texto: string) => (
    <td title={texto} onClick={() => alternar(chave)} className={`max-w-[360px] cursor-pointer font-mono text-[11.5px] ${expandidos.has(chave) ? 'whitespace-pre-wrap break-all' : 'truncate'}`}>{texto}</td>
  )

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">Erros dos backends</h2>
          {errorLog.total > 0 && <button type="button" onClick={limpar} className="btn btn-ghost min-h-9 px-3 text-xs"><Trash2 className="h-3.5 w-3.5" /> Limpar</button>}
        </div>
        <p className="text-sm text-ink-soft">Falhas capturadas pelo portal ao chamar os backends (HTTP 5xx ou backend fora do ar). Erros novos também disparam uma notificação de erro na tela.</p>
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead><tr><th>Data</th><th>Backend</th><th>Requisição</th><th>Status</th><th>Mensagem</th></tr></thead>
            <tbody>
              {errorLog.erros.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-ink-faint">Nenhum erro de backend registrado.</td></tr>}
              {errorLog.erros.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{formatDateTime(e.data)}</td>
                  <td className="whitespace-nowrap">{e.backend}</td>
                  <td><code className="rounded bg-blue-soft px-1 text-[11px] text-blue">{e.metodo}</code> {e.rota}</td>
                  <td className="whitespace-nowrap"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${e.status === null ? 'bg-[var(--campo-bg)] text-ink-faint' : 'bg-crit-soft text-crit-text'}`}>{e.status ?? 'sem resposta'}</span></td>
                  {celulaDetalhe(`erro:${e.id}`, e.repeticoes > 1 ? `${e.mensagem} ×${e.repeticoes}` : e.mensagem)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold text-ink">Logs do sistema (auditoria do SCE)</h2>
        <p className="text-sm text-ink-soft">Últimas ações administrativas registradas.</p>
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[680px]">
            <thead><tr><th>Data</th><th>Usuário</th><th>Ação</th><th>Detalhes</th></tr></thead>
            <tbody>
              {logs.carregando && <tr><td colSpan={4}><div className="skeleton h-6" /></td></tr>}
              {!logs.carregando && logs.itens.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-ink-faint">Nenhum log registrado.</td></tr>}
              {logs.itens.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{formatDateTime(l.data)}</td>
                  <td>{l.usuario}</td>
                  <td><code className="rounded bg-blue-soft px-1 text-[11px] text-blue">{l.acao}</code></td>
                  {celulaDetalhe(`log:${l.id}`, JSON.stringify(l.detalhes || {}))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function IntegracoesAba() {
  const [testes, setTestes] = useState<Record<'chamados' | 'sce' | 'monitor' | 'sso', Teste>>({ chamados: NAO_TESTADO, sce: NAO_TESTADO, monitor: NAO_TESTADO, sso: NAO_TESTADO })
  const [testando, setTestando] = useState(false)

  async function testar() {
    setTestando(true)
    const chamados = await chamadosApi.get('/dashboard/stats').then(() => ({ testado: true, ok: true, msg: 'API de chamados respondendo' }), () => ({ testado: true, ok: false, msg: 'API de chamados indisponível' }))
    const sce = await listarUnidadesResumo().then(() => ({ testado: true, ok: true, msg: 'API do SCE respondendo' }), () => ({ testado: true, ok: false, msg: 'API do SCE indisponível' }))
    setTestes({
      chamados,
      sce,
      monitor: { testado: true, ok: true, msg: 'Monitor de ping pausado; retrato via importação de .txt' },
      sso: chamados.ok && sce.ok ? { testado: true, ok: true, msg: 'Login único ativo (JWT aceito nos serviços)' } : { testado: true, ok: false, msg: 'SSO indisponível para algum dos serviços' },
    })
    setTestando(false)
  }

  const cartoes: Array<{ chave: keyof typeof testes; titulo: string }> = [
    { chave: 'chamados', titulo: 'Backend — Chamados' },
    { chave: 'sce', titulo: 'Backend — Equipamentos (SCE)' },
    { chave: 'monitor', titulo: 'Monitoramento de DVRs' },
    { chave: 'sso', titulo: 'Login único (SSO)' },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold text-ink">Integrações do portal</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Verifica se o portal está conversando com os três serviços e se o login único (SSO) está ativo em todos. O monitoramento das câmeras DVR roda numa máquina dentro
          da rede privada das escolas — se ele estiver fora, apenas a aba Câmeras DVR é afetada.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cartoes.map(({ chave, titulo }) => {
          const t = testes[chave]
          return (
            <div key={chave} className={`flex items-center gap-3 rounded-2xl border p-4 ${t.ok ? 'border-good/40 bg-good/10' : t.testado ? 'border-crit/40 bg-crit-soft/40' : 'border-[var(--card-borda)] bg-[var(--campo-bg)]'}`}>
              <ShieldCheck className={`h-5 w-5 flex-none ${t.ok ? 'text-good' : t.testado ? 'text-crit' : 'text-ink-faint'}`} />
              <div className="min-w-0 flex-1">
                <strong className="block text-sm text-ink">{titulo}</strong>
                <span className="text-xs text-ink-soft">{t.msg || 'Não testado ainda'}</span>
              </div>
              {t.ok ? <CheckCircle2 className="h-5 w-5 text-good" aria-label="ok" /> : t.testado ? <XCircle className="h-5 w-5 text-crit" aria-label="falhou" /> : null}
            </div>
          )
        })}
      </div>
      <button type="button" onClick={() => void testar()} disabled={testando} className="btn btn-primary">
        {testando && <Loader2 className="h-4 w-4 animate-spin" />} {testando ? 'Testando...' : 'Testar agora'}
      </button>
    </div>
  )
}

function AcessoAba() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const navigate = useNavigate()

  function simular(nivel: Nivel, rotulo: string) {
    auth.simularComo(nivel)
    ui.success(`Simulando perfil "${rotulo}". Use o aviso do topo para encerrar.`)
    navigate('/painel')
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold text-ink">Simular perfil de acesso</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Abra o portal como outro perfil — menus, botões e páginas passam a seguir as permissões daquele perfil. A simulação muda apenas a interface (suas credenciais
          continuam as mesmas), some ao recarregar a página e pode ser encerrada no aviso do topo a qualquer momento.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {PERFIS_TESTE.map((p) => (
          <button key={p.nivel} type="button" onClick={() => simular(p.nivel, p.rotulo)} className="card card-hover flex flex-col items-start gap-2 p-4 text-left">
            <p.icone className="h-6 w-6 text-blue" />
            <strong className="text-ink">{p.rotulo}</strong>
            <span className="text-xs text-ink-soft">{p.resumo}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function ConfiguracoesView() {
  const auth = useAuthStore()
  const totalErros = useErrorLogStore((s) => s.total)
  const fonteInventario = useFonteDadosStore((s) => s.fonte === 'inventario')
  const alternarFonte = useFonteDadosStore((s) => s.alternar)
  const [aba, setAba] = useState<Aba>('catalogo')
  const abas = auth.simulacaoAtivavel ? [...ABAS_BASE, { id: 'acesso' as Aba, rotulo: 'Testes de acesso', icone: FileWarning }] : ABAS_BASE

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header>
          <span className="eyebrow"><Settings2 className="h-3.5 w-3.5" /> Administração</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Configurações</h1>
          <p className="mt-1 text-sm text-ink-soft">Catálogo, formulário público, encaminhamento automático, logs e integrações do portal.</p>
        </header>
      </Reveal>

      <div className="grid gap-5 lg:grid-cols-[272px_minmax(0,1fr)]">
        <nav aria-label="Seções de configurações" className="card thin-scrollbar flex gap-1 overflow-x-auto p-2 lg:sticky lg:top-6 lg:flex-col lg:self-start">
          {abas.map((a) => {
            const ativa = aba === a.id
            return (
              <button
                key={a.id}
                type="button"
                aria-current={ativa ? 'page' : undefined}
                onClick={() => setAba(a.id)}
                className={`relative flex min-h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold transition-colors ${ativa ? 'text-[#081A33]' : 'text-ink-soft hover:text-ink'}`}
              >
                {ativa && <motion.span layoutId="aba-config-ativa" className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' }} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <a.icone className="relative h-4 w-4 flex-none" />
                <span className="relative whitespace-nowrap">{a.rotulo}</span>
                {a.id === 'logs' && totalErros > 0 && <span className="relative ml-auto rounded-full bg-crit px-1.5 text-[10px] font-bold text-white">{totalErros}</span>}
              </button>
            )
          })}
          <button
            type="button"
            aria-label={fonteInventario ? 'Usar dados do Portal-URE' : 'Usar dados do Inventário'}
            onClick={alternarFonte}
            className="mt-1 shrink-0 self-end rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.06em] text-ink-soft opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
          >
            {fonteInventario ? 'INVENTÁRIO' : 'PORTAL-URE'}
          </button>
        </nav>

        <motion.section key={aba} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="card min-w-0 p-5 sm:p-6">
          {aba === 'catalogo' && <CatalogoAba />}
          {aba === 'status' && <StatusAba />}
          {aba === 'formulario' && <FormularioAdmin />}
          {aba === 'equipamentoModal' && <CamposEquipamentoAdmin />}
          {aba === 'encaminhamento' && <EncaminhamentoAdmin />}
          {aba === 'logs' && <LogsAba />}
          {aba === 'integracoes' && <IntegracoesAba />}
          {aba === 'acesso' && <AcessoAba />}
        </motion.section>
      </div>
    </div>
  )
}
