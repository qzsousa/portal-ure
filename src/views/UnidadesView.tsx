import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ChevronDown, ChevronUp, ClipboardList, Download, Package, PackageX, School, Search, X } from 'lucide-react'
import { listarPainelUnidades, ROTULO_INVENTARIO, type UnidadePainel } from '@/api/escolas'
import { listarUnidadesResumo, type UnidadeResumo } from '@/api/sce'
import { Reveal } from '@/components/motion/Reveal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatCard from '@/components/ui/StatCard'
import StatusPill from '@/components/ui/StatusPill'
import UnidadeDetalheModal, { type EquipUnidade, type UnidadeDetalhe } from '@/components/unidades/UnidadeDetalheModal'
import { cieDaEscola } from '@/data/cieEscolas'
import { casarNomeEscola } from '@/utils/escola'

const PAGE_SIZE = 10
type ColunaEquip = keyof EquipUnidade
interface NaoAtribuido { nome: string; total: number }

const zero = (): EquipUnidade => ({ total: 0, disponiveis: 0, manutencao: 0, quebrados: 0, extraviados: 0 })
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function mesclar(unidades: UnidadePainel[], resumo: UnidadeResumo[]) {
  const porNome = new Map<string, UnidadePainel[]>()
  for (const u of unidades) for (const chave of new Set([u.nome, u.grupo])) porNome.set(chave, [...(porNome.get(chave) || []), u])
  const totais = new Map<string, EquipUnidade>()
  const naoAtribuidos: NaoAtribuido[] = []
  for (const r of resumo) {
    const casado = casarNomeEscola(r.nome, [...porNome.keys()])
    const alvos = casado ? porNome.get(casado) : undefined
    if (!alvos) { naoAtribuidos.push({ nome: r.nome, total: r.total }); continue }
    for (const u of alvos) {
      const t = totais.get(u.nome) || zero()
      t.total += r.total; t.disponiveis += r.disponiveis; t.manutencao += r.manutencao; t.quebrados += r.quebrados; t.extraviados += r.extraviados
      totais.set(u.nome, t)
    }
  }
  return {
    linhas: unidades.map((u) => ({ ...u, cie: cieDaEscola(u.nome), equip: totais.get(u.nome) || zero() })) as UnidadeDetalhe[],
    naoAtribuidos: naoAtribuidos.sort((a, b) => b.total - a.total),
  }
}

const rotuloInventario = (s: string) => ROTULO_INVENTARIO[s] || s

