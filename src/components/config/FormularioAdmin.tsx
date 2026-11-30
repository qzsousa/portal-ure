import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileQuestion,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import CategoriaFormModal from './CategoriaFormModal'
import PerguntaFormModal from './PerguntaFormModal'
import {
  atualizarCategoriaFormulario,
  atualizarPerguntaFormulario,
  excluirCategoriaFormulario,
  excluirPerguntaFormulario,
  listarCategoriasFormulario,
  type FormularioCategoria,
  type FormularioPergunta,
  type FormularioPerguntaTipo,
} from '@/api/formulario'
import { apiError } from '@/utils/apiError'
import { condicoesDe, rotuloDaOrigem } from '@/utils/formulario'
import { useUiStore } from '@/stores/ui'

const rotulosTipo: Record<FormularioPerguntaTipo, string> = {
  OPCOES: 'Opções',
  TEXTO: 'Texto',
  TEXTO_LONGO: 'Texto longo',
  ESCOLA: 'Escola',
  ARQUIVO: 'Anexo',
}

type AcaoLote = 'ativar' | 'desativar' | 'excluir'

export default function FormularioAdmin() {
  const ui = useUiStore()
  const [categorias, setCategorias] = useState<FormularioCategoria[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [erroAcao, setErroAcao] = useState('')
  const [processando, setProcessando] = useState('')
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set())
  const [expandidas, setExpandidas] = useState<Set<string>>(new Set())
  const [modalCategoria, setModalCategoria] = useState<{ categoria: FormularioCategoria | null } | null>(null)
  const [modalPergunta, setModalPergunta] = useState<{
    categoria: FormularioCategoria
    pergunta: FormularioPergunta | null
  } | null>(null)

  const carregar = useCallback(async (mostrarCarregamento = false) => {
    if (mostrarCarregamento) setCarregando(true)
    setErroCarga('')
    try {
      setCategorias(await listarCategoriasFormulario())
    } catch (erro) {
      setErroCarga(apiError(erro, 'Não foi possível carregar o formulário.'))
    } finally {
      if (mostrarCarregamento) setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar(true) }, [carregar])

  const ordenadas = useMemo(() =>
    [...categorias].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR')), [categorias])
  const perguntasDe = (categoria: FormularioCategoria) =>
    [...(categoria.perguntas ?? [])].sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id))
  const proximaOrdem = (categoria: FormularioCategoria) =>
    (categoria.perguntas ?? []).reduce((maior, pergunta) => Math.max(maior, pergunta.ordem), 0) + 1
  const alternarSelecao = (id: string) => {
    setSelecionadas((atual) => {
      const nova = new Set(atual)
      if (nova.has(id)) nova.delete(id)
      else nova.add(id)
      return nova
    })
  }
  const alternarExpansao = (id: string) => {
    setExpandidas((atual) => {
      const nova = new Set(atual)
      if (nova.has(id)) nova.delete(id)
      else nova.add(id)
      return nova
    })
  }

  const executarLote = async (acao: AcaoLote) => {
    const ids = [...selecionadas]
    if (!ids.length) return
    const nomes = ordenadas.filter((categoria) => selecionadas.has(categoria.id)).map((categoria) => categoria.nome)
    if (acao === 'excluir' && !window.confirm(
      `Excluir ${ids.length} categoria${ids.length === 1 ? '' : 's'} (${nomes.join(', ')})? Todas as perguntas delas também serão apagadas. Esta ação não pode ser desfeita.`)) return
    setProcessando(`lote-${acao}`)
    setErroAcao('')
    const resultados = await Promise.allSettled(ids.map((id) => {
      if (acao === 'excluir') return excluirCategoriaFormulario(id)
      return atualizarCategoriaFormulario(id, { ativa: acao === 'ativar' })
    }))
    const falhas = ids.filter((_, indice) => resultados[indice]?.status === 'rejected')
    const sucesso = ids.length - falhas.length
    setSelecionadas(new Set(falhas))
    await carregar()
    if (sucesso) ui.success(`${sucesso} categoria${sucesso === 1 ? '' : 's'} ${acao === 'excluir' ? 'excluída' : acao === 'ativar' ? 'ativada' : 'desativada'}${sucesso === 1 ? '' : 's'}.`)
    if (falhas.length) {
      const primeira = resultados.find((resultado) => resultado.status === 'rejected') as PromiseRejectedResult | undefined
      const mensagem = apiError(primeira?.reason, `${falhas.length} categoria${falhas.length === 1 ? '' : 's'} não puderam ser processadas.`)
      setErroAcao(mensagem)
      ui.error(mensagem)
    }
    setProcessando('')
  }

  const alterarStatusCategoria = async (categoria: FormularioCategoria) => {
    setProcessando(`categoria-${categoria.id}`)
    setErroAcao('')
    try {
      await atualizarCategoriaFormulario(categoria.id, { ativa: !categoria.ativa })
      ui.success(`Categoria ${categoria.ativa ? 'desativada' : 'ativada'}.`)
      await carregar()
    } catch (erro) {
      setErroAcao(apiError(erro, 'Não foi possível alterar a categoria.'))
    } finally {
      setProcessando('')
    }
  }

  const excluirCategoria = async (categoria: FormularioCategoria) => {
    if (!window.confirm(`Excluir a categoria "${categoria.nome}"? Todas as ${categoria.perguntas?.length ?? 0} perguntas dela também serão apagadas.`)) return
    setProcessando(`categoria-${categoria.id}`)
    setErroAcao('')
    try {
      await excluirCategoriaFormulario(categoria.id)
      setSelecionadas((atual) => { const nova = new Set(atual); nova.delete(categoria.id); return nova })
      ui.success('Categoria excluída.')
      await carregar()
    } catch (erro) {
      setErroAcao(apiError(erro, 'Não foi possível excluir a categoria.'))
    } finally {
      setProcessando('')
    }
  }

  const alterarStatusPergunta = async (pergunta: FormularioPergunta) => {
    setProcessando(`pergunta-${pergunta.id}`)
    setErroAcao('')
    try {
      await atualizarPerguntaFormulario(pergunta.id, { ativa: !pergunta.ativa })
      ui.success(`Pergunta ${pergunta.ativa ? 'desativada' : 'ativada'}.`)
      await carregar()
    } catch (erro) {
      setErroAcao(apiError(erro, 'Não foi possível alterar a pergunta.'))
    } finally {
      setProcessando('')
    }
  }

  const excluirPergunta = async (pergunta: FormularioPergunta) => {
    if (!window.confirm(`Excluir a pergunta "${pergunta.rotulo}"?`)) return
    setProcessando(`pergunta-${pergunta.id}`)
    setErroAcao('')
    try {
      await excluirPerguntaFormulario(pergunta.id)
      ui.success('Pergunta excluída.')
      await carregar()
    } catch (erro) {
      setErroAcao(apiError(erro, 'Não foi possível excluir a pergunta.'))
    } finally {
      setProcessando('')
    }
  }

  const moverPergunta = async (categoria: FormularioCategoria, indice: number, delta: number) => {
    const lista = perguntasDe(categoria)
    const destino = indice + delta
    if (destino < 0 || destino >= lista.length) return
    const nova = [...lista]
    const [movida] = nova.splice(indice, 1)
    if (!movida) return
    nova.splice(destino, 0, movida)
    const mudancas = nova.map((pergunta, posicao) => ({ pergunta, ordem: posicao + 1 })).filter((item) => item.pergunta.ordem !== item.ordem)
    if (!mudancas.length) return
    setProcessando(`ordem-${categoria.id}`)
    setErroAcao('')
    const resultados = await Promise.allSettled(mudancas.map((item) => atualizarPerguntaFormulario(item.pergunta.id, { ordem: item.ordem })))
    const falha = resultados.find((resultado) => resultado.status === 'rejected') as PromiseRejectedResult | undefined
    await carregar()
    if (falha) setErroAcao(apiError(falha.reason, 'Não foi possível reordenar todas as perguntas.'))
    else ui.success('Ordem das perguntas atualizada.')
    setProcessando('')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Estrutura do formulário público</h2>
          <p className="mt-1 text-sm text-ink-soft">Gerencie categorias, perguntas, opções e regras de exibição usadas na abertura de chamados.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline" onClick={() => { void carregar(true) }} disabled={carregando || !!processando}>
            <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} aria-hidden="true" /> Atualizar
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setModalCategoria({ categoria: null })} disabled={!!processando}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Nova categoria
          </button>
        </div>
      </div>

      {erroAcao && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroAcao}</div>}
      {selecionadas.size > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-accent/20 bg-accent-soft/30 p-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
          <span className="text-sm font-semibold text-ink">{selecionadas.size} categoria{selecionadas.size === 1 ? '' : 's'} selecionada{selecionadas.size === 1 ? '' : 's'}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline" disabled={!!processando} onClick={() => { void executarLote('ativar') }}><Check className="h-4 w-4" aria-hidden="true" /> Ativar</button>
            <button type="button" className="btn btn-outline" disabled={!!processando} onClick={() => { void executarLote('desativar') }}><EyeOff className="h-4 w-4" aria-hidden="true" /> Desativar</button>
            <button type="button" className="btn btn-outline text-crit" disabled={!!processando} onClick={() => { void executarLote('excluir') }}>
              {processando === 'lote-excluir' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />} Excluir
            </button>
          </div>
        </div>
      )}

      {carregando ? (
        <div className="space-y-2" aria-label="Carregando categorias" aria-busy="true">
          {Array.from({ length: 4 }).map((_, indice) => <div key={indice} className="skeleton h-16 w-full" />)}
        </div>
      ) : erroCarga ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-crit/20 bg-crit-soft p-6 text-center">
          <p className="text-sm text-crit">{erroCarga}</p>
          <button type="button" className="btn btn-outline" onClick={() => { void carregar(true) }}>Tentar novamente</button>
        </div>
      ) : !ordenadas.length ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-soft px-6 py-10 text-center">
          <FileQuestion className="h-10 w-10 text-ink-faint" aria-hidden="true" />
          <div><p className="font-semibold text-ink">Nenhuma categoria cadastrada</p><p className="mt-1 text-sm text-ink-soft">Crie a primeira categoria para montar o formulário público.</p></div>
          <button type="button" className="btn btn-primary" onClick={() => setModalCategoria({ categoria: null })}><Plus className="h-4 w-4" aria-hidden="true" /> Nova categoria</button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line-soft">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <caption className="sr-only">Categorias e perguntas do formulário público</caption>
            <thead className="bg-paper-muted text-xs text-ink-soft">
              <tr>
                <th scope="col" className="w-14 px-3 py-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-accent"
                    aria-label="Selecionar todas as categorias"
                    checked={ordenadas.length > 0 && selecionadas.size === ordenadas.length}
                    onChange={(evento) => setSelecionadas(evento.target.checked ? new Set(ordenadas.map((categoria) => categoria.id)) : new Set())}
                  />
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">Categoria</th>
                <th scope="col" className="px-3 py-3 font-semibold">Perguntas</th>
                <th scope="col" className="px-3 py-3 font-semibold">Ordem</th>
                <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {ordenadas.map((categoria) => {
                const perguntas = perguntasDe(categoria)
                const aberta = expandidas.has(categoria.id)
                return (
                  <FragmentCategoria
                    key={categoria.id}
                    categoria={categoria}
                    perguntas={perguntas}
                    aberta={aberta}
                    selecionada={selecionadas.has(categoria.id)}
                    processando={processando}
                    alternarSelecao={() => alternarSelecao(categoria.id)}
                    alternarExpansao={() => alternarExpansao(categoria.id)}
                    editarCategoria={() => setModalCategoria({ categoria })}
                    excluirCategoria={() => { void excluirCategoria(categoria) }}
                    alterarStatusCategoria={() => { void alterarStatusCategoria(categoria) }}
                    novaPergunta={() => setModalPergunta({ categoria, pergunta: null })}
                    editarPergunta={(pergunta) => setModalPergunta({ categoria, pergunta })}
                    excluirPergunta={(pergunta) => { void excluirPergunta(pergunta) }}
                    alterarStatusPergunta={(pergunta) => { void alterarStatusPergunta(pergunta) }}
                    moverPergunta={(indice, delta) => { void moverPergunta(categoria, indice, delta) }}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalCategoria && (
        <CategoriaFormModal
          categoria={modalCategoria.categoria}
          ordemSugerida={ordenadas.reduce((maior, categoria) => Math.max(maior, categoria.ordem), 0) + 1}
          fechar={() => setModalCategoria(null)}
          salvo={() => { void carregar() }}
        />
      )}
      {modalPergunta && (
        <PerguntaFormModal
          categoria={modalPergunta.categoria}
          pergunta={modalPergunta.pergunta}
          ordemSugerida={proximaOrdem(modalPergunta.categoria)}
          fechar={() => setModalPergunta(null)}
          salvo={() => { void carregar() }}
        />
      )}
    </div>
  )
}

interface FragmentCategoriaProps {
  categoria: FormularioCategoria
  perguntas: FormularioPergunta[]
  aberta: boolean
  selecionada: boolean
  processando: string
  alternarSelecao: () => void
  alternarExpansao: () => void
  editarCategoria: () => void
  excluirCategoria: () => void
  alterarStatusCategoria: () => void
  novaPergunta: () => void
  editarPergunta: (pergunta: FormularioPergunta) => void
  excluirPergunta: (pergunta: FormularioPergunta) => void
  alterarStatusPergunta: (pergunta: FormularioPergunta) => void
  moverPergunta: (indice: number, delta: number) => void
}

function FragmentCategoria(props: FragmentCategoriaProps) {
  const { categoria, perguntas, aberta, selecionada, processando } = props
  return (
    <>
      <tr className={selecionada ? 'bg-accent-soft/20' : 'bg-paper'}>
        <td className="px-3 py-3"><input type="checkbox" className="h-5 w-5 accent-accent" aria-label={`Selecionar categoria ${categoria.nome}`} checked={selecionada} onChange={props.alternarSelecao} /></td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-3">
            <button type="button" className="icon-button h-9 min-h-9 w-9" onClick={props.alternarExpansao} aria-expanded={aberta} aria-label={`${aberta ? 'Recolher' : 'Exibir'} perguntas de ${categoria.nome}`}>
              {aberta ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
            </button>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: categoria.cor || '#2563eb' }} aria-hidden="true" />
            <div className="min-w-0"><p className="font-semibold text-ink">{categoria.nome}</p><code className="text-xs text-ink-faint">{categoria.chave}</code>{categoria.descricao && <p className="mt-1 max-w-md truncate text-xs text-ink-soft" title={categoria.descricao}>{categoria.descricao}</p>}</div>
          </div>
        </td>
        <td className="px-3 py-3 text-ink-soft">{perguntas.length}</td>
        <td className="px-3 py-3 font-mono text-xs text-ink-soft">{categoria.ordem}</td>
        <td className="px-3 py-3"><span className={`pill ${categoria.ativa ? 'pill-good' : 'bg-paper-muted text-ink-soft'}`}>{categoria.ativa ? 'Ativa' : 'Inativa'}</span></td>
        <td className="px-3 py-2">
          <div className="flex justify-end gap-1">
            <button type="button" className="icon-button" title={categoria.ativa ? 'Desativar categoria' : 'Ativar categoria'} aria-label={categoria.ativa ? `Desativar ${categoria.nome}` : `Ativar ${categoria.nome}`} disabled={!!processando} onClick={props.alterarStatusCategoria}>
              {processando === `categoria-${categoria.id}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : categoria.ativa ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button type="button" className="icon-button" title="Editar categoria" aria-label={`Editar ${categoria.nome}`} disabled={!!processando} onClick={props.editarCategoria}><Pencil className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" className="icon-button text-crit" title="Excluir categoria e perguntas" aria-label={`Excluir ${categoria.nome}`} disabled={!!processando} onClick={props.excluirCategoria}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </td>
      </tr>
      {aberta && (
        <tr className="bg-paper-muted/60">
          <td colSpan={6} className="px-5 py-4">
            <div className="space-y-3">
              {perguntas.length ? perguntas.map((pergunta, indice) => {
                const condicoes = condicoesDe(pergunta)
                return (
                  <div key={pergunta.id} className="flex flex-col gap-3 rounded-xl border border-line-soft bg-paper p-3 lg:flex-row lg:items-center">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-muted font-mono text-xs font-bold text-ink-soft">{indice + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-ink">{pergunta.rotulo}</strong>
                        <span className="pill bg-blue-soft text-blue">{rotulosTipo[pergunta.tipo]}</span>
                        {pergunta.obrigatoria && <span className="pill bg-accent-soft text-accent">Obrigatória</span>}
                        <span className={`pill ${pergunta.ativa ? 'pill-good' : 'bg-paper-muted text-ink-soft'}`}>{pergunta.ativa ? 'Ativa' : 'Inativa'}</span>
                      </div>
                      {pergunta.ajuda && <p className="mt-1 text-xs text-ink-soft">{pergunta.ajuda}</p>}
                      {condicoes.length > 0 && <p className="mt-1 text-xs text-blue">Exibida se {condicoes.map((condicao) => `“${rotuloDaOrigem(perguntas, condicao.perguntaId)}” = “${condicao.opcao || 'qualquer resposta'}”`).join(' ou ')}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <button type="button" className="icon-button" aria-label={`Mover "${pergunta.rotulo}" para cima`} disabled={indice === 0 || !!processando} onClick={() => props.moverPergunta(indice, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                      <button type="button" className="icon-button" aria-label={`Mover "${pergunta.rotulo}" para baixo`} disabled={indice === perguntas.length - 1 || !!processando} onClick={() => props.moverPergunta(indice, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                      <button type="button" className="icon-button" aria-label={`${pergunta.ativa ? 'Desativar' : 'Ativar'} pergunta ${pergunta.rotulo}`} disabled={!!processando} onClick={() => props.alterarStatusPergunta(pergunta)}>{pergunta.ativa ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}</button>
                      <button type="button" className="icon-button" aria-label={`Editar pergunta ${pergunta.rotulo}`} disabled={!!processando} onClick={() => props.editarPergunta(pergunta)}><Pencil className="h-4 w-4" aria-hidden="true" /></button>
                      <button type="button" className="icon-button text-crit" aria-label={`Excluir pergunta ${pergunta.rotulo}`} disabled={!!processando} onClick={() => props.excluirPergunta(pergunta)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                    </div>
                  </div>
                )
              }) : <p className="rounded-xl border border-dashed border-line-soft p-5 text-center text-sm text-ink-soft">Nenhuma pergunta nesta categoria.</p>}
              <button type="button" className="btn btn-outline border-dashed" onClick={props.novaPergunta} disabled={!!processando}><Plus className="h-4 w-4" aria-hidden="true" /> Nova pergunta</button>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
