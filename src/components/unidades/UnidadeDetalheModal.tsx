import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CalendarCheck2, ClipboardList, Copy, ExternalLink, Loader2, RefreshCw, Users, X } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import HeatmapCalendar, { intervaloUltimas12Semanas } from '@/components/ui/HeatmapCalendar'
import PaginationBar from '@/components/ui/PaginationBar'
import StatusPill from '@/components/ui/StatusPill'
import { listarAtribuicoes } from '@/api/agenda'
import { listarChamados, rotuloStatusChamado, STATUS_FLUXO } from '@/api/chamados'
import { ROTULO_INVENTARIO, type UnidadePainel } from '@/api/escolas'
import { listarEquipamentosGlobal } from '@/api/sce'
import { listarUsuarios } from '@/api/usuarios'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { chaveEscola } from '@/utils/escola'
import { formatDateTime } from '@/utils/format'
import { buscarLinkInternetPorEscola } from '@/utils/linksInternet'
import { rotuloPerfil, type AtribuicaoAgenda, type Chamado, type Equipamento, type StatusChamado, type User } from '@/types'

export interface EquipUnidade { total: number; disponiveis: number; manutencao: number; quebrados: number; extraviados: number }
export interface UnidadeDetalhe extends UnidadePainel { cie: string; equip: EquipUnidade }

type Painel = 'equipamentos' | 'chamados' | 'usuarios'
type Tom = 'blue' | 'green' | 'yellow' | 'red' | 'slate' | 'purple'

const PAGE = 20
const LIMITE_SCE = 300
const LIMITE_USUARIOS = 200
const STATUS_EQUIP = ['Disponível', 'Manutenção', 'Quebrado', 'Extraviado', 'Emprestado', 'Em Verificação']
const TOM: Record<Tom, string> = {
  blue: 'bg-blue-soft/60 text-blue', green: 'bg-good/15 text-good', yellow: 'bg-accent/15 text-accent-text', red: 'bg-crit-soft text-crit-text', slate: 'bg-[var(--campo-bg)] text-ink-soft', purple: 'bg-purple/15 text-purple',
}
const COR_BARRA: Record<Tom, string> = { blue: 'bg-blue', green: 'bg-good', yellow: 'bg-accent', red: 'bg-crit', slate: 'bg-ink-faint', purple: 'bg-purple' }

const pct = (parte: number, total: number) => (total <= 0 ? '—' : `${Math.round((parte / total) * 100)}%`)
const normalizar = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
const fmt = (n: number) => n.toLocaleString('pt-BR')

function Tile({ tom, rotulo, valor, detalhe, ativo, desabilitado, titulo, onClick, icone }: { tom: Tom; rotulo: string; valor: string; detalhe: string; ativo?: boolean; desabilitado?: boolean; titulo?: string; onClick: () => void; icone?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={desabilitado} title={titulo} aria-pressed={!!ativo} className={`flex flex-col items-start gap-0.5 rounded-2xl p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${TOM[tom]} ${ativo ? 'ring-2 ring-accent/70' : 'hover:brightness-105'}`}>
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">{icone}{rotulo}</span>
      <span className="text-2xl font-extrabold tabular-nums text-ink">{valor}</span>
      <span className="text-[11px] font-semibold opacity-80">{detalhe}</span>
    </button>
  )
}

