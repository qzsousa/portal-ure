import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowUpRight, Building2, Monitor, RefreshCw, Search, SearchX, UserRound, X } from 'lucide-react'
import { Reveal } from '@/components/motion/Reveal'
import StatusPill from '@/components/ui/StatusPill'
import UnidadeDetalheModal, { type UnidadeDetalhe } from '@/components/unidades/UnidadeDetalheModal'
import { listarPainelUnidades, ROTULO_INVENTARIO, type UnidadePainel } from '@/api/escolas'
import { listarUnidadesResumo, type UnidadeResumo } from '@/api/sce'

type Situacao = 'TODAS' | 'EM_DIA' | 'ANDAMENTO' | 'NAO_VISITADA'

const FILTROS: { valor: Situacao; rotulo: string }[] = [
  { valor: 'TODAS', rotulo: 'Todas' },
  { valor: 'EM_DIA', rotulo: 'Em dia' },
  { valor: 'ANDAMENTO', rotulo: 'Em andamento' },
  { valor: 'NAO_VISITADA', rotulo: 'Não visitada' },
]

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function situacaoDaUnidade(unidade: UnidadePainel): Exclude<Situacao, 'TODAS'> {
  if (unidade.inventarioStatus === 'CONCLUIDO') return 'EM_DIA'
  if (unidade.inventarioStatus === 'EM_ANDAMENTO') return 'ANDAMENTO'
  return 'NAO_VISITADA'
}

function agregarResumo(resumos: UnidadeResumo[]): UnidadeResumo | null {
  if (resumos.length === 0) return null
  return resumos.reduce((total, resumo) => ({
    nome: total.nome,
    total: total.total + resumo.total,
    disponiveis: total.disponiveis + resumo.disponiveis,
    manutencao: total.manutencao + resumo.manutencao,
    quebrados: total.quebrados + resumo.quebrados,
    extraviados: total.extraviados + resumo.extraviados,
  }))
}

