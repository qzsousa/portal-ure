import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Plus, Trash2 } from 'lucide-react'
import { atribuirDia, listarAtribuicoes, removerAtribuicao } from '@/api/agenda'
import { listarTecnicos, type TecnicoDestino } from '@/api/chamados'
import { listarEscolas } from '@/api/usuarios'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import { useAuthStore } from '@/stores/auth'
import { corDoTecnico } from '@/utils/cores'
import { ordenarTecnicos } from '@/utils/tecnicos'
import type { AtribuicaoAgenda } from '@/types'

const DIAS_SEMANA = ['Domingo', 'Segunda-Feira', 'Terça-Feira', 'Quarta-Feira', 'Quinta-Feira', 'Sexta-Feira', 'Sábado']
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const CHAVE_LEGADO = 'agenda-atendimento-v1'

interface Celula { dia: number; iso: string; mesAtual: boolean; ehHoje: boolean; attrs: AtribuicaoAgenda[] }

function isoDe(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (!partes.length) return ''
  return `${partes[0][0] ?? ''}${partes.length > 1 ? partes[partes.length - 1][0] ?? '' : ''}`.toUpperCase()
}

function agrupar(lista: AtribuicaoAgenda[], inicio: string, fim: string) {
  const mapa: Record<string, AtribuicaoAgenda[]> = {}
  for (const a of lista) {
    const chave = a.data.slice(0, 10)
    if (chave >= inicio && chave < fim) (mapa[chave] ||= []).push(a)
  }
  return mapa
}

async function migrarDoNavegador(): Promise<boolean> {
  let dados: Record<string, { escola: string; tecnicoId: string; tecnicoNome: string }> | null = null
  try {
    const bruto = localStorage.getItem(CHAVE_LEGADO)
    dados = bruto ? JSON.parse(bruto) : null
  } catch {
    dados = null
  }
  if (!dados) return false
  const entradas = Object.entries(dados).filter(([dia, a]) => /^\d{4}-\d{2}-\d{2}$/.test(dia) && !!a && typeof a.escola === 'string' && typeof a.tecnicoId === 'string' && typeof a.tecnicoNome === 'string')
  await Promise.all(entradas.map(([dia, a]) => atribuirDia({ escola: a.escola, data: dia, tecnicoId: a.tecnicoId, tecnicoNome: a.tecnicoNome }).catch(() => null)))
  localStorage.removeItem(CHAVE_LEGADO)
  return entradas.length > 0
}

function SeloTecnico({ a, tamanho = 'h-5 w-5 text-[9px]' }: { a: AtribuicaoAgenda; tamanho?: string }) {
  return <span className={`inline-flex flex-none items-center justify-center rounded-full font-bold text-white ${tamanho}`} style={{ backgroundColor: corDoTecnico(a.tecnicoId, a.tecnicoCor) }}>{iniciais(a.tecnicoNome)}</span>
}

