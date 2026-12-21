import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Plus, Save, Trash2, Wifi } from 'lucide-react'
import { chamadosApi } from '@/api/http'
import { atualizarLevantamento, listarEscolasLevantamento, listarVisitasWifi, obterVisitaWifi, salvarLevantamento } from '@/api/wifi'
import { Reveal } from '@/components/motion/Reveal'
import { LINKS_INTERNET } from '@/data/linksInternetData'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const FALTAS = ['Cabo de rede', 'Canaleta / eletroduto', 'Ponto elétrico', 'Porta no switch / rack', 'Ponto de rede (tomada)', 'Suporte / fixação']
const TIPOS_AMBIENTE = ['Sala de aula', 'Sala de informática', 'Biblioteca / sala de leitura', 'Laboratório', 'Secretaria', 'Direção', 'Sala dos professores', 'Coordenação', 'Refeitório', 'Quadra / pátio', 'Corredor', 'Auditório', 'Sala de recursos', 'Outro']
const CHAVE_RASCUNHO = 'infra_wifi_rascunho_v2'

const STATUS_AP = [
  { valor: 'ON', titulo: 'ON', sub: 'Funcionando' },
  { valor: 'OFF', titulo: 'OFF', sub: 'Desligado' },
  { valor: 'DOWN', titulo: 'DOWN', sub: 'Fora do ar' },
]
const INFRAS = [
  { valor: 'SIM', titulo: 'Ponto de rede pronto', sub: 'só falta instalar o AP' },
  { valor: 'PARCIAL', titulo: 'Infra parcial', sub: 'canaleta ou cabo incompleto' },
  { valor: 'NAO', titulo: 'Sem infra', sub: 'nada instalado' },
]

interface Visita { escola: string; tecnico: string; data: string; cie: string; salasTotal: string; rackCond: string; obs: string; lat: string; lng: string }
interface ApItem { id: number; numero: string; local: string; bloco: string; status: string; obs: string }
interface SalaItem { id: number; sala: string; tipo: string; bloco: string; infra: string; falta: string[]; obs: string }
interface Rascunho { visita: Partial<Visita>; aps: Partial<ApItem>[]; semAp: Partial<SalaItem>[] }

let sequencia = 0

function hoje() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function normalizarNome(s: string) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
}

function novoAp(d: Partial<ApItem> = {}): ApItem {
  return { id: ++sequencia, numero: d.numero ?? '', local: d.local ?? '', bloco: d.bloco ?? '', status: d.status ?? '', obs: d.obs ?? '' }
}

function novaSala(d: Partial<SalaItem> = {}): SalaItem {
  return { id: ++sequencia, sala: d.sala ?? '', tipo: d.tipo ?? '', bloco: d.bloco ?? '', infra: d.infra ?? '', falta: d.falta ? [...d.falta] : [], obs: d.obs ?? '' }
}

function Segmentado({ nome, opcoes, valor, mudar, erro }: { nome: string; opcoes: Array<{ valor: string; titulo: string; sub?: string }>; valor: string; mudar: (v: string) => void; erro?: boolean }) {
  return (
    <div role="radiogroup" aria-label={nome} className={`grid grid-cols-3 gap-1 rounded-2xl border p-1 ${erro ? 'border-crit/60' : 'border-[var(--card-borda)]'} bg-[var(--campo-bg)]`}>
      {opcoes.map((o) => {
        const ativo = valor === o.valor
        return (
          <button key={o.valor} type="button" role="radio" aria-checked={ativo} onClick={() => mudar(o.valor)} className={`min-h-12 rounded-xl px-2 py-1.5 text-center text-xs font-bold leading-tight transition-colors ${ativo ? 'bg-accent text-[#081A33] shadow' : 'text-ink-soft hover:text-ink'}`}>
            {o.titulo}
            {o.sub && <small className="block text-[10.5px] font-medium opacity-80">{o.sub}</small>}
          </button>
        )
      })}
    </div>
  )
}

