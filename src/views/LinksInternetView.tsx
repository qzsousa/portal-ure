import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Download, ExternalLink, Globe, Pencil, Plus, Search, Trash2, Wifi, X, XCircle } from 'lucide-react'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import { LINKS_INTERNET, type LinkInternetUnidade } from '@/data/linksInternetData'

const PAGE_SIZE = 12
const STORAGE_KEY = 'portal:links-internet:v1'
const STATUS_FORM = ['Instalado', 'Não iniciado', 'Em fase de contratação', 'Cancelado']

interface FormLink {
  escola: string; endereco: string; ure: string; possuiSegundoLink: boolean; empresa: string; velocidadeMbps: string
  status: string; dataPrevistaInstalacao: string; responsavel: string; observacoes: string; ultimaAtualizacao: string; cie: string
}

function carregarRegistros(): LinkInternetUnidade[] {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY)
    const lista = bruto ? JSON.parse(bruto) : null
    if (Array.isArray(lista)) return lista as LinkInternetUnidade[]
  } catch {
    return LINKS_INTERNET.map((r) => ({ ...r }))
  }
  return LINKS_INTERNET.map((r) => ({ ...r }))
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const fmt = (v: number) => v.toLocaleString('pt-BR')
const firewallUrl = (cie: string | null) => (cie || '').trim() ? `https://fw-${(cie || '').trim()}/login` : null

function formatarData(v: string | null) {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('pt-BR')
}

function formVazio(): FormLink {
  return { escola: '', endereco: '', ure: 'Leste 3', possuiSegundoLink: true, empresa: '', velocidadeMbps: '', status: 'Não iniciado', dataPrevistaInstalacao: '', responsavel: '', observacoes: '', ultimaAtualizacao: new Date().toISOString(), cie: '' }
}

