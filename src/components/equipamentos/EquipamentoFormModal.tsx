import { useState, useEffect } from 'react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import BaseModal from '@/components/ui/BaseModal'
import { criarEquipamento, atualizarEquipamento, listarUnidadesResumo } from '@/api/sce'

interface Props { aberto: boolean; item: any; fechar: () => void; salvo: () => void }

export default function EquipamentoFormModal({ aberto, item, fechar, salvo }: Props) {
  const ui = useUiStore()
  const [unidades, setUnidades] = useState<any[]>([])
  const [form, setForm] = useState({ unidade: '', categoria: '', marca: '', modelo: '', patrimonio: '', numeroSerie: '', status: 'disponivel' })
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    listarUnidadesResumo().then(setUnidades).catch(() => {})
    if (item) setForm({ unidade: item.unidade ?? '', categoria: item.categoria ?? '', marca: item.marca ?? '', modelo: item.modelo ?? '', patrimonio: item.patrimonio ?? '', numeroSerie: item.numeroSerie ?? '', status: item.status ?? 'disponivel' })
    else setForm({ unidade: '', categoria: '', marca: '', modelo: '', patrimonio: '', numeroSerie: '', status: 'disponivel' })
  }, [aberto, item])

  const salvar = async () => {
    setSalvando(true)
    try {
      const payload: any = { ...form }
      if (item?.id) await atualizarEquipamento(item.id, payload)
      else await criarEquipamento(payload)
      ui.success('Equipamento salvo.')
      salvo()
      fechar()
    } catch (e) { ui.error(apiError(e, 'Erro ao salvar.')) }
    finally { setSalvando(false) }
  }

  return (
    <BaseModal titulo={item ? 'Editar equipamento' : 'Novo equipamento'} aberto={aberto} fechar={fechar}
      footer={<div className="flex justify-end gap-2"><button onClick={fechar} className="btn-ghost">Cancelar</button><button onClick={salvar} disabled={salvando} className="btn-primary">{salvando ? 'Salvando...' : 'Salvar'}</button></div>}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium text-ink-secondary">Unidade</label>
          <select className="input mt-1" value={form.unidade} onChange={(e) => setForm({ ...form, unidade: e.target.value })}>
            <option value="">Selecione</option>
            {unidades.map((u: any) => <option key={u.id ?? u.nome} value={u.nome ?? u}>{u.nome ?? u}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Categoria</label>
          <input className="input mt-1" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Marca</label>
          <input className="input mt-1" value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Modelo</label>
          <input className="input mt-1" value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Patrimonio</label>
          <input className="input mt-1" value={form.patrimonio} onChange={(e) => setForm({ ...form, patrimonio: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">N Serie</label>
          <input className="input mt-1" value={form.numeroSerie} onChange={(e) => setForm({ ...form, numeroSerie: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium text-ink-secondary">Status</label>
          <select className="input mt-1" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="disponivel">Disponivel</option>
            <option value="manutencao">Manutencao</option>
            <option value="quebrado">Quebrado</option>
            <option value="extraviado">Extraviado</option>
          </select>
        </div>
      </div>
    </BaseModal>
  )
}
