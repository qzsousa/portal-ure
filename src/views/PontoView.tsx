import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Clock, History, Loader2, MapPin, Navigation, Palmtree, ShieldCheck, XCircle } from 'lucide-react'
import { aprovarPonto, baterPonto, historicoPonto, listarPontoAdmin, listarSolicitacoesPonto, marcarFerias, reprovarPonto, resumoPontoHoje } from '@/api/ponto'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import { useAuthStore } from '@/stores/auth'
import { usePontoStore } from '@/stores/ponto'
import type { PontoRegistro, PontoVisita } from '@/types'

const TECNICOS_ALVO = ['HEBERT', 'JOSEMIR', 'VALDEIR', 'CHARLES', 'JOAO', 'CAROL', 'GUILHERME']
const RAIO_METROS = 500
const FUSO = 'America/Sao_Paulo'

interface UsuarioResumo { id: string; nome: string; feriasInicio?: string | null; feriasFim?: string | null }
interface VisitaResumo { escola: string; status: string; batidoEm?: string | null; distanciaMetros?: number | null; dentroDoRaio?: boolean | null; semAgenda?: boolean }
interface ResumoTecnico { usuario: UsuarioResumo; status: string; visitas?: VisitaResumo[] }
interface Posicao { lat: number; lng: number; accuracy: number }

const normNome = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
const chaveVisita = (v: PontoVisita) => v.agendaId ?? v.escola

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (v: number) => (v * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(a)))
}

const hora = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }) : '')

function dataRegistro(r: PontoRegistro) {
  if (r.data) return new Date(r.data).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' })
  if (r.batidoEm) return new Date(r.batidoEm).toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' })
  return ''
}

