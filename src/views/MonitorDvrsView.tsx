import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Camera, Loader2, RefreshCw, Search, Upload, Video, VideoOff } from 'lucide-react'
import { importarDvr, obterDvr, type DvrHost, type DvrSnapshot, type DvrStatus, type DvrTipo, type EscolaResumo } from '@/api/dvr'
import { arquivoParaBase64 } from '@/api/tutoriais'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { ACCEPT_ANEXO, validarArquivo } from '@/utils/anexos'
import { apiError } from '@/utils/apiError'

const PAGE_SIZE = 25
const ROTULO_STATUS: Record<DvrStatus, string> = { online: 'Ligada', offline: 'Desligada', desconhecido: 'Sem resposta' }
const COR_STATUS: Record<DvrStatus, string> = { online: 'bg-good', offline: 'bg-crit', desconhecido: 'bg-ink-faint/50' }

function duracao(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return h % 60 === 0 ? `${h}h` : `${h}h${m % 60}`
  const d = Math.floor(h / 24)
  return d === 1 ? '1 dia' : `${d} dias`
}

const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const nomeCurto = (rotulo: string) => rotulo.replace(/^E\.E\.\s*/, '')

function TagRede({ tipo }: { tipo: DvrTipo }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${tipo === 'ADM' ? 'bg-blue-soft text-blue' : 'bg-accent/20 text-accent-text'}`}>{tipo}</span>
}

export default function MonitorDvrsView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [snap, setSnap] = useState<DvrSnapshot | null>(null)
  const [page, setPage] = useState(1)
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<'' | DvrStatus>('')
  const [filtroTipo, setFiltroTipo] = useState<'' | DvrTipo>('')
  const [filtroEscola, setFiltroEscola] = useState('')
  const [escolaModal, setEscolaModal] = useState<EscolaResumo | null>(null)
  const [importando, setImportando] = useState(false)
  const [agora, setAgora] = useState(Date.now())
  const inputArquivo = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      setSnap(await obterDvr())
      setErro('')
      setAgora(Date.now())
    } catch (e) {
      setErro(apiError(e, 'Não foi possível falar com o serviço de monitoramento.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { setPage(1) }, [busca, filtroStatus, filtroTipo, filtroEscola])

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const arquivo = input.files?.[0]
    if (!arquivo) return
    const problema = validarArquivo(arquivo)[0]
    if (problema) { ui.error(problema); input.value = ''; return }
    setImportando(true)
    try {
      const res = await importarDvr(arquivo.name, await arquivoParaBase64(arquivo))
      ui.success(`Importado: ${res.online} online, ${res.offline} offline em ${res.total} DVRs.${res.naoCorrespondidos.length ? ` Endereços sem escola: ${res.naoCorrespondidos.length}.` : ''}`)
      await carregar()
    } catch (err) {
      ui.error(apiError(err, 'Não foi possível importar o arquivo.'))
    } finally {
      setImportando(false)
      input.value = ''
    }
  }

  function tempoNoEstado(h: DvrHost) {
    if (h.status === 'online') return h.onlineDesde ? `ligada há ${duracao(agora - h.onlineDesde)}` : 'ligada nesta leitura'
    if (h.status === 'offline') return h.offlineDesde ? `desligada há ${duracao(agora - h.offlineDesde)}` : 'sem resposta ainda'
    return 'aguardando a 1ª varredura'
  }

  const escolas = snap?.porFaixa ?? []
  const hosts = useMemo(() => snap?.hosts ?? [], [snap])
  const semNenhumOnline = escolas.filter((e) => e.total > 0 && e.online === 0).sort((a, b) => b.offline - a.offline)
  const foraAdm = hosts.filter((h) => h.status === 'offline' && h.tipo === 'ADM')
  const porRede = (e: EscolaResumo, tipo: DvrTipo) => hosts.filter((h) => h.faixa === e.id && h.tipo === tipo).sort((a, b) => a.hostname.localeCompare(b.hostname))

  const ordenados = useMemo(() => {
    const termo = normalizar(busca.trim())
    const peso = (h: DvrHost) => (h.status === 'offline' ? 0 : h.status === 'desconhecido' ? 1 : 2)
    return hosts
      .filter((h) => (!filtroStatus || h.status === filtroStatus) && (!filtroTipo || h.tipo === filtroTipo) && (!filtroEscola || h.faixa === filtroEscola) && (!termo || normalizar(`${h.escola} ${h.hostname} ${h.ip}`).includes(termo)))
      .sort((a, b) => peso(a) - peso(b) || (a.tipo !== b.tipo ? (a.tipo === 'ADM' ? -1 : 1) : 0) || a.hostname.localeCompare(b.hostname) || a.ip.localeCompare(b.ip))
  }, [hosts, busca, filtroStatus, filtroTipo, filtroEscola])
  const pagina = ordenados.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hostsModal = escolaModal
    ? hosts.filter((h) => h.faixa === escolaModal.id).sort((a, b) => (a.status === 'offline' ? 0 : 1) - (b.status === 'offline' ? 0 : 1) || a.tipo.localeCompare(b.tipo) || a.hostname.localeCompare(b.hostname))
    : []

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><Camera className="h-3.5 w-3.5" /> Monitoramento</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Câmeras DVR</h1>
            <p className="mt-1 text-sm text-ink-soft">Situação dos DVRs das redes administrativa e pedagógica de cada unidade.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {auth.isAdmin && (
              <button type="button" onClick={() => inputArquivo.current?.click()} disabled={importando} className="btn btn-outline">
                {importando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {importando ? 'Importando...' : 'Importar .txt'}
              </button>
            )}
            <input ref={inputArquivo} type="file" accept={ACCEPT_ANEXO} onChange={(e) => void importar(e)} className="hidden" aria-label="Arquivo do PingInfoView" />
            <button type="button" onClick={() => void carregar()} className="btn btn-outline"><RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} /> Atualizar</button>
          </div>
        </header>
      </Reveal>

      {erro ? (
        <div role="alert" className="card flex items-start gap-3 border-crit/40 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-crit" />
          <div className="space-y-1">
            <strong className="block text-ink">Não foi possível consultar as câmeras</strong>
            <span className="block text-crit-text">{erro}</span>
            <small className="block text-ink-faint">O monitoramento depende de uma máquina rodando dentro da rede das escolas. Se o túnel ou a máquina estiverem fora do ar, esta tela não tem como funcionar.</small>
          </div>
        </div>
      ) : semNenhumOnline.length > 0 && (
        <div role="status" className="card flex items-start gap-3 border-accent/50 p-4 text-sm">
          <VideoOff className="mt-0.5 h-5 w-5 flex-none text-accent-text" />
          <div className="space-y-1">
            <strong className="block text-ink">{semNenhumOnline.length} unidades com todos os DVRs desligados</strong>
            <span className="block text-ink-soft">{semNenhumOnline.slice(0, 4).map((e) => `${nomeCurto(e.rotulo)} (${e.offline})`).join(' · ')}</span>
            {foraAdm.length > 0 && <small className="block text-ink-faint">{foraAdm.length} na rede administrativa — confira o enlace antes de sair para a escola.</small>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Câmeras monitoradas" value={carregando && !snap ? '…' : snap?.total ?? 0} tone="blue" detail={`${escolas.length} unidades`}><Camera className="h-5 w-5" /></StatCard>
        <StatCard label="Ligadas" value={carregando && !snap ? '…' : snap?.online ?? 0} tone="green" detail={`${snap?.percentualOnline ?? 0}% do parque`}><Video className="h-5 w-5" /></StatCard>
        <StatCard label="Desligadas" value={carregando && !snap ? '…' : snap?.offline ?? 0} tone="red" detail={snap?.caidosAgora ? `${snap.caidosAgora} caíram agora` : 'sem queda recente'}><VideoOff className="h-5 w-5" /></StatCard>
      </div>

      <div className="card flex flex-wrap items-center gap-2 px-4 py-3 text-xs text-ink-soft">
        {snap?.emAndamento ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-soft px-2.5 py-1 font-bold text-blue"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Verificando…</span>
        ) : snap?.ultimaVarreduraEm ? (
          <span className="rounded-full bg-[var(--campo-bg)] px-2.5 py-1 font-bold">Verificado {duracao(agora - snap.ultimaVarreduraEm)} atrás</span>
        ) : <span className="rounded-full bg-[var(--campo-bg)] px-2.5 py-1 font-bold">Aguardando a primeira verificação…</span>}
        {snap?.duracaoVarreduraMs != null && <span>{(snap.duracaoVarreduraMs / 1000).toFixed(1).replace('.', ',')} s</span>}
        {!!snap?.concorrencia && <span>{snap.concorrencia} verificações em paralelo</span>}
      </div>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Por unidade escolar</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {escolas.map((e, i) => {
            const pct = e.total > 0 ? Math.round((e.online / e.total) * 100) : 0
            return (
              <motion.button
                key={e.id}
                type="button"
                onClick={() => setEscolaModal(e)}
                initial={reduzirMovimento ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(i, 20) * 0.015 }}
                className={`flex flex-col gap-2 rounded-2xl border p-3 text-left transition-colors hover:border-accent/60 ${e.offline > 0 ? 'border-crit/40 bg-crit-soft/30' : 'border-[var(--card-borda)] bg-[var(--campo-bg)]'}`}
                aria-label={`${nomeCurto(e.rotulo)}: ${e.online} de ${e.total} ligadas`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="truncate text-sm text-ink">{nomeCurto(e.rotulo)}</strong>
                  <span className="text-xs font-bold tabular-nums text-ink-soft">{e.online}/{e.total}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-crit/25"><span className="block h-full rounded-full bg-good" style={{ width: `${pct}%` }} /></div>
                {(['ADM', 'PED'] as DvrTipo[]).map((tipo) => {
                  const resumo = tipo === 'ADM' ? e.adm : e.ped
                  return (
                    <div key={tipo} className="flex items-center gap-2 text-[11px]">
                      <TagRede tipo={tipo} />
                      <span className="flex flex-1 flex-wrap gap-0.5">{porRede(e, tipo).map((n) => <i key={n.hostname} className={`h-2 w-2 rounded-sm ${COR_STATUS[n.status]}`} />)}</span>
                      <span className="tabular-nums text-ink-faint">{resumo.online}/{resumo.online + resumo.offline}</span>
                    </div>
                  )
                })}
                <small className={`text-[11px] font-semibold ${e.offline > 0 ? 'text-crit-text' : e.desconhecido > 0 ? 'text-ink-faint' : 'text-good'}`}>
                  {e.offline > 0 ? `${e.offline} desligada(s)` : e.desconhecido > 0 ? `${e.desconhecido} sem resposta` : 'todas ligadas'}
                </small>
              </motion.button>
            )
          })}
        </div>
      </section>

      <div className="card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr_auto]">
        <label className="relative block sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar por escola, DVR ou IP…" aria-label="Buscar DVR" />
        </label>
        <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value as '' | DvrTipo)} className="input" aria-label="Rede">
          <option value="">Rede: todas</option><option value="ADM">Administrativa (ADM)</option><option value="PED">Pedagógica (PED)</option>
        </select>
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value as '' | DvrStatus)} className="input" aria-label="Situação">
          <option value="">Situação: todas</option><option value="online">Ligadas</option><option value="offline">Desligadas</option><option value="desconhecido">Sem resposta</option>
        </select>
        <select value={filtroEscola} onChange={(e) => setFiltroEscola(e.target.value)} className="input" aria-label="Unidade">
          <option value="">Unidade: todas</option>
          {escolas.map((e) => <option key={e.id} value={e.id}>{e.rotulo}</option>)}
        </select>
        <span className="self-center text-xs text-ink-faint">{ordenados.length} de {snap?.total ?? 0}</span>
      </div>

      <section className="card overflow-hidden">
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[1000px]">
            <thead><tr><th>Escola</th><th>DVR</th><th>Rede</th><th>IP</th><th>Situação</th><th>Respondeu</th><th>Latência</th><th>Histórico</th><th>Tempo no estado</th></tr></thead>
            <tbody>
              {carregando && !snap && <tr><td colSpan={9} className="py-8 text-center text-ink-faint">Verificando as câmeras…</td></tr>}
              {!(carregando && !snap) && pagina.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-ink-faint">Nenhuma câmera com esses filtros.</td></tr>}
              {pagina.map((h) => (
                <tr key={h.ip} className={h.status === 'offline' ? 'linha-status-quebrado' : ''}>
                  <td>{nomeCurto(h.escola)}</td>
                  <td className="whitespace-nowrap"><code className="text-[12px] text-ink">{h.hostname}</code></td>
                  <td><TagRede tipo={h.tipo} /></td>
                  <td className="whitespace-nowrap"><code className="text-[12px]">{h.ip}</code></td>
                  <td><StatusPill status={ROTULO_STATUS[h.status]} /></td>
                  <td className="text-ink-faint">{h.metodo || '—'}</td>
                  <td className="whitespace-nowrap tabular-nums">{h.latenciaMs !== null ? `${h.latenciaMs} ms` : '—'}</td>
                  <td><span className="flex gap-px" aria-label={`Histórico: ${h.historico}`}>{h.historico.split('').map((c, i) => <i key={i} className={`h-3 w-1 rounded-sm ${c === '1' ? 'bg-good' : 'bg-crit'}`} />)}</span></td>
                  <td className="whitespace-nowrap text-ink-soft">
                    {tempoNoEstado(h)}
                    {h.alternancias > 2 && <span className="ml-1.5 rounded-full bg-accent/20 px-1.5 text-[10px] font-bold text-accent-text">instável</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3"><PaginationBar page={page} pageSize={PAGE_SIZE} total={ordenados.length} onChange={setPage} /></div>
      </section>

      <BaseModal titulo={escolaModal ? `${nomeCurto(escolaModal.rotulo)} — DVRs` : 'Unidade'} aberto={!!escolaModal} fechar={() => setEscolaModal(null)} largura="max-w-3xl">
        {escolaModal && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm text-ink-soft">
              <span><strong className="text-good">{escolaModal.online}</strong> ligados</span>
              <span><strong className="text-crit">{escolaModal.offline}</strong> desligados</span>
              <span><strong className="text-ink">{escolaModal.total}</strong> total</span>
            </div>
            {(['ADM', 'PED'] as DvrTipo[]).map((tipo) => {
              const lista = hostsModal.filter((x) => x.tipo === tipo)
              return (
                <section key={tipo} className="space-y-2">
                  <h3 className="text-sm font-bold text-ink">{tipo === 'ADM' ? 'Rede administrativa (ADM)' : 'Rede pedagógica (PED)'}</h3>
                  {lista.length === 0 ? <p className="text-xs text-ink-faint">Sem DVRs cadastrados nesta rede.</p> : (
                    <ul className="space-y-1">
                      {lista.map((h) => (
                        <li key={h.ip} className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 text-xs sm:grid-cols-[120px_1fr_1fr_70px_1.4fr] ${h.status === 'offline' ? 'bg-crit-soft/50' : 'bg-[var(--campo-bg)]'}`}>
                          <span className="flex items-center gap-1.5 font-semibold text-ink"><i className={`h-2 w-2 rounded-full ${COR_STATUS[h.status]}`} /> {ROTULO_STATUS[h.status]}</span>
                          <code className="text-ink">{h.hostname}</code>
                          <code className="text-ink-soft">{h.ip}</code>
                          <span className="text-ink-faint">{h.latenciaMs !== null ? `${h.latenciaMs} ms` : '—'}</span>
                          <span className="col-span-3 text-ink-faint sm:col-span-1">{tempoNoEstado(h)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </BaseModal>
    </div>
  )
}
