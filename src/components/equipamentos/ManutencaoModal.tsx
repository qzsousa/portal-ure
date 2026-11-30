import { useState, useEffect } from 'react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import BaseModal from '@/components/ui/BaseModal'
import { registrarManutencao, listarRegistrosManutencao, atualizarStatusManutencao } from '@/api/sce'

interface Props { aberto: boolean; item: any; fechar: () => void; registrado: () => void }

export default function ManutencaoModal({ aberto, item, fechar, registrado }: Props) {
  const ui = useUiStore()
  const [registros, setRegistros] = useState<any[]>([])
  const [texto, setTexto] = useState('')
  const [status, setStatus] = useState('Pendente')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto || !item?.id) return
    listarRegistrosManutencao(item.id).then(setRegistros).catch(() => {})
  }, [aberto, item])

  const salvar = async () => {
    if (!item?.id) return
    setSalvando(true)
    try {
      await registrarManutencao(item.id, texto, status as any)
      await atualizarStatusManutencao(item.id, status as any)
      ui.success('Manutenção registrada.')
      registrado()
      fechar()
    } catch (e) { ui.error(apiError(e, 'Erro ao registrar.')) }
    finally { setSalvando(false) }
  }

  return (
    <BaseModal titulo="Manutenção" aberto={aberto} fechar={fechar}
      footer={<div className="flex justify-end gap-2"><button onClick={fechar} className="btn-ghost">Cancelar</button><button onClick={salvar} disabled={salvando} className="btn-primary">{salvando ? 'Salvando...' : 'Registrar'}</button></div>}>
      <div className="space-y-3">
        <div>
          <label className="text-sm font-medium text-ink-secondary">Status</label>
          <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="Pendente">Pendente</option>
            <option value="Em andamento">Em andamento</option>
            <option value="Concluído">Concluído</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Descrição</label>
          <textarea className="input mt-1" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        {registros.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-ink-primary">Histórico</h4>
            {registros.map((r, i) => <div key={i} className="p-2 rounded-lg bg-surface-muted text-sm text-ink-secondary">{r.descricao ?? r.texto}</div>)}
          </div>
        )}
      </div>
    </BaseModal>
  )
}