export default function UnidadesView() {
  const [unidades, setUnidades] = useState<UnidadeDetalhe[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Situacao>('TODAS')
  const [selecionada, setSelecionada] = useState<UnidadeDetalhe | null>(null)

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    setErro('')
    Promise.all([listarPainelUnidades(), listarUnidadesResumo()])
      .then(([painel, resumos]) => {
        if (!ativo) return
        const resumosPorNome = new Map<string, UnidadeResumo[]>()
        for (const resumo of resumos) {
          const chave = normalizar(resumo.nome)
          resumosPorNome.set(chave, [...(resumosPorNome.get(chave) ?? []), resumo])
        }
        const detalhes = painel.map((unidade) => {
          const aliases = Array.from(new Set([unidade.nome, unidade.grupo, unidade.irma ?? ''].map(normalizar)))
          const relacionados = aliases.flatMap((nome) => resumosPorNome.get(nome) ?? [])
          return { ...unidade, resumo: agregarResumo(relacionados) }
        })
        setUnidades(detalhes.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
      })
      .catch(() => {
        if (ativo) setErro('Não foi possível carregar as unidades e o inventário de equipamentos.')
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => { ativo = false }
  }, [tentativa])

  const unidadesFiltradas = useMemo(() => {
    const termo = normalizar(busca)
    return unidades.filter((unidade) => {
      const correspondeSituacao = filtro === 'TODAS' || situacaoDaUnidade(unidade) === filtro
      const texto = normalizar([unidade.nome, unidade.grupo, unidade.irma ?? '', unidade.tecnico].join(' '))
      return correspondeSituacao && (!termo || texto.includes(termo))
    })
  }, [unidades, busca, filtro])

  const limparFiltros = () => {
    setBusca('')
    setFiltro('TODAS')
  }

  return (
    <div className="space-y-6 pb-4">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><Building2 className="h-3.5 w-3.5" aria-hidden="true" /> Rede escolar</span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Unidades Escolares</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
              Acompanhe o inventário, o técnico responsável e as visitas agendadas. A meta percentual representa a disponibilidade de equipamentos sobre o total inventariado em cada escola.
            </p>
          </div>
          {!carregando && !erro && (
            <div className="flex items-center gap-2 rounded-xl bg-paper-muted px-4 py-3 text-sm text-ink-soft">
              <Building2 className="h-5 w-5 text-accent" aria-hidden="true" />
              <strong className="font-mono text-lg text-ink">{unidades.length}</strong>
              <span>{unidades.length === 1 ? 'unidade' : 'unidades'}</span>
            </div>
          )}
        </header>
      </Reveal>

      {erro ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-crit/20 bg-crit-soft/50 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-none text-crit-text" aria-hidden="true" />
            <div><strong className="block text-sm text-crit-text">Falha ao carregar os dados</strong><p className="mt-1 text-sm text-ink-soft">{erro}</p></div>
          </div>
          <button type="button" className="btn btn-outline min-h-11" onClick={() => setTentativa((valor) => valor + 1)}><RefreshCw className="h-4 w-4" aria-hidden="true" />Tentar novamente</button>
        </div>
      ) : (
        <>
          <Reveal delay={0.06}>
            <section className="card space-y-4 p-4 sm:p-5" aria-label="Filtros de unidades">
              <div className="relative max-w-xl">
                <label htmlFor="busca-unidades" className="sr-only">Buscar por escola ou técnico</label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  id="busca-unidades"
                  type="search"
                  value={busca}
                  onChange={(evento) => setBusca(evento.target.value)}
                  placeholder="Buscar escola ou técnico..."
                  className="input pl-10 pr-12"
                />
                {busca && (
                  <button type="button" onClick={() => setBusca('')} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-ink-soft hover:text-ink" aria-label="Limpar busca">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação do inventário">
                {FILTROS.map((item) => (
                  <button
                    key={item.valor}
                    type="button"
                    aria-pressed={filtro === item.valor}
                    onClick={() => setFiltro(item.valor)}
                    className={`min-h-11 rounded-xl border px-4 text-sm font-semibold transition-colors ${filtro === item.valor ? 'border-accent bg-accent font-bold text-accent-ink shadow-accent' : 'border-line bg-paper text-ink-soft hover:border-accent/40 hover:text-ink'}`}
                  >
                    {item.rotulo}
                  </button>
                ))}
              </div>
            </section>
          </Reveal>

          <p className="sr-only" aria-live="polite">{unidadesFiltradas.length} unidades encontradas</p>

          {carregando ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Carregando unidades">
              {Array.from({ length: 6 }, (_, indice) => (
                <div key={indice} className="card space-y-5 p-5">
                  <div className="flex justify-between gap-4"><div className="skeleton h-12 w-3/4" /><div className="skeleton h-7 w-20" /></div>
                  <div className="skeleton h-16 w-full" />
                  <div className="skeleton h-10 w-2/3" />
                </div>
              ))}
            </div>
          ) : unidadesFiltradas.length === 0 ? (
            <div className="card flex min-h-72 flex-col items-center justify-center px-6 py-10 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-soft text-blue"><SearchX className="h-7 w-7" aria-hidden="true" /></span>
              <h2 className="text-base font-bold text-ink">{unidades.length === 0 ? 'Nenhuma unidade cadastrada' : 'Nenhuma unidade encontrada'}</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                {unidades.length === 0 ? 'Não há unidades no escopo deste usuário.' : 'Tente buscar outro nome ou remover os filtros de situação.'}
              </p>
              {unidades.length > 0 && <button type="button" className="btn btn-outline mt-5 min-h-11" onClick={limparFiltros}>Limpar filtros</button>}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {unidadesFiltradas.map((unidade) => {
                const percentual = unidade.resumo?.total ? Math.round((unidade.resumo.disponiveis / unidade.resumo.total) * 100) : null
                return (
                  <button
                    key={unidade.nome}
                    type="button"
                    onClick={() => setSelecionada(unidade)}
                    className="card card-hover group flex min-h-64 flex-col p-5 text-left"
                    aria-label={`Ver detalhes de ${unidade.nome}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold leading-snug text-ink group-hover:text-accent-dark">{unidade.nome}</h2>
                        {unidade.irma && <p className="mt-1 text-xs leading-relaxed text-ink-faint">Divide o prédio com {unidade.irma}</p>}
                      </div>
                      <ArrowUpRight className="h-5 w-5 flex-none text-ink-faint transition-colors group-hover:text-accent" aria-hidden="true" />
                    </div>

                    <div className="mt-5 rounded-xl bg-paper-muted p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-ink-soft">Meta: disponibilidade de equipamentos</span>
                        <strong className="font-mono text-xl text-good-text">{percentual === null ? '—' : `${percentual}%`}</strong>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role={percentual === null ? undefined : 'progressbar'} aria-label="Disponibilidade de equipamentos" aria-valuemin={percentual === null ? undefined : 0} aria-valuemax={percentual === null ? undefined : 100} aria-valuenow={percentual ?? undefined}>
                        <div className="h-full rounded-full bg-good" style={{ width: `${percentual ?? 0}%` }} />
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-soft">
                        <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                        {unidade.resumo ? `${unidade.resumo.disponiveis} de ${unidade.resumo.total} equipamentos disponíveis` : 'Sem resumo de equipamentos'}
                      </p>
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
                      <StatusPill status={`Inventário: ${ROTULO_INVENTARIO[unidade.inventarioStatus] ?? 'Não informado'}`} />
                      <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink-soft"><UserRound className="h-4 w-4 flex-none text-accent" aria-hidden="true" /><span className="truncate">{unidade.tecnico || 'Técnico não atribuído'}</span></span>
                    </div>
                    <span className="sr-only">Abrir detalhes e mapa de visitas</span>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      <UnidadeDetalheModal aberto={selecionada !== null} unidade={selecionada} fechar={() => setSelecionada(null)} />
    </div>
  )
}
