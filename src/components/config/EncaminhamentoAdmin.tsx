import { useCallback, useEffect, useState } from 'react'
import { Loader2, Trash2, Zap } from 'lucide-react'
import {
  alternarRegraEncaminhamento, aplicarEncaminhamentoPendente, listarRegrasEncaminhamento, removerRegraEncaminhamento, salvarRegraEncaminhamento,
  type CategoriaRegra, type RegraEncaminhamento,
} from '@/api/encaminhamentos'
import type { TecnicoDestino } from '@/api/chamados'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { ordenarTecnicos } from '@/utils/tecnicos'

export default function EncaminhamentoAdmin() {
  const ui = useUiStore()
  const [carregando, setCarregando] = useState(true)
  const [salvandoChave, setSalvandoChave] = useState('')
  const [aplicando, setAplicando] = useState(false)
  const [categorias, setCategorias] = useState<CategoriaRegra[]>([])
  const [tecnicos, setTecnicos] = useState<TecnicoDestino[]>([])
  const [regras, setRegras] = useState<Record<string, RegraEncaminhamento>>({})
  const [destino, setDestino] = useState<Record<string, string>>({})

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const res = await listarRegrasEncaminhamento()
      const porChave: Record<string, RegraEncaminhamento> = {}
      const escolhas: Record<string, string> = {}
      for (const r of res.data) {
        porChave[r.categoriaChave] = r
        escolhas[r.categoriaChave] = r.modo === 'TECNICO' && r.tecnicoId ? `TEC:${r.tecnicoId}` : 'UNIDADE'
      }
      for (const c of res.categorias) if (!escolhas[c.chave]) escolhas[c.chave] = 'UNIDADE'
      setCategorias(res.categorias)
      setTecnicos(res.tecnicos)
      setRegras(porChave)
      setDestino(escolhas)
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar as regras de encaminhamento.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])

  function tecnicosDaCategoria(chave: string) {
    const atual = destino[chave] || ''
    return ordenarTecnicos(tecnicos, { categoriaChave: chave, extrasIds: atual.startsWith('TEC:') ? [atual.slice(4)] : [] })
  }

  async function executar(chave: string, acao: () => Promise<unknown>, sucesso: string, falha: string) {
    setSalvandoChave(chave)
    try {
      await acao()
      ui.success(sucesso)
      await carregar()
    } catch (e) {
      ui.error(apiError(e, falha))
    } finally {
      setSalvandoChave('')
    }
  }

  function payloadDe(c: CategoriaRegra, ativa: boolean) {
    const escolha = destino[c.chave] || 'UNIDADE'
    return {
      categoriaChave: c.chave,
      modo: escolha === 'UNIDADE' ? ('UNIDADE' as const) : ('TECNICO' as const),
      tecnicoId: escolha === 'UNIDADE' ? undefined : escolha.slice(4),
      ativa,
    }
  }

  function salvarRegra(c: CategoriaRegra) {
    const escolha = destino[c.chave] || 'UNIDADE'
    if (escolha.startsWith('TEC:') && escolha.length <= 4) { ui.error('Escolha o técnico de destino.'); return }
    void executar(c.chave, () => salvarRegraEncaminhamento(payloadDe(c, regras[c.chave]?.ativa ?? true)), `Regra de "${c.nome}" salva.`, 'Falha ao salvar a regra.')
  }

  function alternarRegra(c: CategoriaRegra) {
    const atual = regras[c.chave]
    const nova = !(atual?.ativa ?? false)
    void executar(
      c.chave,
      () => (atual ? alternarRegraEncaminhamento(atual.id, nova) : salvarRegraEncaminhamento(payloadDe(c, true))),
      nova ? `Encaminhamento automático ativado para "${c.nome}".` : `Encaminhamento automático desativado para "${c.nome}".`,
      'Falha ao alterar a regra.',
    )
  }

  function removerRegra(c: CategoriaRegra) {
    const atual = regras[c.chave]
    if (!atual || !window.confirm(`Remover a regra de encaminhamento de "${c.nome}"?`)) return
    void executar(c.chave, () => removerRegraEncaminhamento(atual.id), 'Regra removida.', 'Falha ao remover a regra.')
  }

  async function aplicarPendentes() {
    if (aplicando) return
    if (!Object.values(regras).some((r) => r.ativa)) { ui.error('Ative ao menos uma regra antes de aplicar.'); return }
    if (!window.confirm('Encaminhar agora os chamados abertos das categorias com regra ativa?\nSó os que ainda estão sem responsável são afetados.')) return
    setAplicando(true)
    try {
      const r = await aplicarEncaminhamentoPendente()
      const extra = r.semTecnico ? ` ${r.semTecnico} ficaram sem técnico cadastrado.` : ''
      ui.success(`${r.encaminhados} de ${r.total} chamados abertos encaminhados.${extra}`)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao aplicar as regras.'))
    } finally {
      setAplicando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Encaminhamento automático para técnicos</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Escolha a categoria do formulário público que deve chegar sozinha ao técnico. O chamado nasce com o responsável preenchido, o registro no histórico e um aviso
            no sino do técnico. Para os chamados que já estão abertos sem responsável, use <strong className="text-ink">Aplicar agora</strong> ou o botão{' '}
            <strong className="text-ink">Encaminhar</strong> no detalhe do chamado.
          </p>
        </div>
        <button type="button" onClick={() => void aplicarPendentes()} disabled={aplicando || carregando} className="btn btn-outline shrink-0">
          {aplicando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} Aplicar agora aos abertos
        </button>
      </div>

      {carregando ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-14" />)}</div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="data-table min-w-[680px]">
            <thead>
              <tr>
                <th>Categoria</th>
                <th>Destino</th>
                <th>Automático</th>
                <th className="w-12"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {categorias.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-ink-faint">Nenhuma categoria de formulário cadastrada.</td></tr>}
              {categorias.map((c) => {
                const regra = regras[c.chave]
                const ocupado = salvandoChave === c.chave
                return (
                  <tr key={c.chave}>
                    <td>
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.cor || '#3B82F6' }} />
                        <strong className="text-ink">{c.nome}</strong>
                        <code className="rounded bg-blue-soft px-1 text-[10.5px] text-blue">{c.chave}</code>
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <select value={destino[c.chave] || 'UNIDADE'} onChange={(e) => setDestino((d) => ({ ...d, [c.chave]: e.target.value }))} disabled={ocupado} className="input h-10 min-h-10 py-0" aria-label={`Destino de ${c.nome}`}>
                          <option value="UNIDADE">Técnico da unidade</option>
                          {tecnicosDaCategoria(c.chave).map((t) => <option key={t.id} value={`TEC:${t.id}`}>{t.nome} (fixo)</option>)}
                        </select>
                        <button type="button" onClick={() => salvarRegra(c)} disabled={ocupado} className="btn btn-outline min-h-10 px-3 text-xs">Salvar</button>
                      </div>
                      {regra?.tecnicoNome && <small className="mt-1 block text-[11px] text-ink-faint">Técnico fixo: {regra.tecnicoNome}</small>}
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!!regra?.ativa}
                        aria-label={`Encaminhamento automático de ${c.nome}`}
                        disabled={ocupado}
                        onClick={() => alternarRegra(c)}
                        className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-2.5 text-xs font-semibold ${regra?.ativa ? 'border-good/50 bg-good/15 text-good' : 'border-[var(--card-borda)] text-ink-faint'}`}
                      >
                        <span className={`relative h-4 w-7 rounded-full ${regra?.ativa ? 'bg-good' : 'bg-ink-faint/40'}`}>
                          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${regra?.ativa ? 'left-[14px]' : 'left-0.5'}`} />
                        </span>
                        {regra?.ativa ? 'Ativo' : 'Inativo'}
                      </button>
                    </td>
                    <td className="text-right">
                      {regra && (
                        <button type="button" onClick={() => removerRegra(c)} disabled={ocupado} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" aria-label={`Remover regra de ${c.nome}`}><Trash2 className="h-4 w-4" /></button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
