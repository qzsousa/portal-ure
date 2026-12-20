import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CheckCircle2, CircleDashed, ClipboardCheck, ClipboardList, MapPin, Search, Wrench, X } from 'lucide-react'
import { lancarInventario, listarInventarioMapa, type InventarioMapa, type InventarioStatus } from '@/api/escolas'
import { Reveal } from '@/components/motion/Reveal'
import StatCard from '@/components/ui/StatCard'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'

type Grupo = 'realizado' | 'atendimento' | 'nao'

const GRUPO: Record<InventarioStatus, Grupo> = {
  CONCLUIDO: 'realizado',
  EM_ANDAMENTO: 'atendimento',
  NAO_REALIZADO: 'nao',
  NAO_INFORMADO: 'nao',
}

const ROTULO_GRUPO: Record<Grupo, string> = { realizado: 'Realizado', atendimento: 'Em atendimento', nao: 'Não realizado' }
const COR_GRUPO: Record<Grupo, string> = { realizado: '#16a34a', atendimento: '#2563eb', nao: '#dc2626' }
const PILULA_GRUPO: Record<Grupo, string> = {
  realizado: 'bg-green-soft text-green',
  atendimento: 'bg-blue-soft text-blue',
  nao: 'bg-red-soft text-red',
}

const OPCOES_STATUS: { valor: InventarioStatus; rotulo: string }[] = [
  { valor: 'NAO_REALIZADO', rotulo: 'Não realizado' },
  { valor: 'EM_ANDAMENTO', rotulo: 'Em atendimento' },
  { valor: 'CONCLUIDO', rotulo: 'Realizado' },
]