export default function LinksInternetView() {
  const [registros, setRegistros] = useState<LinkInternetUnidade[]>(carregarRegistros)
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')
  const [filtroEmpresa, setFiltroEmpresa] = useState('')
  const [filtroPossui, setFiltroPossui] = useState<'' | 'sim' | 'nao'>('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ aberto: boolean; alvo: LinkInternetUnidade | null }>({ aberto: false, alvo: null })
  const [form, setForm] = useState<FormLink>(formVazio)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(registros)) } catch { return }
  }, [registros])
  useEffect(() => { setPage(1) }, [busca, filtroStatus, filtroEmpresa, filtroPossui])

  const statusOpcoes = useMemo(() => [...new Set(registros.map((u) => u.status).filter(Boolean))].sort(), [registros])
  const empresaOpcoes = useMemo(() => [...new Set(registros.map((u) => u.empresa).filter(Boolean) as string[])].sort(), [registros])
  const temFiltros = !!(busca || filtroStatus || filtroEmpresa || filtroPossui)

  const filtradas = useMemo(() => {
    const b = norm(busca.trim())
    return registros.filter((u) => {
      if (b && !norm(`${u.escola} ${u.endereco} ${u.empresa || ''} ${u.responsavel || ''} ${u.observacoes || ''}`).includes(b)) return false
      if (filtroStatus && u.status !== filtroStatus) return false
      if (filtroEmpresa && u.empresa !== filtroEmpresa) return false
      if (filtroPossui === 'sim' && !u.possuiSegundoLink) return false
      if (filtroPossui === 'nao' && u.possuiSegundoLink) return false
      return true
    })
  }, [registros, busca, filtroStatus, filtroEmpresa, filtroPossui])
  const pagina = filtradas.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const metricas = useMemo(() => {
    const total = registros.length
    const comLink = registros.filter((u) => u.possuiSegundoLink).length
    const instalados = registros.filter((u) => u.status.toLowerCase().includes('instalad')).length
    const velocidades = registros.map((u) => u.velocidadeMbps).filter((v): v is number => typeof v === 'number')
    return {
      total, comLink, semLink: total - comLink, instalados, naoInstalados: total - instalados,
      empresas: new Set(registros.map((u) => u.empresa).filter(Boolean)).size,
      velocidadeMedia: velocidades.length ? Math.round(velocidades.reduce((a, b) => a + b, 0) / velocidades.length) : 0,
      comObs: registros.filter((u) => u.observacoes).length,
    }
  }, [registros])
  const porEmpresa = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const u of registros) if (u.empresa) mapa.set(u.empresa, (mapa.get(u.empresa) || 0) + 1)
    return [...mapa.entries()].sort((a, b) => b[1] - a[1])
  }, [registros])
  const maxEmpresa = porEmpresa[0]?.[1] || 1
  const pctTotal = (n: number) => `${metricas.total ? Math.round((n / metricas.total) * 100) : 0}% do total`

  function limparFiltros() {
    setBusca('')
    setFiltroStatus('')
    setFiltroEmpresa('')
    setFiltroPossui('')
  }

  function abrirNovo() {
    setForm(formVazio())
    setModal({ aberto: true, alvo: null })
  }

  function abrirEdicao(u: LinkInternetUnidade) {
    setForm({
      escola: u.escola, endereco: u.endereco, ure: u.ure, possuiSegundoLink: u.possuiSegundoLink, empresa: u.empresa || '',
      velocidadeMbps: u.velocidadeMbps != null ? String(u.velocidadeMbps) : '', status: u.status, dataPrevistaInstalacao: u.dataPrevistaInstalacao || '',
      responsavel: u.responsavel || '', observacoes: u.observacoes || '', ultimaAtualizacao: u.ultimaAtualizacao || new Date().toISOString(), cie: u.cie || '',
    })
    setModal({ aberto: true, alvo: u })
  }

  function salvar() {
    const escola = form.escola.trim()
    if (!escola) return
    const velocidade = form.velocidadeMbps.trim() === '' ? null : Number(form.velocidadeMbps)
    const linha: LinkInternetUnidade = {
      id: null, escola, endereco: form.endereco.trim(), ure: form.ure.trim() || 'Leste 3', possuiSegundoLink: form.possuiSegundoLink,
      possuiLabel: form.possuiSegundoLink ? 'Sim' : 'Não', empresa: form.empresa.trim() || null,
      velocidadeMbps: velocidade != null && Number.isFinite(velocidade) ? velocidade : null, status: form.status.trim() || 'Não informado',
      dataPrevistaInstalacao: form.dataPrevistaInstalacao.trim() || null, responsavel: form.responsavel.trim() || null,
      observacoes: form.observacoes.trim() || null, ultimaAtualizacao: form.ultimaAtualizacao.trim() || new Date().toISOString(), cie: form.cie.trim() || null,
    }
    const alvo = modal.alvo
    setRegistros((l) => (alvo ? l.map((x) => (x === alvo ? linha : x)) : [linha, ...l]))
    setModal({ aberto: false, alvo: null })
  }

  function remover(u: LinkInternetUnidade) {
    if (!window.confirm(`Remover a escola "${u.escola}" desta lista?`)) return
    setRegistros((l) => l.filter((x) => x !== u))
  }

  function exportarCsv() {
    const cabecalho = ['Escola', 'Endereço', 'URE', 'Possui 2º link', 'Empresa', 'Velocidade (Mbps)', 'Status', 'Data prevista/instalação', 'Responsável', 'Observações', 'Última atualização', 'CIE']
    const linhas = filtradas.map((u) => [u.escola, u.endereco, u.ure, u.possuiLabel, u.empresa || '', u.velocidadeMbps ?? '', u.status, u.dataPrevistaInstalacao || '', u.responsavel || '', u.observacoes || '', u.ultimaAtualizacao || '', u.cie || ''])
    const csv = [cabecalho, ...linhas].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `links-internet-unidades-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const alterar = <K extends keyof FormLink>(k: K, v: FormLink[K]) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><Globe className="h-3.5 w-3.5" /> Escolas</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Links de internet</h1>
            <p className="mt-1 text-sm text-ink-soft">Segundo link das unidades escolares: empresa, velocidade e andamento da instalação.</p>
          </div>
          <button type="button" onClick={abrirNovo} className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Adicionar link</button>
        </header>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total de unidades" value={fmt(metricas.total)} tone="blue"><Globe className="h-5 w-5" /></StatCard>
        <StatCard label="Com 2º link" value={fmt(metricas.comLink)} tone="green" detail={pctTotal(metricas.comLink)}><CheckCircle2 className="h-5 w-5" /></StatCard>
        <StatCard label="Sem 2º link" value={fmt(metricas.semLink)} tone="red"><XCircle className="h-5 w-5" /></StatCard>
        <StatCard label="Links instalados" value={fmt(metricas.instalados)} tone="green" detail={pctTotal(metricas.instalados)}><Wifi className="h-5 w-5" /></StatCard>
        <StatCard label="Não instalados" value={fmt(metricas.naoInstalados)} tone="yellow"><AlertTriangle className="h-5 w-5" /></StatCard>
        <StatCard label="Empresas contratadas" value={fmt(metricas.empresas)} tone="purple" detail={`Vel. média ${fmt(metricas.velocidadeMedia)} Mbps`}><Globe className="h-5 w-5" /></StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="card space-y-2.5 p-5">
          <h2 className="font-bold text-ink">Empresas contratadas</h2>
          {porEmpresa.length === 0 ? <p className="text-sm text-ink-faint">Sem dados.</p> : porEmpresa.map(([empresa, qtd], i) => (
            <div key={empresa} className="grid grid-cols-[minmax(90px,140px)_1fr_auto] items-center gap-3 text-sm">
              <span className="truncate font-semibold text-ink">{empresa}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-[var(--campo-bg)]">
                <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #3B82F6, #F5B921)' }} initial={{ width: 0 }} animate={{ width: `${(qtd / maxEmpresa) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.05 }} />
              </div>
              <span className="font-bold tabular-nums text-ink">{qtd}</span>
            </div>
          ))}
        </section>
        <section className="card flex flex-col gap-2 p-5">
          <h2 className="font-bold text-ink">Observações registradas</h2>
          <p className="text-2xl font-extrabold text-ink">{fmt(metricas.comObs)} <span className="text-sm font-semibold text-ink-soft">unidade(s) com observação</span></p>
          <p className="text-xs text-ink-faint">Use a busca para localizar termos nas observações.</p>
        </section>
      </div>

      <div className="card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto_auto]">
        <label className="relative block sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar escola, endereço, empresa, responsável ou observação..." aria-label="Buscar link" />
        </label>
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className="input" aria-label="Status">
          <option value="">Status: todos</option>
          {statusOpcoes.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filtroEmpresa} onChange={(e) => setFiltroEmpresa(e.target.value)} className="input" aria-label="Empresa">
          <option value="">Empresa: todas</option>
          {empresaOpcoes.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filtroPossui} onChange={(e) => setFiltroPossui(e.target.value as '' | 'sim' | 'nao')} className="input" aria-label="Segundo link">
          <option value="">2º link: todos</option>
          <option value="sim">Com 2º link</option>
          <option value="nao">Sem 2º link</option>
        </select>
        <button type="button" disabled={!filtradas.length} onClick={exportarCsv} className="btn btn-outline"><Download className="h-4 w-4" /> Exportar CSV</button>
        {temFiltros ? <button type="button" onClick={limparFiltros} className="btn btn-ghost"><X className="h-4 w-4" /> Limpar</button> : <span className="hidden lg:block" />}
      </div>

      <p className="text-xs text-ink-faint" aria-live="polite">Exibindo {filtradas.length} de {registros.length} unidades</p>

      <section className="card overflow-hidden">
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[1200px]">
            <thead>
              <tr><th>Escola</th><th>Endereço</th><th>2º link</th><th>Empresa</th><th>Vel. (Mbps)</th><th>Status</th><th>Data prev./inst.</th><th>Responsável</th><th>Observações</th><th>CIE / Ações</th></tr>
            </thead>
            <tbody>
              {pagina.length === 0 && (
                <tr><td colSpan={10} className="py-10 text-center text-ink-faint">
                  {temFiltros ? 'Nenhuma unidade corresponde aos filtros.' : 'Nenhuma unidade cadastrada.'}
                </td></tr>
              )}
              {pagina.map((u, i) => (
                <tr key={`${u.escola}-${i}`}>
                  <td><strong className="block text-ink">{u.escola}</strong><span className="text-[11px] text-ink-faint">{u.ure}</span></td>
                  <td className="max-w-[220px]">{u.endereco || '—'}</td>
                  <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${u.possuiSegundoLink ? 'bg-good/15 text-good' : 'bg-crit-soft text-crit-text'}`}>{u.possuiLabel || (u.possuiSegundoLink ? 'Sim' : 'Não')}</span></td>
                  <td>{u.empresa || '—'}</td>
                  <td className="tabular-nums">{u.velocidadeMbps ?? '—'}</td>
                  <td><StatusPill status={u.status || 'Não informado'} /></td>
                  <td className="whitespace-nowrap">{formatarData(u.dataPrevistaInstalacao)}</td>
                  <td>{u.responsavel || '—'}</td>
                  <td className="max-w-[240px] truncate" title={u.observacoes || undefined}>{u.observacoes || '—'}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <code className="mr-1 text-[11px] text-ink-soft">{u.cie || '—'}</code>
                      {firewallUrl(u.cie) && <a href={firewallUrl(u.cie)!} target="_blank" rel="noopener noreferrer" className="icon-button h-8 min-h-0 w-8" title="Acessar Firewall" aria-label={`Acessar firewall de ${u.escola}`}><ExternalLink className="h-4 w-4" /></a>}
                      <button type="button" onClick={() => abrirEdicao(u)} className="icon-button h-8 min-h-0 w-8" aria-label={`Editar ${u.escola}`}><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => remover(u)} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" aria-label={`Remover ${u.escola}`}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3"><PaginationBar page={page} pageSize={PAGE_SIZE} total={filtradas.length} onChange={setPage} /></div>
      </section>

      <BaseModal
        titulo={modal.alvo ? 'Editar link' : 'Adicionar link'}
        aberto={modal.aberto}
        fechar={() => setModal({ aberto: false, alvo: null })}
        largura="max-w-2xl"
        footer={(
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal({ aberto: false, alvo: null })} className="btn btn-ghost">Cancelar</button>
            <button type="button" disabled={!form.escola.trim()} onClick={salvar} className="btn btn-primary">Salvar</button>
          </div>
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="li-escola">Escola *</label><input id="li-escola" value={form.escola} onChange={(e) => alterar('escola', e.target.value)} className="input" placeholder="Nome da escola" /></div>
          <div className="field sm:col-span-2"><label htmlFor="li-endereco">Endereço</label><input id="li-endereco" value={form.endereco} onChange={(e) => alterar('endereco', e.target.value)} className="input" placeholder="Endereço" /></div>
          <div className="field"><label htmlFor="li-ure">URE</label><input id="li-ure" value={form.ure} onChange={(e) => alterar('ure', e.target.value)} className="input" /></div>
          <div className="field"><label htmlFor="li-cie">CIE</label><input id="li-cie" value={form.cie} onChange={(e) => alterar('cie', e.target.value)} className="input" placeholder="Ex.: 003244" /></div>
          <div className="field">
            <label htmlFor="li-possui">Possui 2º link?</label>
            <select id="li-possui" value={form.possuiSegundoLink ? 'sim' : 'nao'} onChange={(e) => alterar('possuiSegundoLink', e.target.value === 'sim')} className="input"><option value="sim">Sim</option><option value="nao">Não</option></select>
          </div>
          <div className="field"><label htmlFor="li-empresa">Empresa</label><input id="li-empresa" value={form.empresa} onChange={(e) => alterar('empresa', e.target.value)} className="input" placeholder="AVIV, GIGA+..." /></div>
          <div className="field"><label htmlFor="li-vel">Velocidade (Mbps)</label><input id="li-vel" type="number" min={0} step={1} value={form.velocidadeMbps} onChange={(e) => alterar('velocidadeMbps', e.target.value)} className="input" /></div>
          <div className="field">
            <label htmlFor="li-status">Status</label>
            <select id="li-status" value={form.status} onChange={(e) => alterar('status', e.target.value)} className="input">
              {[...new Set([...STATUS_FORM, form.status])].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="li-data">Data prevista / instalação</label><input id="li-data" type="date" value={form.dataPrevistaInstalacao} onChange={(e) => alterar('dataPrevistaInstalacao', e.target.value)} className="input" /></div>
          <div className="field sm:col-span-2"><label htmlFor="li-resp">Responsável</label><input id="li-resp" value={form.responsavel} onChange={(e) => alterar('responsavel', e.target.value)} className="input" /></div>
          <div className="field sm:col-span-2"><label htmlFor="li-obs">Observações</label><textarea id="li-obs" value={form.observacoes} onChange={(e) => alterar('observacoes', e.target.value)} className="input min-h-20" /></div>
        </div>
      </BaseModal>
    </div>
  )
}
