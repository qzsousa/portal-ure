import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import {
  atualizarCategoriaFormulario,
  criarCategoriaFormulario,
  type FormularioCategoria,
} from '@/api/formulario'
import { apiError } from '@/utils/apiError'
import { useUiStore } from '@/stores/ui'

interface Props {
  categoria?: FormularioCategoria | null
  ordemSugerida?: number
  fechar: () => void
  salvo: () => void
}

interface Erros {
  nome?: string
  chave?: string
  ordem?: string
}

function slugify(texto: string) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default function CategoriaFormModal({ categoria = null, ordemSugerida = 0, fechar, salvo }: Props) {
  const ui = useUiStore()
  const [form, setForm] = useState({
    nome: categoria?.nome ?? '',
    chave: categoria?.chave ?? '',
    descricao: categoria?.descricao ?? '',
    cor: categoria?.cor || '#081a33',
    ordem: String(categoria?.ordem ?? ordemSugerida),
    ativa: categoria?.ativa ?? true,
  })
  const [chaveTocada, setChaveTocada] = useState(!!categoria)
  const [erros, setErros] = useState<Erros>({})
  const [erroEnvio, setErroEnvio] = useState('')
  const [salvando, setSalvando] = useState(false)

  const validar = () => {
    const novosErros: Erros = {}
    if (!form.nome.trim()) novosErros.nome = 'Informe o nome da categoria.'
    if (form.chave && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.chave)) {
      novosErros.chave = 'Use letras minúsculas, números e hífens, sem espaços.'
    }
    const ordem = Number(form.ordem)
    if (!Number.isInteger(ordem) || ordem < 0) novosErros.ordem = 'Informe um número inteiro maior ou igual a zero.'
    setErros(novosErros)
    return Object.keys(novosErros).length === 0
  }

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!validar()) return
    setSalvando(true)
    setErroEnvio('')
    try {
      const payload = {
        nome: form.nome.trim(),
        chave: form.chave.trim() || undefined,
        descricao: form.descricao.trim() || undefined,
        cor: form.cor || undefined,
        ordem: Number(form.ordem),
        ativa: form.ativa,
      }
      if (categoria) await atualizarCategoriaFormulario(categoria.id, payload)
      else await criarCategoriaFormulario(payload)
      ui.success(categoria ? 'Categoria atualizada.' : 'Categoria criada.')
      salvo()
      fechar()
    } catch (erro) {
      setErroEnvio(apiError(erro, 'Não foi possível salvar a categoria.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <BaseModal
      titulo={categoria ? 'Editar categoria' : 'Nova categoria'}
      aberto
      largura="max-w-2xl"
      fechar={() => { if (!salvando) fechar() }}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-outline" onClick={fechar} disabled={salvando}>Cancelar</button>
          <button type="submit" form="form-categoria" className="btn btn-primary" disabled={salvando}>
            {salvando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {salvando ? 'Salvando...' : categoria ? 'Salvar alterações' : 'Criar categoria'}
          </button>
        </div>
      )}
    >
      <form id="form-categoria" onSubmit={(evento) => { void enviar(evento) }} className="space-y-4" noValidate>
        {erroEnvio && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroEnvio}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="categoria-nome">Nome *</label>
            <input
              id="categoria-nome"
              className="input"
              value={form.nome}
              autoFocus
              maxLength={100}
              onChange={(evento) => {
                const nome = evento.target.value
                setForm((atual) => ({ ...atual, nome, chave: !categoria && !chaveTocada ? slugify(nome) : atual.chave }))
                setErros((atual) => ({ ...atual, nome: undefined }))
              }}
              onBlur={() => { if (!form.nome.trim()) setErros((atual) => ({ ...atual, nome: 'Informe o nome da categoria.' })) }}
              aria-invalid={!!erros.nome}
              aria-describedby={erros.nome ? 'categoria-nome-erro' : undefined}
              placeholder="Ex.: Rede e internet"
            />
            {erros.nome && <p id="categoria-nome-erro" role="alert" className="text-xs text-crit">{erros.nome}</p>}
          </div>
          <div className="field">
            <label htmlFor="categoria-chave">Chave</label>
            <input
              id="categoria-chave"
              className="input font-mono"
              value={form.chave}
              maxLength={80}
              onChange={(evento) => {
                setChaveTocada(true)
                setForm((atual) => ({ ...atual, chave: evento.target.value }))
                setErros((atual) => ({ ...atual, chave: undefined }))
              }}
              onBlur={() => {
                if (form.chave && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.chave)) {
                  setErros((atual) => ({ ...atual, chave: 'Use letras minúsculas, números e hífens, sem espaços.' }))
                }
              }}
              aria-invalid={!!erros.chave}
              aria-describedby={erros.chave ? 'categoria-chave-erro' : 'categoria-chave-ajuda'}
              placeholder="rede-e-internet"
            />
            <p id="categoria-chave-ajuda" className="text-xs text-ink-faint">Identificador único usado nas regras do sistema.</p>
            {erros.chave && <p id="categoria-chave-erro" role="alert" className="text-xs text-crit">{erros.chave}</p>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="categoria-descricao">Descrição <span className="font-normal text-ink-faint">(opcional)</span></label>
          <textarea
            id="categoria-descricao"
            className="input resize-y"
            rows={2}
            maxLength={300}
            value={form.descricao}
            onChange={(evento) => setForm((atual) => ({ ...atual, descricao: evento.target.value }))}
            placeholder="Texto curto exibido na abertura do chamado"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <div className="field">
            <label htmlFor="categoria-cor">Cor de identificação</label>
            <input
              id="categoria-cor"
              type="color"
              className="h-11 w-20 cursor-pointer rounded-xl border border-line-soft bg-paper p-1"
              value={form.cor}
              onChange={(evento) => setForm((atual) => ({ ...atual, cor: evento.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="categoria-ordem">Ordem de exibição</label>
            <input
              id="categoria-ordem"
              type="number"
              min={0}
              step={1}
              className="input"
              value={form.ordem}
              onChange={(evento) => {
                setForm((atual) => ({ ...atual, ordem: evento.target.value }))
                setErros((atual) => ({ ...atual, ordem: undefined }))
              }}
              aria-invalid={!!erros.ordem}
              aria-describedby={erros.ordem ? 'categoria-ordem-erro' : undefined}
            />
            {erros.ordem && <p id="categoria-ordem-erro" role="alert" className="text-xs text-crit">{erros.ordem}</p>}
          </div>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-soft">
          <input
            type="checkbox"
            className="h-5 w-5 accent-accent"
            checked={form.ativa}
            onChange={(evento) => setForm((atual) => ({ ...atual, ativa: evento.target.checked }))}
          />
          Categoria ativa e visível no formulário público
        </label>
      </form>
    </BaseModal>
  )
}
