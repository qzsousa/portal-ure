import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plus, Search, Trash2, Wifi } from 'lucide-react'
import { listarEscolas } from '@/api/usuarios'
import { listarNomesEscolasCisao, listarVisitasWifi, normalizarNomeEscola, removerVisitaWifi, type VisitaWifiApi } from '@/api/wifi'
import DetalheVisitaWifi, { formatarDataVisita, Selo } from '@/components/wifi/DetalheVisitaWifi'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'

const TOTAL_ESCOLAS = 72

type Ordem = 'escola' | 'data' | 'semAp' | 'aps'

interface LinhaEscola {
  id: string
  escola: string
  visitas: number
  data: string
  dataIso: string
  tecnico: string
  salas: number
  rack: string
  aps: number
  on: number
  off: number
  down: number
  semAp: number
  com: number
  parcial: number
  sem: number
}

function chaveEscola(nome: string) {
  return nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
}

function tomRack(r: string): 'ok' | 'warn' | 'bad' | 'info' {
  if (r === 'Adequado') return 'ok'
  if (r === 'Precisa de adequação') return 'warn'
  if (r === 'Inexistente') return 'bad'
  return 'info'
}

const TOM_KPI: Record<string, string> = { ok: 'text-good', info: 'text-blue', warn: 'text-accent-text', bad: 'text-crit-text' }

function agregarPorEscola(visitas: VisitaWifiApi[]): LinhaEscola[] {
  const ultima = new Map<string, { reg: number; r: VisitaWifiApi; nome: string; visitas: number }>()
  for (const r of visitas) {
    const nome = String(r.escola || '').trim()
    if (!nome) continue
    const k = chaveEscola(nome)
    const reg = new Date(r.createdAt).getTime()
    const atual = ultima.get(k)
    const qtd = (atual?.visitas ?? 0) + 1
    if (!atual || reg >= atual.reg) ultima.set(k, { reg, r, nome, visitas: qtd })
    else atual.visitas = qtd
  }
  return [...ultima.values()].map(({ r, nome, visitas: qtd }) => {
    const d = r.dataVisita ? new Date(r.dataVisita) : null
    return {
      id: r.id, escola: nome, visitas: qtd,
      data: d ? d.toLocaleDateString('pt-BR') : '', dataIso: d ? d.toISOString().slice(0, 10) : '',
      tecnico: String(r.tecnico || ''), salas: Number(r.salasTotal) || 0, rack: String(r.rackCond || ''),
      aps: Number(r.totalAps) || 0, on: Number(r.apsOn) || 0, off: Number(r.apsOff) || 0, down: Number(r.apsDown) || 0,
      semAp: Number(r.salasSemAp) || 0, com: Number(r.semApComInfra) || 0, parcial: Number(r.semApParcial) || 0, sem: Number(r.semApSemInfra) || 0,
    }
  })
}