export default function UnidadeDetalheModal({ aberto, unidade, fechar }: { aberto: boolean; unidade: UnidadeDetalhe | null; fechar: () => void }) {
  const auth = useAuthStore()
  const ui = useUiStore()
  const podeListarUsuarios = auth.user?.nivel === 'ADMIN' || auth.user?.nivel === 'GESTOR'
  const [painel, setPainel] = useState<Painel | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [equip, setEquip] = useState<{ lista: Equipamento[]; status: string; pagina: number; aviso: string }>({ lista: [], status: '', pagina: 1, aviso: '' })
  const [cham, setCham] = useState<{ lista: Chamado[]; total: number; status: StatusChamado | ''; pagina: number }>({ lista: [], total: 0, status: '', pagina: 1 })
  const [usuarios, setUsuarios] = useState<{ lista: User[]; pagina: number; aviso: string; carregados: boolean }>({ lista: [], pagina: 1, aviso: '', carregados: false })
  const [visitas, setVisitas] = useState<AtribuicaoAgenda[]>([])
  const [visitasEstado, setVisitasEstado] = useState({ carregando: false, erro: '', tentativa: 0 })

  const nomesDoPredio = useMemo(() => (unidade ? [...new Set([unidade.nome, unidade.grupo, unidade.irma].filter((n): n is string => !!n && !!n.trim()))] : []), [unidade])

  useEffect(() => {
    setPainel(null)
    setErro('')
    setEquip({ lista: [], status: '', pagina: 1, aviso: '' })
    setCham({ lista: [], total: 0, status: '', pagina: 1 })
    setUsuarios({ lista: [], pagina: 1, aviso: '', carregados: false })
  }, [unidade?.nome])

  useEffect(() => {
    if (aberto && unidade && podeListarUsuarios && !usuarios.carregados) void carregarUsuarios(true)
  }, [aberto, unidade?.nome])

  useEffect(() => {
    if (!aberto || !unidade) return
    let ativo = true
    setVisitasEstado((s) => ({ ...s, carregando: true, erro: '' }))
    listarAtribuicoes(intervaloUltimas12Semanas())
      .then((r) => { if (ativo) setVisitas(r.filter((v) => nomesDoPredio.map(normalizar).includes(normalizar(v.escola)))) })
      .catch(() => { if (ativo) { setVisitas([]); setVisitasEstado((s) => ({ ...s, erro: 'Não foi possível carregar as visitas desta unidade.' })) } })
      .finally(() => { if (ativo) setVisitasEstado((s) => ({ ...s, carregando: false })) })
    return () => { ativo = false }
  }, [aberto, unidade?.nome, visitasEstado.tentativa])

  async function carregarEquipamentos(status: string) {
    setCarregando(true)
    setErro('')
    try {
      const respostas = await Promise.all(nomesDoPredio.map((nome) => listarEquipamentosGlobal({ unidade: nome, status: status || undefined, limite: LIMITE_SCE })))
      const vistos = new Map<string, Equipamento>()
      let truncou = false
      for (const r of respostas) {
        if (r.total > r.data.length) truncou = true
        for (const e of r.data) if (!vistos.has(e.id)) vistos.set(e.id, e)
      }
      const lista = [...vistos.values()].sort((a, b) => `${a.categoria} ${a.marca} ${a.modelo}`.localeCompare(`${b.categoria} ${b.marca} ${b.modelo}`, 'pt-BR'))
      setEquip({ lista, status, pagina: 1, aviso: truncou ? `O SCE tem mais de ${LIMITE_SCE} equipamentos neste recorte — a lista mostra só os ${lista.length} primeiros.` : '' })
    } catch (e) {
      setEquip({ lista: [], status, pagina: 1, aviso: '' })
      setErro(apiError(e, 'Não foi possível carregar os equipamentos desta unidade.'))
    } finally {
      setCarregando(false)
    }
  }

  async function carregarChamados(status: StatusChamado | '', pagina: number) {
    if (!unidade) return
    setCarregando(true)
    setErro('')
    try {
      const r = await listarChamados({ unidade: unidade.nome, status, page: pagina, limit: PAGE })
      setCham({ lista: r.data, total: r.meta.total, status, pagina })
    } catch (e) {
      setCham({ lista: [], total: 0, status, pagina })
      setErro(apiError(e, 'Não foi possível carregar os chamados desta unidade.'))
    } finally {
      setCarregando(false)
    }
  }

  async function carregarUsuarios(silencioso = false) {
    if (!nomesDoPredio.length) return
    if (!silencioso) { setCarregando(true); setErro('') }
    try {
      const respostas = await Promise.all(nomesDoPredio.map((nome) => listarUsuarios({ filial: nome, page: 1, limit: LIMITE_USUARIOS })))
      const alvo = new Set(nomesDoPredio.map(chaveEscola))
      const vistos = new Map<string, User>()
      let truncou = false
      for (const r of respostas) {
        if (r.meta.total > r.data.length) truncou = true
        for (const u of r.data) {
          const unidadesDele = [u.filial, u.grupo || ''].flatMap((t) => t.split(/[,/]/)).map((t) => t.trim()).filter(Boolean)
          if (!vistos.has(u.id) && unidadesDele.some((n) => alvo.has(chaveEscola(n)))) vistos.set(u.id, u)
        }
      }
      setUsuarios({ lista: [...vistos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), pagina: 1, aviso: truncou && !silencioso ? `Há mais de ${LIMITE_USUARIOS} usuários neste recorte — a lista mostra só os primeiros.` : '', carregados: true })
    } catch (e) {
      setUsuarios((u) => ({ ...u, lista: [] }))
      if (!silencioso) setErro(apiError(e, 'Não foi possível carregar os usuários desta unidade.'))
    } finally {
      if (!silencioso) setCarregando(false)
    }
  }

  function abrir(p: Painel, filtro = '') {
    setPainel(p)
    setErro('')
    if (p === 'equipamentos') void carregarEquipamentos(filtro)
    else if (p === 'chamados') void carregarChamados(filtro as StatusChamado | '', 1)
    else void carregarUsuarios()
  }

  async function copiarCie() {
    if (!unidade?.cie) return
    try {
      await navigator.clipboard.writeText(unidade.cie)
      ui.success(`CIE ${unidade.cie} copiado.`)
    } catch {
      ui.error('Não foi possível copiar. Selecione o código e copie com Ctrl+C.')
    }
  }

  if (!unidade) return <BaseModal titulo="Unidade escolar" aberto={aberto} fechar={fechar}><p className="text-ink-soft">Selecione uma unidade para ver os detalhes.</p></BaseModal>

  const e = unidade.equip
  const estados: Array<{ rotulo: string; valor: number; tom: Tom; status: string }> = [
    { rotulo: 'Disponíveis', valor: e.disponiveis, tom: 'green', status: 'Disponível' },
    { rotulo: 'Manutenção', valor: e.manutencao, tom: 'yellow', status: 'Manutenção' },
    { rotulo: 'Quebrados', valor: e.quebrados, tom: 'red', status: 'Quebrado' },
    { rotulo: 'Extraviados', valor: e.extraviados, tom: 'slate', status: 'Extraviado' },
  ]
  const encerrados = Math.max(unidade.chamadosTotal - unidade.chamadosAbertos, 0)
  const usuariosAtivosEscola = usuarios.lista.filter((u) => u.status !== 'INATIVO' && u.nivel !== 'TECNICO').length
  const usuariosExatos = podeListarUsuarios && usuarios.carregados
  const links = [unidade.nome, unidade.irma].filter((n): n is string => !!n).map((nome) => ({ nome, link: buscarLinkInternetPorEscola(nome) })).filter((x, i, arr) => x.link && arr.findIndex((y) => y.link?.escola === x.link?.escola) === i)
  const total = painel === 'usuarios' ? usuarios.lista.length : painel === 'chamados' ? cham.total : equip.lista.length
  const pagina = painel === 'usuarios' ? usuarios.pagina : painel === 'chamados' ? cham.pagina : equip.pagina
  const titulo = painel === 'equipamentos' ? (equip.status ? `Equipamentos — ${equip.status}` : 'Equipamentos do prédio') : painel === 'chamados' ? 'Chamados da unidade' : 'Usuários da unidade'
  const resumoUsuarios = [
    `${usuariosAtivosEscola} ativo(s) da escola`,
    ...(usuarios.lista.some((u) => u.nivel === 'TECNICO') ? [`${usuarios.lista.filter((u) => u.nivel === 'TECNICO').length} atendente(s)`] : []),
    ...(usuarios.lista.some((u) => u.status === 'INATIVO') ? [`${usuarios.lista.filter((u) => u.status === 'INATIVO').length} inativo(s)`] : []),
  ].join(' · ')

  function mudarPagina(p: number) {
    if (painel === 'usuarios') setUsuarios((u) => ({ ...u, pagina: p }))
    else if (painel === 'chamados') void carregarChamados(cham.status, p)
    else setEquip((s) => ({ ...s, pagina: p }))
  }

  return (
    <BaseModal titulo={unidade.nome} aberto={aberto} fechar={fechar} largura="max-w-4xl">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl bg-[var(--campo-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center rounded-xl border border-[var(--card-borda)] px-3 py-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">CIE</span>
              {unidade.cie ? (
                <button type="button" onClick={() => void copiarCie()} className="inline-flex min-h-0 items-center gap-1 font-mono text-sm font-bold text-ink" aria-label={`Copiar código CIE ${unidade.cie}`}>{unidade.cie} <Copy className="h-3 w-3 text-ink-faint" /></button>
              ) : <span className="text-xs text-ink-faint">sem código</span>}
            </div>
            <div>
              <strong className="block text-ink">{unidade.grupo}</strong>
              <span className="text-xs text-ink-soft">{unidade.irma ? `divide o prédio com ${unidade.irma}` : 'prédio exclusivo'}</span>
            </div>
          </div>
          <div className="flex gap-4 text-sm">
            <div><span className="block text-[10.5px] font-semibold uppercase tracking-wider text-ink-faint">Técnico</span><strong className="text-ink">{unidade.tecnico || 'Não atribuído'}</strong></div>
            <div><span className="block text-[10.5px] font-semibold uppercase tracking-wider text-ink-faint">Inventário</span><StatusPill status={ROTULO_INVENTARIO[unidade.inventarioStatus] || unidade.inventarioStatus || 'Não informado'} /></div>
          </div>
        </div>

        {links.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint">2º link de internet</h3>
            {links.map(({ nome, link }) => link && (
              <div key={link.escola} className="space-y-2 rounded-2xl border border-[var(--card-borda)] p-3">
                {links.length > 1 && <p className="text-xs font-bold text-ink">{nome}</p>}
                <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  {([
                    ['Possui 2º link', link.possuiLabel || (link.possuiSegundoLink ? 'Sim' : 'Não')], ['Empresa', link.empresa || '—'],
                    ['Velocidade', link.velocidadeMbps != null ? `${link.velocidadeMbps} Mbps` : '—'], ['Status', link.status || '—'],
                    ['Data prev./inst.', link.dataPrevistaInstalacao ? new Date(link.dataPrevistaInstalacao).toLocaleDateString('pt-BR') : '—'], ['Responsável', link.responsavel || '—'], ['CIE', link.cie || '—'],
                  ] as Array<[string, string]>).map(([dt, dd]) => <div key={dt}><dt className="text-[10.5px] text-ink-faint">{dt}</dt><dd className="font-semibold text-ink">{dd}</dd></div>)}
                </dl>
                {link.observacoes && <p className="text-xs text-ink-soft">{link.observacoes}</p>}
                {link.cie && <a href={`https://fw-${link.cie.trim()}/login`} target="_blank" rel="noopener noreferrer" className="btn btn-outline min-h-9 px-3 text-xs"><ExternalLink className="h-3.5 w-3.5" /> Acessar Firewall</a>}
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint">Equipamentos da unidade</h3>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Tile tom="blue" rotulo="no prédio" valor={fmt(e.total)} detalhe={painel === 'equipamentos' && !equip.status ? 'listando' : 'ver todos'} ativo={painel === 'equipamentos' && !equip.status} onClick={() => abrir('equipamentos')} />
            <div className="space-y-2">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--campo-bg)]" aria-hidden="true">
                {estados.map((s) => <span key={s.rotulo} className={COR_BARRA[s.tom]} style={{ flexGrow: s.valor }} />)}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {estados.map((s) => <Tile key={s.rotulo} tom={s.tom} rotulo={s.rotulo} valor={fmt(s.valor)} detalhe={pct(s.valor, e.total)} ativo={painel === 'equipamentos' && equip.status === s.status} onClick={() => abrir('equipamentos', s.status)} />)}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-faint">Chamados e usuários</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile tom="blue" icone={<ClipboardList className="h-3.5 w-3.5" />} rotulo="Chamados" valor={fmt(unidade.chamadosTotal)} detalhe="Histórico completo" ativo={painel === 'chamados' && !cham.status} onClick={() => abrir('chamados')} />
            <Tile tom="red" icone={<ClipboardList className="h-3.5 w-3.5" />} rotulo="Em aberto" valor={fmt(unidade.chamadosAbertos)} detalhe={pct(unidade.chamadosAbertos, unidade.chamadosTotal)} onClick={() => abrir('chamados')} />
            <Tile tom="green" icone={<ClipboardList className="h-3.5 w-3.5" />} rotulo="Encerrados" valor={fmt(encerrados)} detalhe={pct(encerrados, unidade.chamadosTotal)} ativo={painel === 'chamados' && cham.status === 'RESOLVIDO'} onClick={() => abrir('chamados', 'RESOLVIDO')} />
            <Tile
              tom="purple"
              icone={<Users className="h-3.5 w-3.5" />}
              rotulo="Usuários"
              valor={`${fmt(usuariosExatos ? usuariosAtivosEscola : unidade.usuariosAtivos)} ativos`}
              detalhe={!podeListarUsuarios ? 'Só ADMIN e GESTOR' : usuariosExatos ? 'Ver lista' : 'Contagem do painel'}
              desabilitado={!podeListarUsuarios}
              titulo={!podeListarUsuarios ? 'Disponível apenas para ADMIN e GESTOR' : 'Ver usuários da unidade'}
              ativo={painel === 'usuarios'}
              onClick={() => abrir('usuarios')}
            />
          </div>
        </section>

        <AnimatePresence>
          {painel && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="space-y-3 rounded-2xl border border-[var(--card-borda)] p-4" aria-label={titulo}>
              <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                  {titulo} <span className="rounded-full bg-accent/20 px-2 text-xs text-accent-text">{fmt(total)}</span>
                  {painel === 'usuarios' && !carregando && !erro && usuarios.lista.length > 0 && <span className="text-xs font-normal text-ink-faint">{resumoUsuarios}</span>}
                </h3>
                <div className="flex gap-2">
                  {painel === 'equipamentos' && (
                    <select value={equip.status} onChange={(ev) => void carregarEquipamentos(ev.target.value)} className="input h-9 min-h-9 w-auto py-0 text-xs" aria-label="Status dos equipamentos">
                      <option value="">Todos os status</option>
                      {STATUS_EQUIP.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                  {painel === 'chamados' && (
                    <select value={cham.status} onChange={(ev) => void carregarChamados(ev.target.value as StatusChamado | '', 1)} className="input h-9 min-h-9 w-auto py-0 text-xs" aria-label="Status dos chamados">
                      <option value="">Todos os status</option>
                      {STATUS_FLUXO.map((s) => <option key={s} value={s}>{rotuloStatusChamado(s)}</option>)}
                    </select>
                  )}
                  <button type="button" onClick={() => { setPainel(null); setErro('') }} className="btn btn-ghost min-h-9 px-3 text-xs"><X className="h-3.5 w-3.5" /> Fechar recorte</button>
                </div>
              </header>
              {carregando ? <p className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</p> : erro ? <p role="alert" className="text-sm text-crit-text">{erro}</p> : (
                <>
                  {painel === 'equipamentos' && equip.aviso && <p className="text-xs text-accent-text">{equip.aviso}</p>}
                  {painel === 'chamados' && unidade.irma && <p className="text-xs text-accent-text">Filtro aplicado apenas a "{unidade.nome}": a API de chamados não aceita o grupo, então os chamados da irmã ({unidade.irma}) não entram nesta lista.</p>}
                  {painel === 'usuarios' && usuarios.aviso && <p className="text-xs text-accent-text">{usuarios.aviso}</p>}
                  {total === 0 ? <p className="text-sm text-ink-faint">Nada encontrado neste recorte.</p> : (
                    <div className="thin-scrollbar overflow-x-auto">
                      {painel === 'usuarios' && (
                        <table className="data-table min-w-[620px]">
                          <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Unidade</th><th>Status</th></tr></thead>
                          <tbody>{usuarios.lista.slice((usuarios.pagina - 1) * PAGE, usuarios.pagina * PAGE).map((u) => (
                            <tr key={u.id}><td><strong className="text-ink">{u.nome}</strong></td><td>{u.email}</td><td>{rotuloPerfil(u.nivel)}</td><td>{u.filial}</td><td><StatusPill status={u.status === 'INATIVO' ? 'Inativo' : 'Ativo'} /></td></tr>
                          ))}</tbody>
                        </table>
                      )}
                      {painel === 'chamados' && (
                        <table className="data-table min-w-[680px]">
                          <thead><tr><th>Protocolo</th><th>Aberto em</th><th>Tipo</th><th>Solicitante</th><th>Responsável</th><th>Status</th></tr></thead>
                          <tbody>{cham.lista.map((c) => (
                            <tr key={c.id}><td className="whitespace-nowrap"><strong className="text-ink">#{c.protocolo}</strong></td><td className="whitespace-nowrap">{formatDateTime(c.timestamp)}</td><td>{c.tipo}</td><td>{c.solicitante}</td><td>{c.responsavel || '—'}</td><td><StatusPill status={rotuloStatusChamado(c.status)} /></td></tr>
                          ))}</tbody>
                        </table>
                      )}
                      {painel === 'equipamentos' && (
                        <table className="data-table min-w-[680px]">
                          <thead><tr><th>Equipamento</th><th>Patrimônio</th><th>Nº de série</th><th>Unidade</th><th>Status</th></tr></thead>
                          <tbody>{equip.lista.slice((equip.pagina - 1) * PAGE, equip.pagina * PAGE).map((q) => (
                            <tr key={q.id}><td><strong className="block text-ink">{q.modelo}</strong><span className="text-[11px] text-ink-faint">{q.categoria} · {q.marca}</span></td><td className="font-mono text-[12px]">{q.patrimonio || '—'}</td><td className="font-mono text-[12px]">{q.numeroSerie || '—'}</td><td>{q.unidade}</td><td><StatusPill status={q.status} /></td></tr>
                          ))}</tbody>
                        </table>
                      )}
                    </div>
                  )}
                  {total > PAGE && <PaginationBar page={pagina} pageSize={PAGE} total={total} onChange={mudarPagina} />}
                </>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        <section className="space-y-3 border-t border-line pt-5">
          {visitasEstado.carregando ? (
            <div className="grid grid-cols-12 gap-1" role="status" aria-label="Carregando visitas">{Array.from({ length: 84 }, (_, i) => <div key={i} className="skeleton h-5 sm:h-6" />)}</div>
          ) : visitasEstado.erro ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-crit/20 bg-crit-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-center gap-2 text-sm text-crit-text"><AlertCircle className="h-5 w-5" /> {visitasEstado.erro}</span>
              <button type="button" onClick={() => setVisitasEstado((s) => ({ ...s, tentativa: s.tentativa + 1 }))} className="btn btn-outline"><RefreshCw className="h-4 w-4" /> Tentar novamente</button>
            </div>
          ) : <HeatmapCalendar visitas={visitas} nomeUnidade={unidade.nome} />}
          {!visitasEstado.carregando && !visitasEstado.erro && visitas.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink"><CalendarCheck2 className="h-4 w-4 text-accent" /> Visitas mais recentes</h3>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {[...visitas].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 4).map((v) => (
                  <li key={v.id} className="flex items-center justify-between p-3 text-sm"><span className="font-medium text-ink">{v.tecnicoNome}</span><time className="font-mono text-xs text-ink-soft">{new Date(`${v.data.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}</time></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </BaseModal>
  )
}
