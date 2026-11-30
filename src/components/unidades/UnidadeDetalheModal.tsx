import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CalendarCheck2, CheckCircle2, ClipboardList, Monitor, RefreshCw, UserRound, UsersRound, Wrench } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import HeatmapCalendar, { intervaloUltimas12Semanas } from '@/components/ui/HeatmapCalendar'
import StatusPill from '@/components/ui/StatusPill'
import { listarAtribuicoes } from '@/api/agenda'
import { ROTULO_INVENTARIO, type UnidadePainel } from '@/api/escolas'
import type { UnidadeResumo } from '@/api/sce'
import type { AtribuicaoAgenda } from '@/types'

export interface UnidadeDetalhe extends UnidadePainel {
  resumo: UnidadeResumo | null
}

interface Props {
  aberto: boolean
  unidade: UnidadeDetalhe | null
  fechar: () => void
}

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function formatarData(data: string) {
  return new Date(`${data.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

export default function UnidadeDetalheModal({ aberto, unidade, fechar }: Props) {
  const [visitas, setVisitas] = useState<AtribuicaoAgenda[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!aberto || !unidade) return
    let ativo = true
    setCarregando(true)
    setErro('')
    const intervalo = intervaloUltimas12Semanas()
    listarAtribuicoes(intervalo)
      .then((resultado) => {
        if (!ativo) return
        const nomes = new Set([unidade.nome, unidade.grupo, unidade.irma ?? ''].filter(Boolean).map(normalizar))
        setVisitas(resultado.filter((visita) => nomes.has(normalizar(visita.escola))))
      })
      .catch(() => {
        if (!ativo) return
        setVisitas([])
        setErro('Não foi possível carregar as visitas desta unidade.')
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => { ativo = false }
  }, [aberto, unidade, tentativa])

  const visitasRecentes = useMemo(
    () => [...visitas].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 4),
    [visitas],
  )

  const percentual = unidade?.resumo?.total
    ? Math.round((unidade.resumo.disponiveis / unidade.resumo.total) * 100)
    : null

  return (
    <BaseModal titulo={unidade?.nome || 'Detalhes da unidade'} aberto={aberto} fechar={fechar} largura="max-w-4xl">
      {unidade ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-ink-soft">{unidade.grupo !== unidade.nome ? unidade.grupo : 'Unidade escolar'}</p>
              {unidade.irma && <p className="mt-1 text-xs text-ink-faint">Divide o prédio e o parque de equipamentos com {unidade.irma}.</p>}
            </div>
            <StatusPill status={`Inventário: ${ROTULO_INVENTARIO[unidade.inventarioStatus] ?? 'Não informado'}`} />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl bg-good-soft/45 p-4">
              <CheckCircle2 className="h-5 w-5 text-good-text" aria-hidden="true" />
              <strong className="mt-3 block font-mono text-2xl text-good-text">{percentual === null ? '—' : `${percentual}%`}</strong>
              <span className="mt-1 block text-xs font-semibold text-ink-soft">Meta: disponibilidade de equipamentos</span>
            </div>
            <div className="rounded-xl bg-blue-soft/55 p-4">
              <Monitor className="h-5 w-5 text-blue" aria-hidden="true" />
              <strong className="mt-3 block font-mono text-2xl text-ink">{unidade.resumo?.total ?? '—'}</strong>
              <span className="mt-1 block text-xs font-semibold text-ink-soft">Equipamentos inventariados</span>
            </div>
            <div className="rounded-xl bg-warn-soft/55 p-4">
              <Wrench className="h-5 w-5 text-warn-text" aria-hidden="true" />
              <strong className="mt-3 block font-mono text-2xl text-ink">{unidade.resumo?.manutencao ?? '—'}</strong>
              <span className="mt-1 block text-xs font-semibold text-ink-soft">Em manutenção</span>
            </div>
            <div className="rounded-xl bg-paper-muted p-4">
              <ClipboardList className="h-5 w-5 text-ink-soft" aria-hidden="true" />
              <strong className="mt-3 block font-mono text-2xl text-ink">{unidade.chamadosAbertos}</strong>
              <span className="mt-1 block text-xs font-semibold text-ink-soft">Chamados abertos de {unidade.chamadosTotal}</span>
            </div>
          </div>

          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
              <UserRound className="h-5 w-5 flex-none text-accent" aria-hidden="true" />
              <div><span className="block text-xs text-ink-faint">Técnico responsável</span><strong className="text-ink">{unidade.tecnico || 'Não atribuído'}</strong></div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
              <UsersRound className="h-5 w-5 flex-none text-accent" aria-hidden="true" />
              <div><span className="block text-xs text-ink-faint">Usuários ativos</span><strong className="font-mono text-ink">{unidade.usuariosAtivos}</strong></div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
              <Monitor className="h-5 w-5 flex-none text-accent" aria-hidden="true" />
              <div>
                <span className="block text-xs text-ink-faint">Situação dos equipamentos</span>
                <strong className="text-ink">{unidade.resumo ? `${unidade.resumo.disponiveis} disponíveis · ${unidade.resumo.quebrados} quebrados · ${unidade.resumo.extraviados} extraviados` : 'Resumo não disponível'}</strong>
              </div>
            </div>
          </div>

          <div className="border-t border-line pt-5">
            {carregando ? (
              <div className="space-y-4" role="status" aria-label="Carregando visitas">
                <div className="skeleton h-10 w-2/3" />
                <div className="grid grid-cols-12 gap-1">{Array.from({ length: 84 }, (_, indice) => <div key={indice} className="skeleton h-5 sm:h-6" />)}</div>
              </div>
            ) : erro ? (
              <div className="flex flex-col items-start gap-3 rounded-xl border border-crit/20 bg-crit-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between" role="alert">
                <div className="flex items-center gap-2 text-sm text-crit-text"><AlertCircle className="h-5 w-5 flex-none" aria-hidden="true" />{erro}</div>
                <button type="button" className="btn btn-outline min-h-11" onClick={() => setTentativa((valor) => valor + 1)}><RefreshCw className="h-4 w-4" aria-hidden="true" />Tentar novamente</button>
              </div>
            ) : (
              <HeatmapCalendar visitas={visitas} nomeUnidade={unidade.nome} />
            )}
          </div>

          {!carregando && !erro && visitasRecentes.length > 0 && (
            <section aria-labelledby="visitas-recentes-titulo">
              <h3 id="visitas-recentes-titulo" className="mb-3 flex items-center gap-2 text-sm font-bold text-ink"><CalendarCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />Visitas mais recentes</h3>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {visitasRecentes.map((visita) => (
                  <li key={visita.id} className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-medium text-ink">{visita.tecnicoNome}</span>
                    <time dateTime={visita.data.slice(0, 10)} className="font-mono text-xs text-ink-soft">{formatarData(visita.data)}</time>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : <p className="text-ink-soft">Selecione uma unidade para ver os detalhes.</p>}
    </BaseModal>
  )
}