export default function WifiDashboardAdminView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const navigate = useNavigate()
  const [carregando, setCarregando] = useState(true)
  const [visitas, setVisitas] = useState<VisitaWifiApi[]>([])
  const [escolasLista, setEscolasLista] = useState<string[]>([])
  const [escolasCisao, setEscolasCisao] = useState<Set<string>>(new Set())
  const [soMeus, setSoMeus] = useState(false)
  const [atualizado, setAtualizado] = useState('')
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('escola')
  const [aberta, setAberta] = useState<VisitaWifiApi | null>(null)

  useEffect(() => {
    void (async () => {
      setVisitas(await listarVisitasWifi().catch(() => []))
      const [nomes, cisao] = await Promise.all([listarEscolas().catch(() => [] as string[]), listarNomesEscolasCisao()])
      setEscolasCisao(cisao)
      setEscolasLista(nomes.filter((n) => !cisao.has(normalizarNomeEscola(n))))
      setAtualizado(new Date().toLocaleString('pt-BR'))
      setCarregando(false)
    })()
  }, [])

  const isAdmin = auth.user?.nivel === 'ADMIN'
  const meuNome = String(auth.user?.nome || '').trim()
  const ehMeu = (tecnico: string) => !!meuNome && String(tecnico || '').trim() === meuNome

  const linhas = useMemo(() => agregarPorEscola(visitas), [visitas])

  const visitadas = linhas.filter((e) => !escolasCisao.has(normalizarNomeEscola(e.escola))).length
  const faltam = Math.max(0, TOTAL_ESCOLAS - visitadas)
  const pct = Math.min(100, (visitadas / TOTAL_ESCOLAS) * 100)
  const pendentes = useMemo(() => {
    const feitas = new Set(linhas.map((e) => chaveEscola(e.escola)))
    return escolasLista.filter((nome) => !feitas.has(chaveEscola(nome)))
  }, [linhas, escolasLista])

  const soma = (c: keyof LinhaEscola) => linhas.reduce((t, e) => t + (Number(e[c]) || 0), 0)
  const fmt = (n: number) => n.toLocaleString('pt-BR')
  const kpis = [
    { t: 'Escolas visitadas', v: `${visitadas} / ${TOTAL_ESCOLAS}`, s: `${pct.toFixed(1)}% concluído`, c: 'ok' },
    { t: 'Total de salas', v: fmt(soma('salas')), s: 'nas escolas visitadas', c: 'info' },
    { t: 'Salas sem AP', v: fmt(soma('semAp')), s: 'precisam de atenção', c: 'warn' },
    { t: 'Com ponto de rede pronto', v: fmt(soma('com')), s: 'só falta instalar o AP', c: 'ok' },
    { t: 'Infra parcial', v: fmt(soma('parcial')), s: 'canaleta/cabo incompleto', c: 'warn' },
    { t: 'Sem nenhuma infra', v: fmt(soma('sem')), s: 'requer obra completa', c: 'bad' },
    { t: 'APs instalados', v: fmt(soma('aps')), s: 'total registrado', c: 'info' },
    { t: 'APs ON / OFF / DOWN', v: `${soma('on')} / ${soma('off')} / ${soma('down')}`, s: 'funcionando / desligado / fora', c: 'ok' },
  ]

  const filtradas = useMemo(() => {
    const b = busca.toLowerCase()
    const base = soMeus ? agregarPorEscola(visitas.filter((v) => ehMeu(v.tecnico))) : linhas
    const lista = b ? base.filter((e) => `${e.escola} ${e.tecnico}`.toLowerCase().includes(b)) : [...base]
    if (ordem === 'escola') lista.sort((a, b2) => a.escola.localeCompare(b2.escola))
    else if (ordem === 'data') lista.sort((a, b2) => (b2.dataIso || '').localeCompare(a.dataIso || ''))
    else if (ordem === 'semAp') lista.sort((a, b2) => b2.semAp - a.semAp)
    else lista.sort((a, b2) => b2.aps - a.aps)
    return lista
  }, [linhas, visitas, soMeus, meuNome, busca, ordem])

  const historico = useMemo(() => {
    if (!aberta) return []
    const k = chaveEscola(aberta.escola)
    return visitas.filter((v) => chaveEscola(v.escola) === k).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [visitas, aberta])

  async function remover(id: string) {
    if (!window.confirm('Remover esta visita? Esta ação não pode ser desfeita.')) return
    try {
      await removerVisitaWifi(id)
      ui.success('Visita removida.')
      setAberta(null)
      setVisitas(await listarVisitasWifi())
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível remover a visita.'))
    }
  }

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><Wifi className="h-3.5 w-3.5" /> Access Points</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Painel de APs</h1>
            <p className="mt-1 text-sm text-ink-soft">{atualizado ? `Atualizado em ${atualizado}` : 'Carregando dados do painel…'}</p>
          </div>
          <button type="button" onClick={() => navigate('/wifi')} className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Novo levantamento</button>
        </header>
      </Reveal>

      {carregando ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-24" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map((k, i) => (
              <motion.div key={k.t} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card p-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{k.t}</h3>
                <div className={`mt-1 text-2xl font-extrabold tabular-nums ${TOM_KPI[k.c]}`}>{k.v}</div>
                <div className="text-xs text-ink-soft">{k.s}</div>
              </motion.div>
            ))}
          </div>

          <section className="card space-y-3 p-5">
            <h2 className="font-bold text-ink">Progresso das visitas</h2>
            <div className="h-3 overflow-hidden rounded-full bg-[var(--campo-bg)]" role="progressbar" aria-label="Escolas visitadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
              <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #22C55E, #F5B921)' }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-soft">
              <span><b className="text-ink">{pct.toFixed(1)}%</b> das escolas visitadas</span>
              <span><b className="text-ink">{visitadas}</b> de <b className="text-ink">{TOTAL_ESCOLAS}</b> • faltam <b className="text-ink">{faltam}</b></span>
            </div>
            {pendentes.length ? (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-ink-faint">Escolas ainda não visitadas:</p>
                <div className="flex flex-wrap gap-1">{pendentes.map((p) => <span key={p} className="rounded-full bg-[var(--campo-bg)] px-2 py-0.5 text-[11px] text-ink-soft">{p}</span>)}</div>
              </div>
            ) : <p className="text-sm font-semibold text-good">Todas as escolas foram visitadas!</p>}
          </section>

          <section className="card overflow-hidden">
            <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-bold text-ink">Detalhamento por escola</h2>
              <div className="flex flex-wrap gap-2">
                <label className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                  <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-9" placeholder="Buscar escola, técnico…" aria-label="Buscar escola ou técnico" />
                </label>
                <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className="input w-auto" aria-label="Ordenar por">
                  <option value="escola">Ordem alfabética</option>
                  <option value="data">Data da visita</option>
                  <option value="semAp">Mais salas sem AP</option>
                  <option value="aps">Mais APs</option>
                </select>
                {!isAdmin && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
                    <input type="checkbox" checked={soMeus} onChange={(e) => setSoMeus(e.target.checked)} />
                    Só os meus levantamentos
                  </label>
                )}
              </div>
            </div>
            <div className="thin-scrollbar overflow-x-auto">
              <table className="data-table min-w-[1100px]">
                <thead>
                  <tr>
                    <th>Escola</th><th>Data</th><th>Técnico</th><th>Salas</th><th>Sem AP</th><th>Com infra</th><th>Parcial</th><th>Sem infra</th>
                    <th>APs</th><th>ON</th><th>OFF</th><th>DOWN</th><th>Rack</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradas.length === 0 && <tr><td colSpan={13} className="py-8 text-center text-ink-faint">Nenhum registro.</td></tr>}
                  {filtradas.map((e) => (
                    <tr key={e.id} className="cursor-pointer" onClick={() => setAberta(visitas.find((v) => v.id === e.id) ?? null)}>
                      <td><b className="text-ink">{e.escola}</b>{e.visitas > 1 && <span className="ml-1.5"><Selo tom="info">{e.visitas} visitas</Selo></span>}</td>
                      <td>{e.data}</td>
                      <td>{e.tecnico}{ehMeu(e.tecnico) && <span className="ml-1.5"><Selo tom="ok">você</Selo></span>}</td>
                      <td className="tabular-nums">{e.salas}</td>
                      <td className="tabular-nums">{e.semAp}</td>
                      <td className="tabular-nums">{e.com}</td>
                      <td className="tabular-nums">{e.parcial}</td>
                      <td className="tabular-nums">{e.sem}</td>
                      <td className="tabular-nums">{e.aps}</td>
                      <td><Selo tom="ok">{e.on}</Selo></td>
                      <td><Selo tom="warn">{e.off}</Selo></td>
                      <td><Selo tom="bad">{e.down}</Selo></td>
                      <td>{e.rack ? <Selo tom={tomRack(e.rack)}>{e.rack}</Selo> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <BaseModal
        titulo={aberta?.escola || 'Detalhes'}
        aberto={!!aberta}
        fechar={() => setAberta(null)}
        largura="max-w-2xl"
        footer={aberta && (
          <div className="flex flex-wrap justify-end gap-2">
            {isAdmin && <button type="button" onClick={() => void remover(aberta.id)} className="btn border-crit/40 bg-crit-soft text-crit-text"><Trash2 className="h-4 w-4" /> Remover visita</button>}
            {!ehMeu(aberta.tecnico) && aberta.id === historico[0]?.id && <button type="button" onClick={() => navigate(`/wifi?atualizar=${aberta.id}`)} className="btn btn-primary">Atualizar levantamento</button>}
            {(isAdmin || ehMeu(aberta.tecnico)) && <button type="button" onClick={() => navigate(`/wifi?id=${aberta.id}`)} className="btn btn-primary">Editar levantamento</button>}
          </div>
        )}
      >
        {aberta && historico.length > 1 && (
          <section className="mb-5">
            <h3 className="mb-2 text-sm font-bold text-ink">Levantamentos desta escola ({historico.length})</h3>
            <div className="flex flex-wrap gap-2">
              {historico.map((h, i) => (
                <button key={h.id} type="button" aria-pressed={h.id === aberta.id} onClick={() => setAberta(h)} className={`rounded-xl border p-2.5 text-left text-xs text-ink-soft ${h.id === aberta.id ? 'border-blue bg-blue-soft' : 'border-[var(--card-borda)]'}`}>
                  <strong className="block text-ink">{formatarDataVisita(h.dataVisita)}</strong>
                  {h.tecnico}{i === 0 ? ' · mais recente' : ''}
                </button>
              ))}
            </div>
          </section>
        )}
        {aberta && <DetalheVisitaWifi visita={aberta} />}
      </BaseModal>
    </div>
  )
}
