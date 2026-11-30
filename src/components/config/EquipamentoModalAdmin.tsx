import { useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import { adicionarItemCatalogo, type ItemLista } from '@/api/sce'
import { apiError } from '@/utils/apiError'
import { useUiStore } from '@/stores/ui'

interface Props {
  itens?: ItemLista[]
  fechar: () => void
  salvo: () => void
}

type Campo = 'categoria' | 'marca' | 'modelo'
type Formulario = Record<Campo, string>

const rotulos: Record<Campo, string> = {
  categoria: 'Categoria',
  marca: 'Marca',
  modelo: 'Modelo',
}

export default function EquipamentoModalAdmin({ itens = [], fechar, salvo }: Props) {
  const ui = useUiStore()
  const [form, setForm] = useState<Formulario>({ categoria: '', marca: '', modelo: '' })
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({})
  const [erroEnvio, setErroEnvio] = useState('')
  const [salvando, setSalvando] = useState(false)

  const validarCampo = (campo: Campo, valor: string) => {
    let erro = ''
    if (!valor.trim()) erro = `Informe ${rotulos[campo].toLowerCase()}.`
    else if (valor.trim().length < 2) erro = `${rotulos[campo]} deve ter ao menos 2 caracteres.`
    setErros((atual) => ({ ...atual, [campo]: erro || undefined }))
    return erro
  }

  const alterar = (campo: Campo, valor: string) => {
    setForm((atual) => ({ ...atual, [campo]: valor }))
    if (erros[campo]) setErros((atual) => ({ ...atual, [campo]: undefined }))
    setErroEnvio('')
  }

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    const novosErros: Partial<Record<Campo, string>> = {}
    for (const campo of Object.keys(form) as Campo[]) {
      const valor = form[campo]
      if (!valor.trim()) novosErros[campo] = `Informe ${rotulos[campo].toLowerCase()}.`
      else if (valor.trim().length < 2) novosErros[campo] = `${rotulos[campo]} deve ter ao menos 2 caracteres.`
    }
    setErros(novosErros)
    if (Object.keys(novosErros).length) return

    const normalizar = (texto: string) => texto.trim().toLocaleLowerCase('pt-BR')
    const duplicado = itens.some((item) =>
      normalizar(item.categoria) === normalizar(form.categoria)
      && normalizar(item.marca) === normalizar(form.marca)
      && normalizar(item.modelo) === normalizar(form.modelo))
    if (duplicado) {
      setErroEnvio('Esta combinação de categoria, marca e modelo já está cadastrada.')
      return
    }

    setSalvando(true)
    setErroEnvio('')
    try {
      await adicionarItemCatalogo(form.categoria.trim(), form.marca.trim(), form.modelo.trim())
      ui.success('Item adicionado ao catálogo.')
      salvo()
      fechar()
    } catch (erro) {
      setErroEnvio(apiError(erro, 'Não foi possível adicionar o item ao catálogo.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <BaseModal
      titulo="Novo item do catálogo"
      aberto
      largura="max-w-2xl"
      fechar={() => { if (!salvando) fechar() }}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-outline" onClick={fechar} disabled={salvando}>Cancelar</button>
          <button type="submit" form="form-catalogo" className="btn btn-primary" disabled={salvando}>
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {salvando ? 'Adicionando...' : 'Adicionar ao catálogo'}
          </button>
        </div>
      )}
    >
      <form id="form-catalogo" onSubmit={(evento) => { void enviar(evento) }} className="space-y-4" noValidate>
        <p className="text-sm text-ink-soft">O item ficará disponível na seleção Categoria → Marca → Modelo do inventário.</p>
        {erroEnvio && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroEnvio}</div>}
        <div className="grid gap-4 sm:grid-cols-3">
          {(Object.keys(form) as Campo[]).map((campo) => (
            <div className="field" key={campo}>
              <label htmlFor={`catalogo-${campo}`}>{rotulos[campo]} *</label>
              <input
                id={`catalogo-${campo}`}
                className="input"
                value={form[campo]}
                onChange={(evento) => alterar(campo, evento.target.value)}
                onBlur={() => validarCampo(campo, form[campo])}
                aria-invalid={!!erros[campo]}
                aria-describedby={erros[campo] ? `catalogo-${campo}-erro` : undefined}
                placeholder={campo === 'categoria' ? 'Ex.: Impressora' : campo === 'marca' ? 'Ex.: Epson' : 'Ex.: L3250'}
                maxLength={100}
                autoFocus={campo === 'categoria'}
              />
              {erros[campo] && <p id={`catalogo-${campo}-erro`} role="alert" className="text-xs text-crit">{erros[campo]}</p>}
            </div>
          ))}
        </div>
      </form>
    </BaseModal>
  )
}
