import { useState } from 'react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import BaseModal from '@/components/ui/BaseModal'
import { registrarEmprestimo, registrarDevolucao } from '@/api/sce'

interface Props { aberto: boolean; modo: 'emprestar' | 'devolver'; itens: any[]; fechar: () => void; concluido: () => void }

export default function MovimentacaoModal({ aberto, modo, itens, fechar, concluido }: Props) {
  const ui = useUiStore()
  const [destino, setDestino] = useState('')
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)

  const salvar = async () => {
    setSalvando(true)
    try {
      if (modo === 'emprestar') await registrarEmprestimo({ destino, itens: itens.map((i) => i.id) } as any)
      else await registrarDevolucao(itens.map((i) => i.id), obs)
      ui.success(modo === 'emprestar' ? 'Emprestimo registrado.' : 'Devolucao registrada.')
      concluido()
      fechar()
    } catch (e) { ui.error(apiError(e, 'Erro ao registrar.')) }
    finally { setSalvando(false) }
  }

  return (
    <BaseModal titulo={modo === 'emprestar' ? 'Emprestar' : 'Devolver'} aberto={aberto} fechar={fechar}
      footer={<div className="flex justify-end gap-2"><button onClick={fechar} className="btn-ghost">Cancelar</button><button onClick={salvar} disabled={salvando} className="btn-primary">{salvando ? 'Salvando...' : 'Confirmar'}</button></div>}>
      <div className="space-y-3">
        {modo === 'emprestar' && (
          <div>
            <label className="text-sm font-medium text-ink-secondary">Destino</label>
            <input className="input mt-1" value={destino} onChange={(e) => setDestino(e.target.value)} />
          </div>
        )}
        {modo === 'devolver' && (
          <div>
            <label className="text-sm font-medium text-ink-secondary">Observacao</label>
            <textarea className="input mt-1" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
          </div>
        )}
        <p className="text-sm text-ink-muted">{itens.length} item(ns) selecionado(s).</p>
      </div>
    </BaseModal>
  )
}
