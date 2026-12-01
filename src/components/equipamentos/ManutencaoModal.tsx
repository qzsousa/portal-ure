import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2, Wrench } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import StatusPill from '@/components/ui/StatusPill'
import { atualizarStatusManutencao, listarRegistrosManutencao, registrarManutencao, type RegistroManutencao } from '@/api/sce'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDateTime } from '@/utils/format'
import type { Equipamento, StatusManutencao } from '@/types'

const STATUS_OPCOES: StatusManutencao[] = ['Pendente', 'Em andamento', 'Concluído']
const COR: Record<StatusManutencao, string> = { Pendente: '#F43F5E', 'Em andamento': '#F5B921', Concluído: '#22C55E' }

interface Props {
  aberto: boolean
  item: Equipamento | null
  fechar: () => void
  registrado: () => void
}

export default function ManutencaoModal({ aberto, item, fechar, registrado }: Props) {
  const ui = useUiStore()
  const [status, setStatus] = useState<StatusManutencao>('Pendente')
  const [descricao, setDescricao] = useState('')
  const [registros, setRegistros] = useState<RegistroManutencao[]>([])
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroLocal, setErroLocal] = useState('')

  useEffect(() => {
    if (!aberto || !item) return
    const atual = (item.statusManutencao || '') as StatusManutencao
    setStatus(STATUS_OPCOES.includes(atual) ? atual : 'Pendente')
    setDescricao('')
    setErroLocal('')
    setCarregando(true)
    let vivo = true
    listarRegistrosManutencao(item.id)
      .then((r) => { if (vivo) setRegistros(r) })
      .catch(() => { if (vivo) setRegistros([]) })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [aberto, item?.id])

  async function salvar() {
    if (!item) return
    if (!descricao.trim()) { setErroLocal('Descreva o que foi feito.'); return }
    setErroLocal('')
    setSalvando(true)
    try {
      await registrarManutencao(item.id, descricao.trim(), status)
      ui.success('Manutenção registrada.')
      registrado()
      fechar()
    } catch (e) {
      setErroLocal(apiError(e, 'Falha ao registrar a manutenção.'))
    } finally {
      setSalvando(false)
    }
  }

  async function mover(r: RegistroManutencao, novo: StatusManutencao) {
    if (novo === r.status) return
    try {
      await atualizarStatusManutencao(r.equipamento_id, novo)
      setRegistros((lista) => lista.map((x) => (x.id === r.id ? { ...x, status: novo } : x)))
      ui.success('Status da manutenção atualizado.')
      registrado()
    } catch (e) {
      ui.error(apiError(e, 'Falha ao atualizar o status da manutenção.'))
    }
  }

  return (
    <BaseModal
      titulo={`Manutenção — ${item?.modelo || 'equipamento'}`}
      aberto={aberto}
      fechar={fechar}
      largura="max-w-2xl"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          {erroLocal ? <p role="alert" className="text-sm font-semibold text-crit-text">{erroLocal}</p> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="btn btn-ghost">Fechar</button>
            <button type="button" disabled={salvando || !item} onClick={() => void salvar()} className="btn btn-primary">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />} Registrar manutenção
            </button>
          </div>
        </div>
      )}
    >
      <div className="rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Equipamento</span>
        <p className="font-bold text-ink">{item?.modelo || '—'}</p>
        <p className="text-xs text-ink-soft">{item?.patrimonio || 'sem patrimônio'} · {item?.unidade}</p>
      </div>

      <div className="field mt-4">
        <label>Status da manutenção *</label>
          <div className="flex rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-1" role="radiogroup" aria-label="Status da manutenção">
            {STATUS_OPCOES.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={status === s} onClick={() => setStatus(s)} className={`relative min-h-10 flex-1 rounded-xl text-sm font-semibold transition-colors ${status === s ? 'text-white' : 'text-ink-soft hover:text-ink'}`}>
                {status === s && <motion.span initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="absolute inset-0 rounded-xl" style={{ backgroundColor: COR[s] }} transition={{ type: 'spring', stiffness: 420, damping: 30 }} />}
                <span className="relative">{s}</span>
              </button>
            ))}
          </div>
      </div>

      <div className="field mt-4">
        <label>O que foi feito / observado *</label>
        <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} className="input min-h-24" placeholder="Descreva a intervenção, a troca de peça, a peça que voltou..." />
      </div>

      <h4 className="mb-2 mt-5 text-sm font-bold text-ink">Registros anteriores</h4>
      {carregando ? <div className="skeleton h-16" />
        : registros.length === 0 ? <p className="text-sm text-ink-faint">Nenhum registro ainda.</p>
          : (
            <ol className="relative space-y-3 border-l border-line pl-5">
              {registros.map((r, i) => (
                <motion.li key={r.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="relative">
                  <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full ring-4 ring-[var(--card-elev-bg)]" style={{ backgroundColor: COR[r.status as StatusManutencao] ?? '#94A3B8' }} />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={r.status} />
                    <small className="text-ink-faint">{r.autor} · {formatDateTime(r.data)}</small>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{r.descricao}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {STATUS_OPCOES.map((s) => (
                      <button key={s} type="button" disabled={s === r.status} onClick={() => void mover(r, s)} className="min-h-0 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:border-accent/60 hover:text-ink disabled:opacity-40">
                        {s}
                      </button>
                    ))}
                  </div>
                </motion.li>
              ))}
            </ol>
          )}
    </BaseModal>
  )
}