export default function AgendaView() {
  const auth = useAuthStore()
  const podeRemover = auth.user?.nivel === 'ADMIN'
  const hoje = useMemo(() => new Date(), [])
  const [anoMes, setAnoMes] = useState({ ano: hoje.getFullYear(), mes: hoje.getMonth() })
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [escolas, setEscolas] = useState<string[]>([])
  const [tecnicos, setTecnicos] = useState<TecnicoDestino[]>([])
  const [atribuicoes, setAtribuicoes] = useState<Record<string, AtribuicaoAgenda[]>>({})
  const [foco, setFoco] = useState(-1)
  const [diaSel, setDiaSel] = useState('')
  const [escolaSel, setEscolaSel] = useState('')
  const [tecnicoSel, setTecnicoSel] = useState('')
  const [observacao, setObservacao] = useState('')
  const [solicitarPonto, setSolicitarPonto] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const intervalo = useMemo(() => ({ inicio: isoDe(new Date(anoMes.ano, anoMes.mes, 1)), fim: isoDe(new Date(anoMes.ano, anoMes.mes + 1, 1)) }), [anoMes])

  const carregarMes = useCallback(async () => {
    setAtribuicoes({})
    try {
      let lista = await listarAtribuicoes(intervalo)
      if (!lista.length && await migrarDoNavegador()) lista = await listarAtribuicoes(intervalo)
      setAtribuicoes(agrupar(lista, intervalo.inicio, intervalo.fim))
    } catch {
      setErro('Não foi possível carregar a agenda. Tente novamente mais tarde.')
    }
  }, [intervalo])

  useEffect(() => {
    void (async () => {
      setCarregando(true)
      try {
        const [e, t] = await Promise.all([listarEscolas(), listarTecnicos()])
        setEscolas(e)
        setTecnicos(ordenarTecnicos(t))
      } catch {
        setErro('Não foi possível carregar a lista de técnicos. O serviço pode estar indisponível no momento — tente novamente mais tarde.')
      } finally {
        setCarregando(false)
      }
    })()
  }, [])

  useEffect(() => { void carregarMes() }, [carregarMes])

  const celulas = useMemo<Celula[]>(() => {
    const { ano, mes } = anoMes
    const offset = new Date(ano, mes, 1).getDay()
    const diasNoMes = new Date(ano, mes + 1, 0).getDate()
    const diasAnterior = new Date(ano, mes, 0).getDate()
    const saida: Celula[] = []
    for (let i = offset - 1; i >= 0; i--) {
      const d = new Date(ano, mes - 1, diasAnterior - i)
      saida.push({ dia: d.getDate(), iso: isoDe(d), mesAtual: false, ehHoje: false, attrs: [] })
    }
    for (let d = 1; d <= diasNoMes; d++) {
      const data = new Date(ano, mes, d)
      const iso = isoDe(data)
      saida.push({ dia: d, iso, mesAtual: true, ehHoje: iso === isoDe(hoje), attrs: atribuicoes[iso] || [] })
    }
    for (let prox = 1; saida.length % 7 !== 0; prox++) {
      const d = new Date(ano, mes + 1, prox)
      saida.push({ dia: prox, iso: isoDe(d), mesAtual: false, ehHoje: false, attrs: [] })
    }
    return saida
  }, [anoMes, atribuicoes, hoje])

  useEffect(() => { setFoco(Math.max(0, celulas.findIndex((c) => c.mesAtual))) }, [anoMes])

  function mudarMes(delta: number) {
    setAnoMes(({ ano, mes }) => {
      const d = new Date(ano, mes + delta, 1)
      return { ano: d.getFullYear(), mes: d.getMonth() }
    })
  }

  function navegar(e: KeyboardEvent) {
    const total = celulas.length
    const mapa: Record<string, (i: number) => number> = {
      ArrowRight: (i) => Math.min(i + 1, total - 1),
      ArrowLeft: (i) => Math.max(i - 1, 0),
      ArrowDown: (i) => Math.min(i + 7, total - 1),
      ArrowUp: (i) => Math.max(i - 7, 0),
      Home: () => 0,
      End: () => total - 1,
    }
    const mover = mapa[e.key]
    if (!mover) return
    e.preventDefault()
    const novo = mover(foco)
    setFoco(novo)
    refs.current[novo]?.focus()
  }

  function rotuloDia(c: Celula) {
    const base = new Date(`${c.iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
    return c.attrs.length ? `${base} — ${c.attrs.map((a) => `${a.escola} com ${a.tecnicoNome}`).join('; ')}` : `${base} — sem atribuição`
  }

  function abrirDia(c: Celula) {
    setDiaSel(c.iso)
    setEscolaSel('')
    setTecnicoSel('')
    setObservacao('')
    setSolicitarPonto(true)
  }

  const doDia = atribuicoes[diaSel] || []
  const escolasDisponiveis = escolas.filter((e) => !doDia.some((a) => a.escola === e))

  async function salvar() {
    if (!diaSel || !escolaSel || !tecnicoSel) return
    setSalvando(true)
    try {
      const criada = await atribuirDia({
        escola: escolaSel,
        data: diaSel,
        tecnicoId: tecnicoSel,
        tecnicoNome: tecnicos.find((t) => t.id === tecnicoSel)?.nome || '',
        observacao: observacao.trim() || undefined,
        solicitarPonto,
      })
      const chave = criada.data.slice(0, 10)
      setAtribuicoes((m) => ({ ...m, [chave]: [...(m[chave] || []), criada] }))
      setEscolaSel('')
      setTecnicoSel('')
    } catch (e) {
      const dados = (e as { response?: { data?: unknown } })?.response?.data
      const msg = typeof dados === 'string' ? dados : (dados as { message?: string } | undefined)?.message
      setErro(msg || 'Não foi possível salvar a atribuição. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  async function remover(id: string) {
    if (!podeRemover) return
    try {
      await removerAtribuicao(id)
      setAtribuicoes((m) => {
        const resto = (m[diaSel] || []).filter((a) => a.id !== id)
        const novo = { ...m }
        if (resto.length) novo[diaSel] = resto
        else delete novo[diaSel]
        return novo
      })
    } catch {
      setErro('Não foi possível remover a atribuição. Tente novamente.')
    }
  }

  const tituloMes = `${MESES[anoMes.mes]} de ${anoMes.ano}`

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><CalendarDays className="h-3.5 w-3.5" /> Escolas</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Calendário de atendimento</h1>
            <p className="mt-1 text-sm text-ink-soft">Clique em um dia para atribuir a escola e o técnico que vão atendê-la.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setAnoMes({ ano: hoje.getFullYear(), mes: hoje.getMonth() })} className="btn btn-outline">Hoje</button>
            <button type="button" onClick={() => mudarMes(-1)} className="icon-button" aria-label="Mês anterior"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => mudarMes(1)} className="icon-button" aria-label="Próximo mês"><ChevronRight className="h-5 w-5" /></button>
          </div>
        </header>
      </Reveal>

      {erro && <div role="alert" className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{erro}</div>}

      <section className="card p-4 sm:p-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2 key={tituloMes} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="mb-3 text-lg font-extrabold text-ink">{tituloMes}</motion.h2>
        </AnimatePresence>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="group" aria-label={`Calendário de ${tituloMes}`} onKeyDown={navegar}>
          {DIAS_SEMANA.map((d) => <div key={d} className="pb-1 text-center text-[11px] font-bold uppercase tracking-wider text-ink-faint">{d.slice(0, 3)}</div>)}
          {celulas.map((c, idx) => (
            <button
              key={c.iso}
              ref={(el) => { refs.current[idx] = el }}
              type="button"
              tabIndex={idx === foco ? 0 : -1}
              aria-label={rotuloDia(c)}
              aria-pressed={c.attrs.length > 0}
              onFocus={() => setFoco(idx)}
              onClick={() => abrirDia(c)}
              style={c.attrs.length ? { borderLeftColor: corDoTecnico(c.attrs[0].tecnicoId, c.attrs[0].tecnicoCor) } : undefined}
              className={`flex min-h-[78px] flex-col items-stretch gap-1 rounded-xl border p-1.5 text-left transition-colors sm:min-h-[96px] ${c.attrs.length ? 'border-l-4' : ''} ${c.mesAtual ? 'border-[var(--card-borda)] bg-[var(--campo-bg)] hover:border-accent/60' : 'border-transparent opacity-40'} ${c.ehHoje ? 'ring-2 ring-accent/70' : ''}`}
            >
              <span className={`text-xs font-bold ${c.ehHoje ? 'text-accent-text' : 'text-ink'}`}>{c.dia}</span>
              {c.attrs.map((a) => (
                <span key={a.id} className="hidden min-w-0 flex-col sm:flex">
                  <span className="truncate text-[10.5px] font-semibold text-ink">{a.escola}</span>
                  <span className="flex min-w-0 items-center gap-1 text-[10px] text-ink-soft"><SeloTecnico a={a} tamanho="h-4 w-4 text-[8px]" /><span className="truncate">{a.tecnicoNome}</span></span>
                </span>
              ))}
              {c.attrs.length > 0 && <span className="flex gap-0.5 sm:hidden">{c.attrs.map((a) => <SeloTecnico key={a.id} a={a} tamanho="h-4 w-4 text-[8px]" />)}</span>}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-faint">
          Navegue com as setas do teclado e pressione Enter para abrir um dia. Dias com a barra colorida já têm escola e técnico atribuídos — cada técnico tem a sua cor.
        </p>
      </section>

      <BaseModal
        titulo={`Atendimento — ${diaSel ? new Date(`${diaSel}T12:00:00`).toLocaleDateString('pt-BR') : ''}`}
        aberto={!!diaSel}
        fechar={() => setDiaSel('')}
        footer={(
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDiaSel('')} className="btn btn-ghost">Fechar</button>
            <button type="button" disabled={!escolaSel || !tecnicoSel || salvando} onClick={() => void salvar()} className="btn btn-primary">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {salvando ? 'Salvando...' : 'Adicionar'}
            </button>
          </div>
        )}
      >
        <div className="space-y-4">
          {doDia.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Técnicos já inseridos neste dia</p>
              <ul className="space-y-2">
                {doDia.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 rounded-xl bg-[var(--campo-bg)] p-2.5">
                    <SeloTecnico a={a} tamanho="h-8 w-8 text-[11px]" />
                    <span className="min-w-0 flex-1 text-sm">
                      <strong className="block text-ink">{a.tecnicoNome}</strong>
                      <span className="block text-ink-soft">{a.escola}</span>
                      {a.observacao && <span className="block text-xs italic text-ink-faint">{a.observacao}</span>}
                    </span>
                    {podeRemover && <button type="button" onClick={() => void remover(a.id)} className="icon-button hover:!text-crit" aria-label={`Remover ${a.tecnicoNome} de ${a.escola}`}><Trash2 className="h-4 w-4" /></button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="field">
            <label htmlFor="agenda-escola">Escola</label>
            <select id="agenda-escola" value={escolaSel} onChange={(e) => setEscolaSel(e.target.value)} className="input" disabled={carregando && !escolas.length}>
              <option value="" disabled>{carregando && !escolas.length ? 'Carregando escolas...' : 'Selecione a escola'}</option>
              {escolasDisponiveis.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="agenda-tecnico">Técnico</label>
            <select id="agenda-tecnico" value={tecnicoSel} onChange={(e) => setTecnicoSel(e.target.value)} className="input" disabled={carregando && !tecnicos.length}>
              <option value="" disabled>{carregando && !tecnicos.length ? 'Carregando técnicos...' : 'Selecione o técnico'}</option>
              {tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="agenda-obs">Observação (opcional)</label>
            <textarea id="agenda-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} className="input min-h-16" rows={2} placeholder="Ex.: redirecionado para esta escola no mesmo dia" />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={solicitarPonto} onChange={(e) => setSolicitarPonto(e.target.checked)} className="h-4 w-4 accent-[#F5B921]" />
            Solicitar ponto para este atendimento
          </label>
        </div>
      </BaseModal>
    </div>
  )
}