const grupoDe = (i: InventarioMapa): Grupo => GRUPO[i.status] ?? 'nao'
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function hoje(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function fmtData(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

interface Form {
  escolaId: string
  tecnico: string
  chamadoProtocolo: string
  realizadoEm: string
  status: InventarioStatus
}

export default function InventarioTecnicosView() {
  const nomeUsuario = useAuthStore((s) => s.user?.nome ?? '')
  const ui = useUiStore()
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [itens, setItens] = useState<InventarioMapa[]>([])
  const [busca, setBusca] = useState('')
  const [filtroGrupo, setFiltroGrupo] = useState<'' | Grupo>('')
  const [salvando, setSalvando] = useState(false)
  const [form, setForm] = useState<Form>({ escolaId: '', tecnico: nomeUsuario, chamadoProtocolo: '', realizadoEm: hoje(), status: 'CONCLUIDO' })
  const formRef = useRef<HTMLFormElement>(null)
  const mapaEl = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      setItens(await listarInventarioMapa())
    } catch {
      setItens([])
      setErro('Não foi possível carregar o inventário das escolas. Tente novamente mais tarde.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { setForm((f) => (f.tecnico ? f : { ...f, tecnico: nomeUsuario })) }, [nomeUsuario])

  const totais = useMemo(() => {
    const t = { realizado: 0, atendimento: 0, nao: 0 }
    for (const i of itens) t[grupoDe(i)]++
    return t
  }, [itens])

  const filtradas = useMemo(() => {
    const q = norm(busca.trim())
    return itens.filter((i) => {
      if (filtroGrupo && grupoDe(i) !== filtroGrupo) return false
      return !q || norm(`${i.escola} ${i.tecnico || ''} ${i.tecnicoEscola || ''} ${i.chamadoProtocolo || ''}`).includes(q)
    })
  }, [itens, busca, filtroGrupo])

  const tecnicosSugeridos = useMemo(() => {
    const s = new Set<string>()
    for (const i of itens) { if (i.tecnico) s.add(i.tecnico); if (i.tecnicoEscola) s.add(i.tecnicoEscola) }
    return [...s].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [itens])

  const semCoordenada = itens.filter((i) => i.latitude == null || i.longitude == null).length

  useEffect(() => {
    if (!mapaEl.current || mapa.current) return
    const m = L.map(mapaEl.current, { scrollWheelZoom: false }).setView([-23.54, -46.45], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(m)
    camada.current = L.layerGroup().addTo(m)
    mapa.current = m
    return () => { m.remove(); mapa.current = null; camada.current = null }
  }, [])

  useEffect(() => {
    const m = mapa.current
    const c = camada.current
    if (!m || !c) return
    c.clearLayers()
    const pontos: L.LatLngExpression[] = []
    for (const i of filtradas) {
      if (i.latitude == null || i.longitude == null) continue
      const g = grupoDe(i)
      L.circleMarker([i.latitude, i.longitude], { radius: 8, color: '#ffffff', weight: 2, fillColor: COR_GRUPO[g], fillOpacity: 0.95 })
        .bindTooltip(escapar(i.escola))
        .bindPopup(
          `<strong>${escapar(i.escola)}</strong><br>${ROTULO_GRUPO[g]}<br>` +
            (i.tecnico ? `Técnico: ${escapar(i.tecnico)}<br>` : '') +
            (i.chamadoProtocolo ? `Chamado: ${escapar(i.chamadoProtocolo)}<br>` : '') +
            (i.realizadoEm ? `Data: ${fmtData(i.realizadoEm)}<br>` : '') +
            `<a href="https://www.google.com/maps/search/?api=1&query=${i.latitude},${i.longitude}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a>`,
        )
        .addTo(c)
      pontos.push([i.latitude, i.longitude])
    }
    if (pontos.length) m.fitBounds(L.latLngBounds(pontos), { padding: [24, 24], maxZoom: 15 })
  }, [filtradas])

  function selecionar(i: InventarioMapa) {
    setForm({
      escolaId: i.escolaId,
      tecnico: i.tecnico || nomeUsuario,
      chamadoProtocolo: i.chamadoProtocolo || '',
      realizadoEm: i.realizadoEm ? i.realizadoEm.slice(0, 10) : hoje(),
      status: i.status === 'NAO_INFORMADO' ? 'CONCLUIDO' : i.status,
    })
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!form.escolaId) return ui.error('Escolha a escola.')
    if (!form.tecnico.trim()) return ui.error('Informe o técnico que realizou o inventário.')
    setSalvando(true)
    try {
      await lancarInventario(form.escolaId, {
        status: form.status,
        tecnico: form.tecnico.trim(),
        chamadoProtocolo: form.chamadoProtocolo.trim() || null,
        realizadoEm: form.realizadoEm || null,
      })
      ui.success('Inventário registrado.')
      setForm((f) => ({ ...f, escolaId: '', chamadoProtocolo: '' }))
      await carregar()
    } catch (err) {
      ui.error(apiError(err, 'Não foi possível registrar o inventário.'))
    } finally {
      setSalvando(false)
    }
  }

  const valor = (n: number) => (erro ? '—' : carregando ? '…' : n)
  const campo = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header>
          <span className="eyebrow"><ClipboardCheck className="h-3.5 w-3.5" /> Escolas</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Inventário</h1>
          <p className="mt-1 text-sm text-ink-soft">Registro do inventário feito pelos técnicos em cada escola e o mapa do andamento.</p>
        </header>
      </Reveal>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Realizado" value={valor(totais.realizado)} tone="green"><CheckCircle2 className="h-5 w-5" /></StatCard>
        <StatCard label="Em atendimento" value={valor(totais.atendimento)} tone="blue"><Wrench className="h-5 w-5" /></StatCard>
        <StatCard label="Não realizado" value={valor(totais.nao)} tone="red"><CircleDashed className="h-5 w-5" /></StatCard>
      </div>

      <form ref={formRef} onSubmit={(e) => void salvar(e)} className="card scroll-mt-24 space-y-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-ink"><ClipboardList className="h-4 w-4" /> Registrar inventário</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1.4fr_1fr_1fr_1fr]">
          <div className="field">
            <label htmlFor="inv-escola">Escola</label>
            <select id="inv-escola" required value={form.escolaId} onChange={(e) => campo('escolaId', e.target.value)} className="input">
              <option value="" disabled>Selecione a escola</option>
              {itens.map((i) => <option key={i.escolaId} value={i.escolaId}>{i.escola}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="inv-tecnico">Técnico que realizou</label>
            <input id="inv-tecnico" required maxLength={120} list="inv-tecnicos" value={form.tecnico} onChange={(e) => campo('tecnico', e.target.value)} className="input" />
            <datalist id="inv-tecnicos">{tecnicosSugeridos.map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          <div className="field">
            <label htmlFor="inv-chamado">Nº do chamado</label>
            <input id="inv-chamado" maxLength={40} placeholder="Opcional" value={form.chamadoProtocolo} onChange={(e) => campo('chamadoProtocolo', e.target.value)} className="input" />
          </div>
          <div className="field">
            <label htmlFor="inv-data">Data</label>
            <input id="inv-data" type="date" value={form.realizadoEm} onChange={(e) => campo('realizadoEm', e.target.value)} className="input" />
          </div>
          <div className="field">
            <label htmlFor="inv-status">Status</label>
            <select id="inv-status" value={form.status} onChange={(e) => campo('status', e.target.value as InventarioStatus)} className="input">
              {OPCOES_STATUS.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={salvando || carregando} className="btn btn-primary">{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>

      <section className="card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink"><MapPin className="h-4 w-4" /> Mapa do inventário</h2>
          <div className="flex flex-wrap gap-4 text-xs text-ink-soft">
            {(Object.keys(ROTULO_GRUPO) as Grupo[]).map((g) => (
              <span key={g} className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COR_GRUPO[g] }} />{ROTULO_GRUPO[g]}</span>
            ))}
          </div>
        </div>
        <div ref={mapaEl} role="region" aria-label="Mapa das escolas por status do inventário" className="relative z-0 h-[320px] overflow-hidden rounded-2xl sm:h-[440px]" />
        {!carregando && semCoordenada > 0 && <p className="text-xs text-ink-faint">{semCoordenada} escola(s) sem coordenada cadastrada não aparecem no mapa.</p>}
      </section>

      {erro && <div role="alert" className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{erro}</div>}

      <div className="card grid gap-2 p-3 sm:grid-cols-[2fr_1fr_auto]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar escola, técnico ou chamado..." aria-label="Buscar" />
        </label>
        <select value={filtroGrupo} onChange={(e) => setFiltroGrupo(e.target.value as '' | Grupo)} className="input" aria-label="Filtrar por status">
          <option value="">Status: todos</option>
          {(Object.keys(ROTULO_GRUPO) as Grupo[]).map((g) => <option key={g} value={g}>{ROTULO_GRUPO[g]}</option>)}
        </select>
        {busca || filtroGrupo ? <button type="button" onClick={() => { setBusca(''); setFiltroGrupo('') }} className="btn btn-ghost"><X className="h-4 w-4" /> Limpar</button> : <span className="hidden sm:block" />}
      </div>

      <section className="card overflow-hidden">
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr><th>Escola</th><th>Status</th><th>Técnico</th><th>Chamado</th><th>Data</th><th /></tr>
            </thead>
            <tbody>
              {carregando && Array.from({ length: 6 }).map((_, i) => <tr key={`sk-${i}`}><td colSpan={6}><div className="skeleton h-6" /></td></tr>)}
              {!carregando && filtradas.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-ink-faint">Nenhuma escola encontrada.</td></tr>}
              {!carregando && filtradas.map((i) => {
                const g = grupoDe(i)
                return (
                  <tr key={i.escolaId}>
                    <td><strong className="text-ink">{i.escola}</strong></td>
                    <td><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${PILULA_GRUPO[g]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{ROTULO_GRUPO[g]}</span></td>
                    <td>{i.tecnico || '—'}</td>
                    <td className="whitespace-nowrap font-mono text-[12px]">{i.chamadoProtocolo || '—'}</td>
                    <td className="whitespace-nowrap">{fmtData(i.realizadoEm)}</td>
                    <td className="text-right"><button type="button" onClick={() => selecionar(i)} className="btn btn-outline min-h-0 px-3 py-1.5 text-xs">Lançar</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