const dataCurta = (d?: string | null) => (d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—')

function diasParaVoltar(fim?: string | null) {
  if (!fim) return null
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const f = new Date(fim); f.setHours(0, 0, 0, 0)
  return Math.ceil((f.getTime() - hoje.getTime()) / 86_400_000)
}

const ROTULO_STATUS: Record<string, string> = {
  NO_HORARIO: 'No horário', TARDIO_AUTORIZADO: 'Atraso autorizado', TARDIO_PENDENTE: 'Aguardando aprovação', TARDIO_REPROVADO: 'Atraso reprovado',
  BATIDO: 'Ponto batido', PENDENTE: 'Pendente', REPROVADO: 'Reprovado', FERIAS: 'Férias', NAO_BATIDO: 'Não batido',
}
const rotuloStatus = (s?: string | null) => (s ? ROTULO_STATUS[s] ?? s : '—')

const TOM_CHIP = { ok: 'bg-good/15 text-good', warn: 'bg-accent/20 text-accent-text', neutro: 'bg-[var(--campo-bg)] text-ink-soft', mal: 'bg-crit-soft text-crit-text' }
function Chip({ tom = 'neutro', children }: { tom?: keyof typeof TOM_CHIP; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${TOM_CHIP[tom]}`}>{children}</span>
}

function CartaoStatus({ tom, icone, titulo, texto }: { tom: 'ok' | 'warn' | 'mal'; icone: ReactNode; titulo: string; texto: string }) {
  const cores = { ok: 'border-good/40 text-good', warn: 'border-accent/50 text-accent-text', mal: 'border-crit/40 text-crit' }
  return (
    <section className={`card flex items-center gap-4 p-5 ${cores[tom]}`}>
      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-[var(--campo-bg)]">{icone}</span>
      <div>
        <h2 className="text-lg font-extrabold text-ink">{titulo}</h2>
        <p className="text-sm text-ink-soft">{texto}</p>
      </div>
    </section>
  )
}

function ChipsRegistro({ r }: { r: { status?: string | null; distanciaMetros?: number | null; dentroDoRaio?: boolean | null; latitude?: number | null; longitude?: number | null; semAgenda?: boolean } }) {
  return (
    <div className="flex flex-wrap gap-1">
      <Chip>{rotuloStatus(r.status)}</Chip>
      {r.distanciaMetros != null && <Chip tom={r.dentroDoRaio === false ? 'warn' : 'ok'}>{r.distanciaMetros}m</Chip>}
      {r.latitude != null && <Chip><MapPin className="h-3 w-3" /> {r.latitude.toFixed(4)}, {r.longitude?.toFixed(4)}</Chip>}
      {r.semAgenda && <Chip tom="warn">sem agenda</Chip>}
    </div>
  )
}

export default function PontoView() {
  const auth = useAuthStore()
  const ponto = usePontoStore()
  const isAdmin = auth.user?.nivel === 'ADMIN'
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [solicitacoes, setSolicitacoes] = useState<PontoRegistro[]>([])
  const [historico, setHistorico] = useState<PontoRegistro[]>([])
  const [resumo, setResumo] = useState<ResumoTecnico[]>([])
  const [posicao, setPosicao] = useState<Posicao | null>(null)
  const [geoErro, setGeoErro] = useState('')
  const [obtendoGeo, setObtendoGeo] = useState(false)
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const [ferias, setFerias] = useState<{ usuario: UsuarioResumo; inicio: string; fim: string } | null>(null)
  const [horaAgora, setHoraAgora] = useState('')

  const hoje = ponto.hoje
  const visitas = hoje?.visitas ?? []
  const visitaAtiva = useMemo<PontoVisita | null>(() => {
    if (!visitas.length) return null
    if (selecionada) return visitas.find((v) => chaveVisita(v) === selecionada) ?? visitas[0]
    return visitas.find((v) => !v.ponto || (v.ponto.status !== 'NO_HORARIO' && v.ponto.status !== 'TARDIO_AUTORIZADO')) ?? visitas[0]
  }, [visitas, selecionada])
  const coordsVisita = visitaAtiva?.latitude != null && visitaAtiva?.longitude != null ? { lat: visitaAtiva.latitude, lng: visitaAtiva.longitude } : null
  const distancia = posicao && coordsVisita ? haversine(posicao.lat, posicao.lng, coordsVisita.lat, coordsVisita.lng) : null
  const resumoFiltrado = resumo.filter((r) => TECNICOS_ALVO.some((n) => normNome(r.usuario?.nome).includes(n)))
  const foraDaJanela = !!visitaAtiva?.principal && !hoje?.dentroDaJanela

  const recarregarListas = useCallback(async () => {
    if (isAdmin) {
      setSolicitacoes(await listarSolicitacoesPonto({ status: 'TARDIO_PENDENTE' }))
      setHistorico(await listarPontoAdmin({}))
      setResumo(await resumoPontoHoje())
    } else {
      setHistorico(await historicoPonto({}))
    }
  }, [isAdmin])

  useEffect(() => {
    void (async () => {
      setCarregando(true)
      setErro('')
      try {
        await ponto.carregar()
        await recarregarListas()
      } catch (e) {
        setErro((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Erro ao carregar ponto')
      } finally {
        setCarregando(false)
      }
    })()
    const tique = () => setHoraAgora(new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date()))
    tique()
    const t = setInterval(tique, 1000)
    return () => clearInterval(t)
  }, [])

  function selecionarMaisProxima(p: Posicao) {
    if (!hoje?.semAgenda) return
    let melhor: PontoVisita | null = null
    let menor = Infinity
    for (const v of visitas) {
      if (v.latitude == null || v.longitude == null) continue
      const d = haversine(p.lat, p.lng, v.latitude, v.longitude)
      if (d < menor) { menor = d; melhor = v }
    }
    if (melhor) setSelecionada(chaveVisita(melhor))
  }

  function obterLocalizacao() {
    if (!navigator.geolocation) { setGeoErro('Geolocalização não suportada neste navegador'); return }
    setObtendoGeo(true)
    setGeoErro('')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const nova = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }
        setPosicao(nova)
        setObtendoGeo(false)
        selecionarMaisProxima(nova)
      },
      (e) => { setGeoErro(e.message || 'Não foi possível obter a localização'); setObtendoGeo(false) },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }

  async function registrar() {
    if (!visitaAtiva) return
    setErro('')
    setSucesso('')
    setCarregando(true)
    try {
      const r = await baterPonto({
        agendaId: visitaAtiva.agendaId ?? undefined,
        escola: visitaAtiva.escola,
        ...(posicao ? { latitude: posicao.lat, longitude: posicao.lng, accuracy: posicao.accuracy } : {}),
      })
      await ponto.carregar()
      setHistorico(isAdmin ? await listarPontoAdmin({}) : await historicoPonto({}))
      if ((r as { status?: string }).status === 'PENDENTE') {
        window.location.href = `https://wa.me/5511941363521?text=${encodeURIComponent('Olá, Jessica! O horário para realizar o registro do ponto já foi encerrado.')}`
        return
      }
      setSucesso('Ponto registrado com sucesso.')
    } catch (e) {
      setErro((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Erro ao registrar ponto')
    } finally {
      setCarregando(false)
    }
  }

  async function decidir(id: string, aprovar: boolean) {
    await (aprovar ? aprovarPonto(id) : reprovarPonto(id))
    setSolicitacoes(await listarSolicitacoesPonto({ status: 'TARDIO_PENDENTE' }))
    setHistorico(await listarPontoAdmin({}))
  }

  async function salvarFerias(limpar = false) {
    if (!ferias) return
    setCarregando(true)
    try {
      await marcarFerias(ferias.usuario.id, limpar ? null : ferias.inicio || null, limpar ? null : ferias.fim || null)
      setFerias(null)
      setResumo(await resumoPontoHoje())
    } catch (e) {
      setErro((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Erro ao marcar férias')
    } finally {
      setCarregando(false)
    }
  }

  function abrirFerias(u: UsuarioResumo) {
    setFerias({ usuario: u, inicio: u.feriasInicio ? new Date(u.feriasInicio).toISOString().slice(0, 10) : '', fim: u.feriasFim ? new Date(u.feriasFim).toISOString().slice(0, 10) : '' })
  }

  const historicoLista = (
    <section className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-bold text-ink"><History className="h-4 w-4" /> {isAdmin ? 'Histórico de ponto (todos)' : 'Histórico de ponto'}</h2>
      {!historico.length ? <p className="text-sm text-ink-faint">Nenhum registro encontrado.</p> : (
        <ul className="divide-y divide-line">
          {historico.map((r) => (
            <li key={r.id} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <strong className="block text-ink">{isAdmin ? r.usuario?.nome || r.usuarioId : r.escola || '—'}</strong>
                {isAdmin && <span className="block text-xs text-ink-soft">{r.escola}</span>}
                <span className="flex items-center gap-1 text-xs text-ink-faint"><Clock className="h-3 w-3" /> {dataRegistro(r)} às {hora(r.batidoEm)}</span>
              </div>
              <ChipsRegistro r={isAdmin ? { ...r, semAgenda: false } : r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="eyebrow"><Clock className="h-3.5 w-3.5" /> Presença</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Ponto</h1>
            <p className="mt-1 text-sm text-ink-soft">Registro diário de presença do técnico.</p>
          </div>
          <span className="card inline-flex items-center gap-2 px-4 py-2 font-mono text-lg font-bold tabular-nums text-ink" aria-label="Hora atual">
            <Clock className="h-4 w-4 text-accent-text" /> {horaAgora || '--:--:--'}
          </span>
        </header>
      </Reveal>

      {carregando && !hoje && !isAdmin ? (
        <div className="card flex items-center justify-center gap-2 p-8 text-ink-soft"><Loader2 className="h-5 w-5 animate-spin" /> Carregando...</div>
      ) : erro ? (
        <div role="alert" className="card flex items-center gap-2 border-crit/40 p-4 text-sm text-crit-text"><AlertTriangle className="h-4 w-4" /> {erro}</div>
      ) : sucesso ? (
        <div role="status" className="card flex items-center gap-2 border-good/40 p-4 text-sm text-good"><CheckCircle2 className="h-4 w-4" /> {sucesso}</div>
      ) : null}

      {!isAdmin ? (
        <>
          {hoje?.status === 'FERIAS' ? (
            <CartaoStatus tom="ok" icone={<Palmtree className="h-7 w-7" />} titulo="Você está em férias" texto="Não é necessário bater ponto durante o período de férias." />
          ) : ponto.liberado ? (
            <CartaoStatus tom="ok" icone={<CheckCircle2 className="h-7 w-7" />} titulo="Todas as visitas registradas" texto="Você pode acessar o sistema." />
          ) : ponto.status === 'PENDENTE' ? (
            <CartaoStatus tom="warn" icone={<Clock className="h-7 w-7" />} titulo="Aguardando aprovação" texto="Existe solicitação de ponto tardio pendente. Aguarde a liberação do administrador." />
          ) : ponto.status === 'REPROVADO' ? (
            <CartaoStatus tom="mal" icone={<XCircle className="h-7 w-7" />} titulo="Solicitação reprovada" texto="Procure o administrador para regularizar seu ponto." />
          ) : hoje ? (
            <section className="card space-y-4 p-5">
              <div className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-sm ${!visitaAtiva?.principal || hoje.dentroDaJanela ? 'bg-good/10 text-good' : 'bg-crit-soft text-crit-text'}`}>
                <Clock className="h-4 w-4" />
                {visitaAtiva?.principal ? (
                  <>
                    <span>Janela de ponto: <strong>08:00 às 08:30</strong></span>
                    <span className="ml-auto rounded-full bg-white/60 px-2 text-xs font-bold">{hoje.dentroDaJanela ? 'Aberta' : 'Fechada'}</span>
                  </>
                ) : <span>Sem restrição de horário para esta visita.</span>}
              </div>

              {hoje.semAgenda ? (
                <p className="flex items-start gap-2 rounded-xl bg-accent/15 p-3 text-sm text-ink"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-accent-text" /> Você não tem agenda de atendimento para hoje. Obtenha sua localização para selecionar a escola mais próxima.</p>
              ) : (
                <div>
                  <h3 className="mb-2 text-sm font-bold text-ink">Visitas de hoje</h3>
                  <ul className="space-y-1.5">
                    {visitas.map((v) => {
                      const ativa = visitaAtiva && chaveVisita(v) === chaveVisita(visitaAtiva)
                      return (
                        <li key={chaveVisita(v)}>
                          <button type="button" onClick={() => setSelecionada(chaveVisita(v))} aria-pressed={!!ativa} className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm ${ativa ? 'border-accent/60 bg-accent/10' : 'border-[var(--card-borda)]'}`}>
                            <span className="flex items-center gap-1.5 text-ink"><MapPin className="h-3.5 w-3.5 text-ink-faint" /> {v.escola}</span>
                            {v.ponto ? (
                              <Chip tom={v.ponto.dentroDoRaio === false ? 'warn' : 'ok'}><CheckCircle2 className="h-3 w-3" /> {hora(v.ponto.batidoEm)}{v.ponto.distanciaMetros != null && ` · ${v.ponto.distanciaMetros}m`}</Chip>
                            ) : <Chip>Pendente</Chip>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              {visitaAtiva && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-ink">Localização — {visitaAtiva.escola}</h3>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={obterLocalizacao} disabled={obtendoGeo} className="btn btn-outline">
                      {obtendoGeo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />} {obtendoGeo ? 'Obtendo...' : 'Obter minha localização'}
                    </button>
                    {posicao && <span className="font-mono text-xs text-ink-soft">{posicao.lat.toFixed(5)}, {posicao.lng.toFixed(5)} <span className="text-ink-faint">(±{Math.round(posicao.accuracy)}m)</span></span>}
                  </div>
                  {geoErro && <p className="text-sm font-semibold text-crit-text">{geoErro}</p>}
                  {distancia != null ? (
                    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className={`flex items-center gap-4 rounded-2xl border p-4 ${distancia <= RAIO_METROS ? 'border-good/40 bg-good/10' : 'border-accent/50 bg-accent/10'}`}>
                      <span className="text-3xl font-extrabold tabular-nums text-ink">{distancia}<span className="text-base">m</span></span>
                      <span className="text-sm">
                        <strong className="block text-ink">{visitaAtiva.escola}</strong>
                        <span className="text-ink-soft">{distancia <= RAIO_METROS ? 'Dentro do raio de 500m' : 'Fora do raio — ponto será salvo com alerta'}</span>
                      </span>
                    </motion.div>
                  ) : !coordsVisita ? <p className="text-xs text-ink-faint">Escola sem coordenadas cadastradas.</p> : null}
                </div>
              )}

              {posicao && foraDaJanela && (
                <p role="alert" className="flex items-start gap-2 rounded-xl bg-crit-soft p-3 text-sm text-crit-text"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" /> Você está fora do horário permitido para registrar o ponto. Entre em contato com a Jessica via WhatsApp e justifique o atraso.</p>
              )}
              {posicao && (
                <button type="button" onClick={() => void registrar()} disabled={carregando || !visitaAtiva} className="btn btn-primary ds-reflexo w-full">
                  {carregando ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                  {foraDaJanela ? 'Solicitar autorização' : 'Bater ponto'} — {visitaAtiva?.escola}
                </button>
              )}
              {!hoje.dentroDaJanela && <p className="text-xs text-ink-faint">Fora da janela (08:00–08:30): será criada uma solicitação para o administrador.</p>}
            </section>
          ) : null}
          {historicoLista}
        </>
      ) : (
        <>
          <section className="card space-y-3 p-5">
            <div>
              <h2 className="font-bold text-ink">Técnicos e ponto de hoje</h2>
              <p className="text-sm text-ink-soft">Status do ponto dos técnicos selecionados hoje.</p>
            </div>
            {!resumoFiltrado.length ? <p className="text-sm text-ink-faint">Nenhum técnico encontrado.</p> : (
              <ul className="space-y-2">
                {resumoFiltrado.map((r) => {
                  const volta = diasParaVoltar(r.usuario.feriasFim)
                  return (
                    <li key={r.usuario.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--card-borda)] p-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-ink">{r.usuario.nome}</strong>
                          <Chip tom={r.status === 'BATIDO' ? 'ok' : r.status === 'FERIAS' ? 'neutro' : 'warn'}>{rotuloStatus(r.status)}</Chip>
                        </div>
                        {r.status === 'FERIAS' && (
                          <p className="text-xs text-ink-soft">
                            Férias: {dataCurta(r.usuario.feriasInicio)} a {dataCurta(r.usuario.feriasFim)}
                            {volta != null && <> · {volta > 0 ? `Volta em ${volta} dia(s)` : volta === 0 ? 'Volta hoje' : 'Já retornou'}</>}
                          </p>
                        )}
                        {(r.visitas ?? []).map((v) => (
                          <div key={v.escola} className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-ink-soft">{v.escola}</span>
                            <Chip>{rotuloStatus(v.status)}</Chip>
                            {v.batidoEm && <span className="flex items-center gap-1 text-ink-faint"><Clock className="h-3 w-3" /> {hora(v.batidoEm)}</span>}
                            {v.distanciaMetros != null && <Chip tom={v.dentroDoRaio === false ? 'warn' : 'ok'}>{v.distanciaMetros}m</Chip>}
                            {String(v.status).startsWith('TARDIO') && <Chip tom="warn">Atrasado</Chip>}
                            {v.semAgenda && <Chip tom="warn">sem agenda</Chip>}
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={() => abrirFerias(r.usuario)} className="btn btn-outline min-h-10 shrink-0" aria-label={`Férias de ${r.usuario.nome}`}><Palmtree className="h-4 w-4" /> Férias</button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card space-y-3 p-5">
            <div>
              <h2 className="font-bold text-ink">Solicitações de ponto tardio</h2>
              <p className="text-sm text-ink-soft">Aprove ou reprove as solicitações dos técnicos.</p>
            </div>
            {!solicitacoes.length ? (
              <p className="flex items-center gap-2 text-sm text-ink-faint"><ShieldCheck className="h-5 w-5" /> Nenhuma solicitação pendente.</p>
            ) : (
              <ul className="space-y-2">
                {solicitacoes.map((s) => (
                  <li key={s.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--card-borda)] p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <strong className="block text-ink">{s.usuario?.nome || s.usuarioId}</strong>
                      <span className="block text-sm text-ink-soft">{s.escola}</span>
                      <span className="flex items-center gap-1 text-xs text-ink-faint"><Clock className="h-3 w-3" /> {new Date(s.batidoEm).toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' })} às {hora(s.batidoEm)}</span>
                      <div className="flex flex-wrap gap-1">
                        <Chip>dist: {s.distanciaMetros ?? '—'}m</Chip>
                        {s.semAgenda && <Chip tom="warn">sem agenda</Chip>}
                        {s.dentroDoRaio === false && <Chip tom="warn">fora do raio</Chip>}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void decidir(s.id, true)} className="btn btn-primary min-h-10"><CheckCircle2 className="h-4 w-4" /> Aprovar</button>
                      <button type="button" onClick={() => void decidir(s.id, false)} className="btn min-h-10 border-crit/40 bg-crit-soft text-crit-text"><XCircle className="h-4 w-4" /> Reprovar</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {historicoLista}
        </>
      )}

      <BaseModal
        titulo="Marcar férias"
        aberto={!!ferias}
        fechar={() => setFerias(null)}
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => void salvarFerias(true)} className="btn border-crit/40 bg-crit-soft text-crit-text">Remover férias</button>
            <button type="button" onClick={() => setFerias(null)} className="btn btn-ghost">Cancelar</button>
            <button type="button" onClick={() => void salvarFerias()} className="btn btn-primary">Salvar</button>
          </div>
        )}
      >
        {ferias && (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-ink">{ferias.usuario.nome}</p>
            <div className="field"><label htmlFor="ferias-inicio">Início</label><input id="ferias-inicio" type="date" value={ferias.inicio} onChange={(e) => setFerias({ ...ferias, inicio: e.target.value })} className="input" /></div>
            <div className="field"><label htmlFor="ferias-fim">Fim</label><input id="ferias-fim" type="date" value={ferias.fim} onChange={(e) => setFerias({ ...ferias, fim: e.target.value })} className="input" /></div>
          </div>
        )}
      </BaseModal>
    </div>
  )
}