export default function UnidadesView() {
  const reduzirMovimento = useReducedMotion()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [itens, setItens] = useState<UnidadeDetalhe[]>([])
  const [naoAtribuidos, setNaoAtribuidos] = useState<NaoAtribuido[]>([])
  const [page, setPage] = useState(1)
  const [busca, setBusca] = useState('')
  const [filtroEquip, setFiltroEquip] = useState<'' | 'com' | 'sem'>('')
  const [filtroTecnico, setFiltroTecnico] = useState('')
  const [filtroInventario, setFiltroInventario] = useState('')
  const [ordem, setOrdem] = useState<{ col: ColunaEquip | null; dir: 'asc' | 'desc' }>({ col: null, dir: 'desc' })
  const [selecionada, setSelecionada] = useState<UnidadeDetalhe | null>(null)

  useEffect(() => {
    Promise.all([listarPainelUnidades(), listarUnidadesResumo().catch(() => [] as UnidadeResumo[])])
      .then(([painel, resumo]) => {
        const r = mesclar(painel, resumo)
        setItens(r.linhas)
        setNaoAtribuidos(r.naoAtribuidos)
      })
      .catch(() => { setItens([]); setErro('Não foi possível carregar as unidades escolares. O serviço pode estar indisponível no momento — tente novamente mais tarde.') })
      .finally(() => setCarregando(false))
  }, [])
  useEffect(() => { setPage(1) }, [busca, filtroEquip, filtroTecnico, filtroInventario])

  const tecnicos = useMemo(() => [...new Set(itens.map((u) => u.tecnico).filter(Boolean))].sort(), [itens])
  const filtradas = useMemo(() => {
    const b = norm(busca.trim())
    const base = itens.filter((u) => {
      if (b && !norm(`${u.nome} ${u.grupo} ${u.irma || ''} ${u.cie || ''}`).includes(b)) return false
      if (filtroEquip === 'com' && u.equip.total === 0) return false
      if (filtroEquip === 'sem' && u.equip.total > 0) return false
      if (filtroTecnico && u.tecnico !== filtroTecnico) return false
      if (filtroInventario && u.inventarioStatus !== filtroInventario) return false
      return true
    })
    if (!ordem.col) return base
    const col = ordem.col
    const sinal = ordem.dir === 'asc' ? 1 : -1
    return [...base].sort((a, b2) => (a.equip[col] - b2.equip[col]) * sinal)
  }, [itens, busca, filtroEquip, filtroTecnico, filtroInventario, ordem])
  const pagina = filtradas.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const totais = {
    unidades: itens.length,
    comEquip: itens.filter((u) => u.equip.total > 0).length,
    equipamentos: itens.reduce((t, u) => t + u.equip.total, 0),
    abertos: itens.reduce((t, u) => t + u.chamadosAbertos, 0),
  }
  const totalNaoAtribuido = naoAtribuidos.reduce((t, n) => t + n.total, 0)
  const temFiltro = !!(busca || filtroEquip || filtroTecnico || filtroInventario)
  const valor = (n: number) => (erro ? '—' : carregando ? '…' : n)

  function alternarOrdem(col: ColunaEquip) {
    setOrdem((o) => (o.col === col ? { col, dir: o.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'desc' }))
    setPage(1)
  }

  function exportarCsv() {
    const cabecalho = ['Unidade Escolar', 'Grupo oficial', 'Escola irmã', 'CIE', 'Técnico', 'Inventário', 'Cadastrou equipamentos', 'Total equip.', 'Disponíveis', 'Manutenção', 'Quebrados', 'Extraviados', 'Usuários ativos', 'Chamados (total)', 'Chamados abertos']
    const linhas = filtradas.map((u) => [u.nome, u.grupo, u.irma || '', u.cie, u.tecnico, rotuloInventario(u.inventarioStatus), u.equip.total > 0 ? 'Sim' : 'Não', u.equip.total, u.equip.disponiveis, u.equip.manutencao, u.equip.quebrados, u.equip.extraviados, u.usuariosAtivos, u.chamadosTotal, u.chamadosAbertos])
    const csv = [cabecalho, ...linhas].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `unidades-escolares-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const Cabecalho = ({ col, rotulo }: { col: ColunaEquip; rotulo: string }) => {
    const ativo = ordem.col === col
    return (
      <th aria-sort={ativo ? (ordem.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-right">
        <button type="button" onClick={() => alternarOrdem(col)} className={`inline-flex min-h-0 items-center gap-1 uppercase tracking-[0.08em] ${ativo ? 'text-accent-text' : 'hover:text-ink'}`}>
          {rotulo}{ativo ? (ordem.dir === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />) : <ChevronDown className="h-3.5 w-3.5 opacity-25" />}
        </button>
      </th>
    )
  }

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><School className="h-3.5 w-3.5" /> Escolas</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Unidades escolares</h1>
            <p className="mt-1 text-sm text-ink-soft">Técnico, inventário, equipamentos, usuários e chamados de cada prédio.</p>
          </div>
          <button type="button" disabled={!filtradas.length} onClick={exportarCsv} className="btn btn-outline"><Download className="h-4 w-4" /> Exportar CSV</button>
        </header>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Unidades" value={valor(totais.unidades)} tone="blue"><School className="h-5 w-5" /></StatCard>
        <StatCard label="Com equipamentos cadastrados" value={valor(totais.comEquip)} tone="green" detail={`${totais.unidades - totais.comEquip} sem cadastro`}><Package className="h-5 w-5" /></StatCard>
        <StatCard label="Equipamentos" value={valor(totais.equipamentos)} tone="purple"><PackageX className="h-5 w-5" /></StatCard>
        <StatCard label="Chamados abertos" value={valor(totais.abertos)} tone="red"><ClipboardList className="h-5 w-5" /></StatCard>
      </div>

      {totalNaoAtribuido > 0 && (
        <div role="status" className="card flex items-start gap-3 border-accent/50 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-accent-text" />
          <div>
            <strong className="block text-ink">{totalNaoAtribuido.toLocaleString('pt-BR')} equipamento(s) no SCE sem unidade correspondente</strong>
            <span className="text-ink-soft">{naoAtribuidos.slice(0, 5).map((n) => `${n.nome} (${n.total})`).join(' · ')}{naoAtribuidos.length > 5 ? ' …' : ''}</span>
          </div>
        </div>
      )}

      {erro && <div role="alert" className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{erro}</div>}

      <div className="card grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <label className="relative block sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar escola, grupo, irmã ou CIE..." aria-label="Buscar unidade" />
        </label>
        <select value={filtroTecnico} onChange={(e) => setFiltroTecnico(e.target.value)} className="input" aria-label="Técnico">
          <option value="">Técnico: todos</option>
          {tecnicos.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filtroInventario} onChange={(e) => setFiltroInventario(e.target.value)} className="input" aria-label="Inventário">
          <option value="">Inventário: todos</option>
          {Object.entries(ROTULO_INVENTARIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filtroEquip} onChange={(e) => setFiltroEquip(e.target.value as '' | 'com' | 'sem')} className="input" aria-label="Equipamentos">
          <option value="">Equipamentos: todas</option>
          <option value="com">Com equipamentos</option>
          <option value="sem">Sem equipamentos</option>
        </select>
        {temFiltro ? <button type="button" onClick={() => { setBusca(''); setFiltroEquip(''); setFiltroTecnico(''); setFiltroInventario('') }} className="btn btn-ghost"><X className="h-4 w-4" /> Limpar</button> : <span className="hidden lg:block" />}
      </div>

      <section className="card overflow-hidden">
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[1080px]">
            <thead>
              <tr>
                <th>Cód.</th><th>Unidade escolar</th><th>CIE</th><th>Técnico</th><th>Inventário</th>
                <Cabecalho col="total" rotulo="Equip." /><Cabecalho col="disponiveis" rotulo="Disp." /><Cabecalho col="manutencao" rotulo="Manut." /><Cabecalho col="quebrados" rotulo="Queb." /><Cabecalho col="extraviados" rotulo="Extr." />
                <th className="text-right">Usuários</th><th className="text-right">Chamados</th>
              </tr>
            </thead>
            <tbody>
              {carregando && Array.from({ length: 6 }).map((_, i) => <tr key={`sk-${i}`}><td colSpan={12}><div className="skeleton h-6" /></td></tr>)}
              {!carregando && pagina.length === 0 && <tr><td colSpan={12} className="py-10 text-center text-ink-faint">{temFiltro ? 'Nenhuma unidade corresponde aos filtros.' : 'Nenhuma unidade cadastrada.'}</td></tr>}
              {!carregando && pagina.map((u, i) => (
                <motion.tr
                  key={u.nome}
                  initial={reduzirMovimento ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.02 }}
                  className="cursor-pointer"
                  tabIndex={0}
                  onClick={() => { if (!window.getSelection()?.toString()) setSelecionada(u) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') setSelecionada(u) }}
                  aria-label={`Ver detalhes de ${u.nome}`}
                >
                  <td className="font-mono text-[12px] text-ink-faint">{String((page - 1) * PAGE_SIZE + i + 1).padStart(3, '0')}</td>
                  <td><strong className="block text-ink">{u.nome}</strong>{u.irma && <span className="text-[11px] text-ink-faint">divide o prédio com {u.irma}</span>}</td>
                  <td className="font-mono text-[12px]">{u.cie || '—'}</td>
                  <td>{u.tecnico || '—'}</td>
                  <td><StatusPill status={rotuloInventario(u.inventarioStatus)} /></td>
                  <td className="text-right font-bold tabular-nums text-ink">{u.equip.total}</td>
                  <td className="text-right tabular-nums text-good">{u.equip.disponiveis}</td>
                  <td className="text-right tabular-nums text-accent-text">{u.equip.manutencao}</td>
                  <td className="text-right tabular-nums text-crit-text">{u.equip.quebrados}</td>
                  <td className="text-right tabular-nums">{u.equip.extraviados}</td>
                  <td className="text-right tabular-nums">{u.usuariosAtivos}</td>
                  <td className="text-right tabular-nums"><span className="font-bold text-ink">{u.chamadosAbertos}</span><span className="text-ink-faint"> / {u.chamadosTotal}</span></td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3"><PaginationBar page={page} pageSize={PAGE_SIZE} total={filtradas.length} onChange={setPage} /></div>
      </section>

      <UnidadeDetalheModal aberto={!!selecionada} unidade={selecionada} fechar={() => setSelecionada(null)} />
    </div>
  )
}