function Campo({ rotulo, obrigatorio, erro, cheio, children }: { rotulo: string; obrigatorio?: boolean; erro?: string; cheio?: boolean; children: React.ReactNode }) {
  return (
    <label className={`field ${cheio ? 'sm:col-span-2' : ''}`}>
      <span className="text-[13px] font-semibold text-ink-soft">{rotulo}{obrigatorio && <span className="text-crit"> *</span>}</span>
      {children}
      {erro && <span className="text-xs font-semibold text-crit-text">{erro}</span>}
    </label>
  )
}

export default function WifiLevantamentoView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editId = params.get('id')
  const modoEdicao = !!editId
  const baseId = editId ? null : params.get('atualizar')
  const modoAtualizacao = !!baseId
  const semRascunho = modoEdicao || modoAtualizacao
  const visitaVazia = (): Visita => ({ escola: '', tecnico: auth.user?.nome || '', data: hoje(), cie: '', salasTotal: '', rackCond: '', obs: '', lat: '', lng: '' })

  const [carregandoEdicao, setCarregandoEdicao] = useState(semRascunho)
  const [tecnicoBase, setTecnicoBase] = useState('')
  const [escolas, setEscolas] = useState<string[]>([])
  const [escolasCompletas, setEscolasCompletas] = useState<Array<{ nome?: string; latitude?: number | null; longitude?: number | null }>>([])
  const [coordenadas, setCoordenadas] = useState<{ lat: number; lng: number } | null>(null)
  const [visita, setVisita] = useState<Visita>(visitaVazia)
  const [aps, setAps] = useState<ApItem[]>([])
  const [salas, setSalas] = useState<SalaItem[]>([])
  const [erros, setErros] = useState<Record<string, boolean>>({})
  const [errosAp, setErrosAp] = useState<Record<number, Record<string, boolean>>>({})
  const [errosSala, setErrosSala] = useState<Record<number, Record<string, boolean>>>({})
  const [salvando, setSalvando] = useState(false)
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [loteSalas, setLoteSalas] = useState('')
  const [loteInfra, setLoteInfra] = useState('NAO')
  const coletarRef = useRef<() => Rascunho>(() => ({ visita: {}, aps: [], semAp: [] }))

  function coletar(): Rascunho {
    return {
      visita: { ...visita },
      aps: aps.map(({ numero, local, bloco, status, obs }) => ({ numero, local, bloco, status, obs })),
      semAp: salas.map(({ sala, tipo, bloco, infra, falta, obs }) => ({ sala, tipo, bloco, infra, falta: infra === 'SIM' ? [] : [...falta], obs })),
    }
  }
  coletarRef.current = coletar

  function gravarRascunho() {
    if (semRascunho) return
    try {
      const p = coletarRef.current()
      if (p.visita.escola || p.aps.length || p.semAp.length) localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(p))
    } catch {
      return
    }
  }

  useEffect(() => {
    if (semRascunho) return
    const t = setTimeout(gravarRascunho, 400)
    return () => clearTimeout(t)
  }, [visita, aps, salas])

  useEffect(() => {
    const aoSair = () => gravarRascunho()
    const aoOcultar = () => { if (document.visibilityState === 'hidden') gravarRascunho() }
    window.addEventListener('beforeunload', aoSair)
    document.addEventListener('visibilitychange', aoOcultar)
    return () => {
      window.removeEventListener('beforeunload', aoSair)
      document.removeEventListener('visibilitychange', aoOcultar)
    }
  }, [semRascunho])

  function aplicarDadosEscola(nome: string, lista = escolasCompletas) {
    const n = normalizarNome(nome)
    const achada = lista.find((e) => normalizarNome(String(e.nome || '')) === n)
    if (achada && (achada.latitude != null || achada.longitude != null)) {
      setCoordenadas({ lat: Number(achada.latitude), lng: Number(achada.longitude) })
      setVisita((v) => ({ ...v, lat: Number(achada.latitude).toFixed(6), lng: Number(achada.longitude).toFixed(6) }))
    } else {
      setCoordenadas(null)
    }
    const link = LINKS_INTERNET.find((l) => normalizarNome(String(l.escola || '')) === n)
      ?? LINKS_INTERNET.find((l) => { const e = normalizarNome(String(l.escola || '')); return !!n && (e.includes(n) || n.includes(e)) })
    if (link?.cie) setVisita((v) => ({ ...v, cie: String(link.cie) }))
  }

  useEffect(() => {
    let vivo = true
    void (async () => {
      const nomes = await listarEscolasLevantamento().catch(() => [] as string[])
      const completas = await chamadosApi.get('/escolas').then((r) => (Array.isArray(r.data) ? r.data : []), () => [])
      if (!vivo) return
      setEscolas(nomes)
      setEscolasCompletas(completas)
      if (editId || baseId) {
        try {
          const v = editId ? await obterVisitaWifi(editId) : (await listarVisitasWifi()).find((x) => x.id === baseId)
          if (!vivo) return
          if (!v) throw new Error('Levantamento não encontrado.')
          setTecnicoBase(v.tecnico || 'outro técnico')
          setVisita({
            escola: v.escola || '', tecnico: (editId ? v.tecnico : '') || auth.user?.nome || '', data: editId && v.dataVisita ? String(v.dataVisita).slice(0, 10) : hoje(),
            cie: v.cie || '', salasTotal: v.salasTotal != null ? String(v.salasTotal) : '', rackCond: v.rackCond || '', obs: v.obs || '',
            lat: v.latitude != null ? Number(v.latitude).toFixed(6) : '', lng: v.longitude != null ? Number(v.longitude).toFixed(6) : '',
          })
          setAps((v.aps || []).map(({ id: _id, ...a }) => novoAp({ ...a, bloco: a.bloco ?? '', obs: a.obs ?? '' })))
          setSalas((v.salasSem || []).map(({ id: _id, ...s }) => novaSala({ ...s, tipo: s.tipo ?? '', bloco: s.bloco ?? '', obs: s.obs ?? '' })))
          aplicarDadosEscola(v.escola || '', completas)
        } catch (e) {
          const err = e as { response?: { data?: { message?: string } }; message?: string }
          ui.error(err?.response?.data?.message || err?.message || 'Não foi possível carregar o levantamento.')
          navigate('/wifi', { replace: true })
        } finally {
          if (vivo) setCarregandoEdicao(false)
        }
      } else {
        try {
          const bruto = localStorage.getItem(CHAVE_RASCUNHO)
          if (bruto) setRascunho(JSON.parse(bruto) as Rascunho)
        } catch {
          setRascunho(null)
        }
      }
    })()
    return () => { vivo = false }
  }, [editId, baseId])

  function restaurarRascunho() {
    if (!rascunho) return
    setVisita((v) => ({ ...v, ...Object.fromEntries(Object.entries(rascunho.visita || {}).filter(([k]) => k in v)) }))
    setAps((rascunho.aps || []).map((a) => novoAp(a)))
    setSalas((rascunho.semAp || []).map((s) => novaSala(s)))
    setRascunho(null)
  }

  function descartarRascunho() {
    try { localStorage.removeItem(CHAVE_RASCUNHO) } catch { setRascunho(null) }
    setRascunho(null)
  }

  const alterarAp = (id: number, parcial: Partial<ApItem>) => setAps((l) => l.map((a) => (a.id === id ? { ...a, ...parcial } : a)))
  const alterarSala = (id: number, parcial: Partial<SalaItem>) => setSalas((l) => l.map((s) => (s.id === id ? { ...s, ...parcial } : s)))

  function removerAp(a: ApItem) {
    if ((a.numero || a.local || a.bloco || a.obs) && !window.confirm('Remover este item?')) return
    setAps((l) => l.filter((x) => x.id !== a.id))
  }

  function removerSala(s: SalaItem) {
    if ((s.sala || s.bloco || s.obs) && !window.confirm('Remover este item?')) return
    setSalas((l) => l.filter((x) => x.id !== s.id))
  }

  function adicionarLote() {
    const linhas = loteSalas.split('\n').map((s) => s.trim()).filter(Boolean)
    if (!linhas.length) { ui.error('Digite pelo menos uma sala.'); return }
    setSalas((l) => [...l, ...linhas.map((sala) => novaSala({ sala, infra: loteInfra }))])
    setLoteSalas('')
    ui.success(`${linhas.length} sala(s) adicionada(s).`)
  }

  function validar(): boolean {
    const e: Record<string, boolean> = {}
    if (!visita.escola.trim()) e.escola = true
    if (!visita.tecnico.trim()) e.tecnico = true
    if (!visita.data.trim()) e.data = true
    if (String(visita.salasTotal).trim() === '') e.salasTotal = true
    const eAp: Record<number, Record<string, boolean>> = {}
    const vistos = new Set<string>()
    for (const ap of aps) {
      const x: Record<string, boolean> = {}
      if (!ap.numero.trim()) x.numero = true
      if (!ap.local.trim()) x.local = true
      if (!ap.status) x.status = true
      const k = ap.numero.trim().toLowerCase()
      if (k) { if (vistos.has(k)) x.duplicado = true; vistos.add(k) }
      if (Object.keys(x).length) eAp[ap.id] = x
    }
    const eSala: Record<number, Record<string, boolean>> = {}
    for (const s of salas) {
      const x: Record<string, boolean> = {}
      if (!s.sala.trim()) x.sala = true
      if (!s.infra) x.infra = true
      if (Object.keys(x).length) eSala[s.id] = x
    }
    setErros(e)
    setErrosAp(eAp)
    setErrosSala(eSala)
    const ok = !Object.keys(e).length && !Object.keys(eAp).length && !Object.keys(eSala).length
    if (!ok) ui.error('Falta preencher campos obrigatórios (marcados em vermelho).')
    return ok
  }

  async function salvar() {
    if (salvando || !validar()) return
    const p = coletar()
    if (!p.aps.length && !p.semAp.length && !window.confirm('Nenhum AP nem sala sem AP foi registrado. Salvar assim mesmo?')) return
    setSalvando(true)
    try {
      if (editId) {
        const r = await atualizarLevantamento(editId, p)
        ui.success(`Levantamento atualizado — ${r.escola}`)
        navigate('/wifi-admin')
      } else {
        const r = await salvarLevantamento(p)
        if (modoAtualizacao) {
          ui.success(`Levantamento atualizado — ${r.escola}`)
          navigate('/wifi-admin')
          return
        }
        try { localStorage.removeItem(CHAVE_RASCUNHO) } catch { setRascunho(null) }
        ui.success(`Levantamento salvo — ${r.escola} (protocolo ${r.id})`)
        setVisita(visitaVazia())
        setAps([])
        setSalas([])
        setErros({})
        setErrosAp({})
        setErrosSala({})
        setCoordenadas(null)
      }
    } catch (e) {
      const err = e as { response?: { data?: { message?: string } }; message?: string }
      ui.error(err?.response?.data?.message || err?.message || 'Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  const classeErro = (erro?: boolean) => `input ${erro ? '!border-crit' : ''}`

  if (carregandoEdicao) {
    return <div className="card flex items-center justify-center gap-2 p-10 text-ink-soft"><Loader2 className="h-5 w-5 animate-spin" /> Carregando levantamento…</div>
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-40">
      <Reveal>
        <header>
          <span className="eyebrow"><Wifi className="h-3.5 w-3.5" /> Access Points</span>
          <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">{modoEdicao ? 'Editar levantamento' : modoAtualizacao ? 'Atualizar levantamento' : 'Levantamento de Access Points'}</h1>
          <p className="mt-1 text-sm text-ink-soft">{modoEdicao ? 'Altere os dados e salve para atualizar o levantamento.' : modoAtualizacao ? `Altere só o que mudou desde o levantamento de ${tecnicoBase}. Ao salvar, um novo levantamento é criado no seu nome e o anterior continua guardado.` : 'Preencha durante a visita. Ao salvar, tudo vai direto para o banco.'}</p>
        </header>
      </Reveal>

      {rascunho && (
        <div role="status" className="card flex flex-wrap items-center justify-between gap-3 border-accent/50 p-4 text-sm">
          <span className="text-ink">Há um rascunho não enviado neste aparelho.</span>
          <span className="flex gap-2">
            <button type="button" onClick={restaurarRascunho} className="btn btn-outline min-h-10">Continuar rascunho</button>
            <button type="button" onClick={descartarRascunho} className="btn btn-ghost min-h-10">Descartar</button>
          </span>
        </div>
      )}

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Escola e visita</h2>
        <p className="text-xs text-ink-faint">Digite para buscar a escola na lista ou escreva o nome completo.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Escola" obrigatorio erro={erros.escola ? 'Campo obrigatório' : undefined} cheio>
            <input value={visita.escola} onChange={(e) => setVisita((v) => ({ ...v, escola: e.target.value }))} onBlur={(e) => aplicarDadosEscola(e.target.value)} list="dl-escolas" autoComplete="off" placeholder="Nome da escola" className={classeErro(erros.escola)} />
          </Campo>
          <Campo rotulo="Técnico" obrigatorio erro={erros.tecnico ? 'Campo obrigatório' : undefined}>
            <input value={visita.tecnico} readOnly className={`${classeErro(erros.tecnico)} opacity-80`} placeholder="Seu nome" />
          </Campo>
          <Campo rotulo="Data da visita" obrigatorio erro={erros.data ? 'Campo obrigatório' : undefined}>
            <input type="date" value={visita.data} onChange={(e) => setVisita((v) => ({ ...v, data: e.target.value }))} className={classeErro(erros.data)} />
          </Campo>
          <Campo rotulo="Código da escola (CIE)">
            <input value={visita.cie} onChange={(e) => setVisita((v) => ({ ...v, cie: e.target.value }))} inputMode="numeric" placeholder="Opcional" className="input" />
          </Campo>
        </div>
        {coordenadas && <p className="text-xs text-ink-faint">Coordenadas da escola: {coordenadas.lat.toFixed(6)}, {coordenadas.lng.toFixed(6)}</p>}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Infraestrutura</h2>
        <p className="text-xs text-ink-faint">Situação da escola e do link.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Total de salas" obrigatorio erro={erros.salasTotal ? 'Campo obrigatório' : undefined}>
            <input type="number" min={0} inputMode="numeric" value={visita.salasTotal} onChange={(e) => setVisita((v) => ({ ...v, salasTotal: e.target.value }))} className={classeErro(erros.salasTotal)} />
          </Campo>
          <Campo rotulo="Condição do Rack Intragov">
            <select value={visita.rackCond} onChange={(e) => setVisita((v) => ({ ...v, rackCond: e.target.value }))} className="input">
              <option value="">Selecione</option>
              <option>Adequado</option>
              <option>Precisa de adequação</option>
              <option>Inexistente</option>
            </select>
          </Campo>
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Access Points instalados</h2>
        <p className="text-xs text-ink-faint">Um cartão por AP. Informe o número que está na etiqueta (ou patrimônio) e onde ele está.</p>
        <AnimatePresence initial={false}>
          {aps.map((ap, i) => (
            <motion.div key={ap.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="space-y-3 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-4">
              <div className="flex items-center justify-between">
                <strong className="text-ink">AP {i + 1}</strong>
                <button type="button" onClick={() => removerAp(ap)} className="btn btn-ghost min-h-8 px-2 text-xs"><Trash2 className="h-3.5 w-3.5" /> Remover</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Nº do AP" obrigatorio erro={errosAp[ap.id]?.numero ? 'Informe o número do AP' : undefined}>
                  <input value={ap.numero} onChange={(e) => alterarAp(ap.id, { numero: e.target.value })} placeholder="Etiqueta ou patrimônio" className={classeErro(errosAp[ap.id]?.numero)} />
                </Campo>
                <Campo rotulo="Localização" obrigatorio erro={errosAp[ap.id]?.local ? 'Informe onde ele está' : undefined}>
                  <input value={ap.local} onChange={(e) => alterarAp(ap.id, { local: e.target.value })} list="dl-ambientes" placeholder="Ex.: Sala 5, corredor térreo" className={classeErro(errosAp[ap.id]?.local)} />
                </Campo>
                <Campo rotulo="Bloco / andar" cheio>
                  <input value={ap.bloco} onChange={(e) => alterarAp(ap.id, { bloco: e.target.value })} placeholder="Ex.: Bloco B, 1º andar" className="input" />
                </Campo>
                <div className="field sm:col-span-2">
                  <span className="text-[13px] font-semibold text-ink-soft">Status<span className="text-crit"> *</span></span>
                  <Segmentado nome={`Status do AP ${i + 1}`} opcoes={STATUS_AP} valor={ap.status} mudar={(status) => alterarAp(ap.id, { status })} erro={errosAp[ap.id]?.status} />
                  {errosAp[ap.id]?.status && <span className="text-xs font-semibold text-crit-text">Escolha o status</span>}
                  {errosAp[ap.id]?.duplicado && <span className="text-xs font-semibold text-crit-text">Número repetido neste levantamento</span>}
                </div>
                <Campo rotulo="Observações" cheio>
                  <input value={ap.obs} onChange={(e) => alterarAp(ap.id, { obs: e.target.value })} className="input" />
                </Campo>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {aps.length === 0 && <p className="rounded-xl border border-dashed border-[var(--card-borda)] p-4 text-center text-sm text-ink-faint">Nenhum AP adicionado. Se a escola não tem AP, deixe vazio e registre as salas abaixo.</p>}
        <button type="button" onClick={() => setAps((l) => [...l, novoAp()])} className="btn btn-outline"><Plus className="h-4 w-4" /> Adicionar AP</button>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Salas sem AP</h2>
        <p className="text-xs text-ink-faint">Registre cada sala ou ambiente sem AP e diga se já existe infraestrutura para instalar um.</p>
        <AnimatePresence initial={false}>
          {salas.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="space-y-3 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-4">
              <div className="flex items-center justify-between">
                <strong className="text-ink">Sala {i + 1}</strong>
                <button type="button" onClick={() => removerSala(s)} className="btn btn-ghost min-h-8 px-2 text-xs"><Trash2 className="h-3.5 w-3.5" /> Remover</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Sala / ambiente" obrigatorio erro={errosSala[s.id]?.sala ? 'Informe a sala' : undefined}>
                  <input value={s.sala} onChange={(e) => alterarSala(s.id, { sala: e.target.value })} placeholder="Ex.: Sala 12" className={classeErro(errosSala[s.id]?.sala)} />
                </Campo>
                <Campo rotulo="Tipo">
                  <select value={s.tipo} onChange={(e) => alterarSala(s.id, { tipo: e.target.value })} className="input">
                    <option value="">Selecione</option>
                    {TIPOS_AMBIENTE.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Campo>
                <Campo rotulo="Bloco / andar" cheio>
                  <input value={s.bloco} onChange={(e) => alterarSala(s.id, { bloco: e.target.value })} placeholder="Ex.: Bloco A, térreo" className="input" />
                </Campo>
                <div className="field sm:col-span-2">
                  <span className="text-[13px] font-semibold text-ink-soft">Infraestrutura existente<span className="text-crit"> *</span></span>
                  <Segmentado nome={`Infraestrutura da sala ${i + 1}`} opcoes={INFRAS} valor={s.infra} mudar={(infra) => alterarSala(s.id, { infra })} erro={errosSala[s.id]?.infra} />
                  {errosSala[s.id]?.infra && <span className="text-xs font-semibold text-crit-text">Escolha a infraestrutura existente</span>}
                </div>
                {s.infra !== 'SIM' && (
                  <div className="field sm:col-span-2">
                    <span className="text-[13px] font-semibold text-ink-soft">O que falta para instalar o AP</span>
                    <div className="flex flex-wrap gap-1.5">
                      {FALTAS.map((f) => {
                        const marcado = s.falta.includes(f)
                        return (
                          <label key={f} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${marcado ? 'border-accent/60 bg-accent/15 text-ink' : 'border-[var(--card-borda)] text-ink-soft'}`}>
                            <input type="checkbox" className="h-3.5 w-3.5 accent-[#F5B921]" checked={marcado} onChange={() => alterarSala(s.id, { falta: marcado ? s.falta.filter((x) => x !== f) : [...s.falta, f] })} />
                            {f}
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
                <Campo rotulo="Observações" cheio>
                  <input value={s.obs} onChange={(e) => alterarSala(s.id, { obs: e.target.value })} className="input" />
                </Campo>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {salas.length === 0 && <p className="rounded-xl border border-dashed border-[var(--card-borda)] p-4 text-center text-sm text-ink-faint">Nenhuma sala adicionada.</p>}
        <button type="button" onClick={() => setSalas((l) => [...l, novaSala()])} className="btn btn-outline"><Plus className="h-4 w-4" /> Adicionar sala sem AP</button>
        <details className="rounded-2xl border border-[var(--card-borda)] p-4">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Adicionar várias salas de uma vez</summary>
          <div className="mt-3 space-y-3">
            <Campo rotulo="Uma sala por linha">
              <textarea value={loteSalas} onChange={(e) => setLoteSalas(e.target.value)} className="input min-h-24" placeholder={'Sala 1\nSala 2\nSala 3'} />
            </Campo>
            <div className="field">
              <span className="text-[13px] font-semibold text-ink-soft">Infraestrutura dessas salas</span>
              <Segmentado nome="Infraestrutura das salas em lote" opcoes={INFRAS.map(({ valor, titulo }) => ({ valor, titulo }))} valor={loteInfra} mudar={setLoteInfra} />
            </div>
            <button type="button" onClick={adicionarLote} className="btn btn-outline">Adicionar essas salas</button>
          </div>
        </details>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">Observações gerais</h2>
        <Campo rotulo="Pendências, riscos ou o que mais o time precisa saber">
          <textarea value={visita.obs} onChange={(e) => setVisita((v) => ({ ...v, obs: e.target.value }))} className="input min-h-24" />
        </Campo>
      </section>

      <div className="glass-strong sticky bottom-28 z-30 flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-4 py-3">
        <div className="flex gap-4 text-sm text-ink-soft">
          <span><b className="text-ink">{aps.length}</b> APs instalados</span>
          <span><b className="text-ink">{salas.length}</b> salas sem AP</span>
        </div>
        <button type="button" disabled={salvando} onClick={() => void salvar()} className="btn btn-primary">
          {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {salvando ? 'Salvando…' : 'Salvar levantamento'}
        </button>
      </div>

      <datalist id="dl-escolas">{escolas.map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="dl-ambientes">{TIPOS_AMBIENTE.map((a) => <option key={a} value={a} />)}</datalist>
    </div>
  )
}
