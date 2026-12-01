import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeftRight, CornerUpLeft, Loader2 } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import { listarFiliais, registrarDevolucao, registrarEmprestimo, type TipoEmprestimo } from '@/api/sce'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDate } from '@/utils/format'
import type { Equipamento } from '@/types'

interface Props {
  aberto: boolean
  modo: 'emprestar' | 'devolver'
  itens: Equipamento[]
  fechar: () => void
  concluido: () => void
}

const VAZIO = { tipoEmprestimo: 'interno' as TipoEmprestimo, responsavel: '', cpf: '', emailResponsavel: '', dataPrevistaDevolucao: '', escolaDestino: '', observacoes: '' }

function formatarCpf(valor: string) {
  const d = valor.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

export default function MovimentacaoModal({ aberto, modo, itens, fechar, concluido }: Props) {
  const ui = useUiStore()
  const [form, setForm] = useState(VAZIO)
  const [filiais, setFiliais] = useState<string[]>([])
  const [carregandoFiliais, setCarregandoFiliais] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroLocal, setErroLocal] = useState('')
  const emprestando = modo === 'emprestar'
  const interEscolar = emprestando && form.tipoEmprestimo === 'interestadual'
  const origem = new Set(itens.map((i) => i.unidade))
  const escolasDestino = filiais.filter((f) => !origem.has(f))

  useEffect(() => {
    if (!aberto) return
    setForm(VAZIO)
    setErroLocal('')
    if (modo === 'emprestar' && !filiais.length) {
      setCarregandoFiliais(true)
      listarFiliais().then(setFiliais).catch(() => setFiliais([])).finally(() => setCarregandoFiliais(false))
    }
  }, [aberto, modo])

  function validar(): string | null {
    if (itens.length === 0) return 'Selecione pelo menos um equipamento.'
    if (emprestando) {
      if (!form.responsavel.trim()) return 'Informe o responsável pelo equipamento.'
      if (interEscolar && !form.escolaDestino) return 'Selecione a escola de destino.'
      return null
    }
    if (itens.every((i) => !i.emprestimo)) return 'Nenhum dos equipamentos selecionados está com empréstimo em aberto.'
    return null
  }

  async function salvar() {
    const problema = validar()
    if (problema) { setErroLocal(problema); return }
    setErroLocal('')
    setSalvando(true)
    const ids = itens.map((i) => i.id)
    try {
      if (emprestando) {
        await registrarEmprestimo({
          ids,
          responsavel: form.responsavel.trim(),
          cpf: form.cpf,
          emailResponsavel: form.emailResponsavel.trim(),
          dataPrevistaDevolucao: form.dataPrevistaDevolucao,
          observacoes: form.observacoes.trim(),
          tipoEmprestimo: form.tipoEmprestimo,
          escolaDestino: interEscolar ? form.escolaDestino : '',
        })
        ui.success(`${itens.length} equipamento(s) marcado(s) como Emprestado.`)
      } else {
        await registrarDevolucao(ids, form.observacoes.trim())
        ui.success(`${itens.length} equipamento(s) devolvido(s).`)
      }
      concluido()
      fechar()
    } catch (e) {
      setErroLocal(apiError(e, emprestando ? 'Falha ao registrar o empréstimo.' : 'Falha ao registrar a devolução.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <BaseModal
      titulo={emprestando ? `Registrar empréstimo — ${itens.length} equipamento(s)` : `Registrar devolução — ${itens.length} equipamento(s)`}
      aberto={aberto}
      fechar={fechar}
      largura="max-w-2xl"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          {erroLocal ? <p role="alert" className="text-sm font-semibold text-crit-text">{erroLocal}</p> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="btn btn-ghost">Cancelar</button>
            <button type="button" disabled={salvando} onClick={() => void salvar()} className="btn btn-primary">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : emprestando ? <ArrowLeftRight className="h-4 w-4" /> : <CornerUpLeft className="h-4 w-4" />}
              {emprestando ? 'Registrar empréstimo' : 'Registrar devolução'}
            </button>
          </div>
        </div>
      )}
    >
      <div className="rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Equipamentos</span>
        <ul className="thin-scrollbar mt-1 max-h-40 space-y-1.5 overflow-y-auto">
          {itens.map((i) => (
            <li key={i.id} className="text-sm">
              <strong className="text-ink">{i.modelo || 'Sem modelo'}</strong>{' '}
              <span className="text-ink-soft">{i.patrimonio || 'sem patrimônio'} · {i.unidade}</span>
              {!emprestando && (i.emprestimo ? (
                <span className="block text-xs text-ink-faint">
                  {i.emprestimo.responsavel || 'sem responsável'}
                  {i.emprestimo.dataPrevistaDevolucao && ` · previsto ${formatDate(i.emprestimo.dataPrevistaDevolucao)}`}
                  {i.emprestimo.emAtraso && <strong className="text-crit-text"> · {i.emprestimo.diasAtraso} dia(s) em atraso</strong>}
                </span>
              ) : <span className="block text-xs text-warn-text">sem empréstimo em aberto</span>)}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {emprestando && (
          <>
            <div className="field sm:col-span-2">
              <label>Tipo de empréstimo *</label>
                <div className="flex flex-col gap-1 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-1 sm:flex-row" role="radiogroup">
                  {([['interno', 'Para responsável da mesma unidade'], ['interestadual', 'Para outra unidade/escola']] as const).map(([valor, rotulo]) => {
                    const ativo = form.tipoEmprestimo === valor
                    return (
                      <button key={valor} type="button" role="radio" aria-checked={ativo} onClick={() => setForm({ ...form, tipoEmprestimo: valor })} className={`relative min-h-10 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors ${ativo ? 'text-[#081A33]' : 'text-ink-soft hover:text-ink'}`}>
                        {ativo && <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' }} transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                        <span className="relative">{rotulo}</span>
                      </button>
                    )
                  })}
                </div>
            </div>
            <AnimatePresence>
              {interEscolar && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="field overflow-hidden sm:col-span-2">
                  <label>Escola de destino *</label>
                  <select value={form.escolaDestino} onChange={(e) => setForm({ ...form, escolaDestino: e.target.value })} disabled={carregandoFiliais} className="input">
                    <option value="" disabled>{carregandoFiliais ? 'Carregando...' : 'Selecione...'}</option>
                    {escolasDestino.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="field">
              <label>Responsável *</label>
              <input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })} className="input" placeholder="Quem vai usar o equipamento" />
            </div>
            <div className="field">
              <label>CPF <span className="font-normal text-ink-faint">(opcional)</span></label>
              <input value={formatarCpf(form.cpf)} onChange={(e) => setForm({ ...form, cpf: e.target.value.replace(/\D/g, '').slice(0, 11) })} inputMode="numeric" className="input" placeholder="000.000.000-00" />
            </div>
            <div className="field">
              <label>E-mail do responsável <span className="font-normal text-ink-faint">(opcional)</span></label>
              <input type="email" value={form.emailResponsavel} onChange={(e) => setForm({ ...form, emailResponsavel: e.target.value })} className="input" placeholder="responsavel@escola.sp.gov.br" />
            </div>
            <div className="field">
              <label>Data prevista de devolução <span className="font-normal text-ink-faint">(opcional)</span></label>
              <input type="date" value={form.dataPrevistaDevolucao} onChange={(e) => setForm({ ...form, dataPrevistaDevolucao: e.target.value })} className="input" />
            </div>
          </>
        )}
        <div className="field sm:col-span-2">
          <label>Observações</label>
          <textarea value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} className="input min-h-20" placeholder="Opcional" />
        </div>
      </div>
    </BaseModal>
  )
}
