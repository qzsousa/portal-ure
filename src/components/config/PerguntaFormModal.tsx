import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Loader2, MessageSquareWarning, Plus, Trash2, X } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import {
  atualizarPerguntaFormulario,
  criarPerguntaFormulario,
  type AtualizarPerguntaFormularioPayload,
  type FormularioCategoria,
  type FormularioCondicao,
  type FormularioOpcao,
  type FormularioOpcaoAlerta,
  type FormularioPergunta,
  type FormularioPerguntaTipo,
} from '@/api/formulario'
import { apiError } from '@/utils/apiError'
import { condicoesDe, podeSerOrigem } from '@/utils/formulario'
import { useUiStore } from '@/stores/ui'

interface Props {
  categoria: FormularioCategoria
  pergunta?: FormularioPergunta | null
  ordemSugerida?: number
  fechar: () => void
  salvo: () => void
}

interface OpcaoEdicao {
  rotulo: string
  alerta: FormularioOpcaoAlerta | null
}

type Erros = Record<string, string | undefined>

export default function PerguntaFormModal({ categoria, pergunta = null, ordemSugerida = 0, fechar, salvo }: Props) {
  const ui = useUiStore()
  const [form, setForm] = useState({
    rotulo: pergunta?.rotulo ?? '',
    ajuda: pergunta?.ajuda ?? '',
    tipo: (pergunta?.tipo ?? 'TEXTO') as FormularioPerguntaTipo,
    obrigatoria: pergunta?.obrigatoria ?? false,
    ativa: pergunta?.ativa ?? true,
    ordem: String(pergunta?.ordem ?? ordemSugerida),
  })
  const [opcoes, setOpcoes] = useState<OpcaoEdicao[]>(() =>
    (pergunta?.opcoes ?? []).map((opcao) => ({ rotulo: opcao.rotulo, alerta: opcao.alerta ? { ...opcao.alerta } : null })))
  const [condicoes, setCondicoes] = useState<FormularioCondicao[]>(() =>
    pergunta ? condicoesDe(pergunta).map((condicao) => ({ ...condicao })) : [])
  const [erros, setErros] = useState<Erros>({})
  const [erroEnvio, setErroEnvio] = useState('')
  const [salvando, setSalvando] = useState(false)

  const origens = podeSerOrigem(categoria.perguntas ?? [], categoria.id, pergunta?.id ?? null)
  const limparErro = (chave: string) => setErros((atual) => ({ ...atual, [chave]: undefined }))
  const alterarOpcao = (indice: number, valor: Partial<OpcaoEdicao>) => {
    setOpcoes((atual) => atual.map((opcao, posicao) => posicao === indice ? { ...opcao, ...valor } : opcao))
    limparErro(`opcao-${indice}`)
    limparErro('opcoes')
  }
  const alterarAlerta = (indice: number, valor: Partial<FormularioOpcaoAlerta>) => {
    setOpcoes((atual) => atual.map((opcao, posicao) => {
      if (posicao !== indice || !opcao.alerta) return opcao
      return { ...opcao, alerta: { ...opcao.alerta, ...valor } }
    }))
    limparErro(`alerta-${indice}`)
    limparErro(`link-${indice}`)
  }
  const alterarCondicao = (indice: number, valor: Partial<FormularioCondicao>) => {
    setCondicoes((atual) => atual.map((condicao, posicao) => posicao === indice ? { ...condicao, ...valor } : condicao))
    limparErro(`condicao-${indice}`)
    limparErro('condicoes')
  }
  const moverOpcao = (indice: number, delta: number) => {
    const destino = indice + delta
    if (destino < 0 || destino >= opcoes.length) return
    setOpcoes((atual) => {
      const nova = [...atual]
      const [movida] = nova.splice(indice, 1)
      if (movida) nova.splice(destino, 0, movida)
      return nova
    })
  }

  const validar = () => {
    const novosErros: Erros = {}
    if (!form.rotulo.trim()) novosErros.rotulo = 'Informe o rótulo da pergunta.'
    const ordem = Number(form.ordem)
    if (!Number.isInteger(ordem) || ordem < 0) novosErros.ordem = 'Informe um número inteiro maior ou igual a zero.'
    if (form.tipo === 'OPCOES') {
      if (!opcoes.length) novosErros.opcoes = 'Adicione ao menos uma opção de resposta.'
      const rotulos = new Set<string>()
      opcoes.forEach((opcao, indice) => {
        const rotulo = opcao.rotulo.trim()
        if (!rotulo) novosErros[`opcao-${indice}`] = 'Informe o rótulo ou remova esta opção.'
        else if (rotulos.has(rotulo.toLocaleLowerCase('pt-BR'))) novosErros[`opcao-${indice}`] = 'Esta opção está repetida.'
        rotulos.add(rotulo.toLocaleLowerCase('pt-BR'))
        if (opcao.alerta && !opcao.alerta.texto.trim()) novosErros[`alerta-${indice}`] = 'Informe o texto do alerta.'
        if (opcao.alerta && (!!opcao.alerta.linkRotulo?.trim() !== !!opcao.alerta.linkUrl?.trim())) {
          novosErros[`link-${indice}`] = 'Preencha o rótulo e a URL do link, ou deixe ambos vazios.'
        }
        if (opcao.alerta?.linkUrl?.trim()) {
          try {
            const url = new URL(opcao.alerta.linkUrl.trim())
            if (!['http:', 'https:'].includes(url.protocol)) novosErros[`link-${indice}`] = 'Use uma URL HTTP ou HTTPS válida.'
          } catch {
            novosErros[`link-${indice}`] = 'Informe uma URL válida, incluindo https://.'
          }
        }
      })
    }
    const chavesCondicoes = new Set<string>()
    condicoes.forEach((condicao, indice) => {
      if (!condicao.perguntaId) novosErros[`condicao-${indice}`] = 'Escolha a pergunta de origem.'
      const chave = `${condicao.perguntaId}::${condicao.opcao}`
      if (chavesCondicoes.has(chave)) novosErros[`condicao-${indice}`] = 'Esta condição está repetida.'
      chavesCondicoes.add(chave)
    })
    setErros(novosErros)
    return Object.keys(novosErros).length === 0
  }

  const montarOpcoes = (): FormularioOpcao[] => opcoes.map((opcao) => {
    const resultado: FormularioOpcao = { rotulo: opcao.rotulo.trim() }
    if (opcao.alerta) {
      const alerta: FormularioOpcaoAlerta = {
        texto: opcao.alerta.texto.trim(),
        tipo: opcao.alerta.tipo,
      }
      if (opcao.alerta.encerra) alerta.encerra = true
      if (opcao.alerta.exigeAnexo) alerta.exigeAnexo = true
      if (opcao.alerta.linkRotulo?.trim() && opcao.alerta.linkUrl?.trim()) {
        alerta.linkRotulo = opcao.alerta.linkRotulo.trim()
        alerta.linkUrl = opcao.alerta.linkUrl.trim()
      }
      resultado.alerta = alerta
    }
    return resultado
  })

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (!validar()) return
    setSalvando(true)
    setErroEnvio('')
    const payload: AtualizarPerguntaFormularioPayload = {
      rotulo: form.rotulo.trim(),
      ajuda: form.ajuda.trim(),
      tipo: form.tipo,
      obrigatoria: form.obrigatoria,
      ativa: form.ativa,
      ordem: Number(form.ordem),
      opcoes: form.tipo === 'OPCOES' ? montarOpcoes() : [],
      condicoes: condicoes.map((condicao) => ({ perguntaId: condicao.perguntaId, opcao: condicao.opcao })),
    }
    try {
      if (pergunta) await atualizarPerguntaFormulario(pergunta.id, payload)
      else await criarPerguntaFormulario({ ...payload, categoriaId: categoria.id, rotulo: form.rotulo.trim(), tipo: form.tipo })
      ui.success(pergunta ? 'Pergunta atualizada.' : 'Pergunta criada.')
      salvo()
      fechar()
    } catch (erro) {
      setErroEnvio(apiError(erro, 'Não foi possível salvar a pergunta.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <BaseModal
      titulo={pergunta ? 'Editar pergunta' : `Nova pergunta — ${categoria.nome}`}
      aberto
      largura="max-w-4xl"
      fechar={() => { if (!salvando) fechar() }}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-outline" onClick={fechar} disabled={salvando}>Cancelar</button>
          <button type="submit" form="form-pergunta" className="btn btn-primary" disabled={salvando}>
            {salvando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {salvando ? 'Salvando...' : pergunta ? 'Salvar alterações' : 'Adicionar pergunta'}
          </button>
        </div>
      )}
    >
      <form id="form-pergunta" onSubmit={(evento) => { void enviar(evento) }} className="space-y-5" noValidate>
        {erroEnvio && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroEnvio}</div>}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="field md:col-span-2">
            <label htmlFor="pergunta-rotulo">Rótulo da pergunta *</label>
            <input
              id="pergunta-rotulo"
              className="input"
              value={form.rotulo}
              autoFocus
              maxLength={250}
              onChange={(evento) => {
                setForm((atual) => ({ ...atual, rotulo: evento.target.value }))
                limparErro('rotulo')
              }}
              onBlur={() => { if (!form.rotulo.trim()) setErros((atual) => ({ ...atual, rotulo: 'Informe o rótulo da pergunta.' })) }}
              aria-invalid={!!erros.rotulo}
              aria-describedby={erros.rotulo ? 'pergunta-rotulo-erro' : undefined}
              placeholder="Ex.: Qual o tipo de problema?"
            />
            {erros.rotulo && <p id="pergunta-rotulo-erro" role="alert" className="text-xs text-crit">{erros.rotulo}</p>}
          </div>
          <div className="field md:col-span-2">
            <label htmlFor="pergunta-ajuda">Texto de ajuda <span className="font-normal text-ink-faint">(opcional)</span></label>
            <textarea
              id="pergunta-ajuda"
              className="input resize-y"
              rows={2}
              maxLength={500}
              value={form.ajuda}
              onChange={(evento) => setForm((atual) => ({ ...atual, ajuda: evento.target.value }))}
              placeholder="Orientação exibida abaixo da pergunta"
            />
          </div>
          <div className="field">
            <label htmlFor="pergunta-tipo">Tipo de resposta *</label>
            <select
              id="pergunta-tipo"
              className="select-input"
              value={form.tipo}
              onChange={(evento) => {
                const tipo = evento.target.value as FormularioPerguntaTipo
                setForm((atual) => ({ ...atual, tipo }))
                if (tipo === 'OPCOES' && !opcoes.length) setOpcoes([{ rotulo: '', alerta: null }])
                limparErro('opcoes')
              }}
            >
              <option value="OPCOES">Opções (escolha única)</option>
              <option value="TEXTO">Texto (linha única)</option>
              <option value="TEXTO_LONGO">Texto longo (parágrafo)</option>
              <option value="ESCOLA">Escola (lista de unidades)</option>
              <option value="ARQUIVO">Anexo (foto ou PDF)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pergunta-ordem">Ordem de exibição</label>
            <input
              id="pergunta-ordem"
              type="number"
              min={0}
              step={1}
              className="input"
              value={form.ordem}
              onChange={(evento) => {
                setForm((atual) => ({ ...atual, ordem: evento.target.value }))
                limparErro('ordem')
              }}
              aria-invalid={!!erros.ordem}
              aria-describedby={erros.ordem ? 'pergunta-ordem-erro' : undefined}
            />
            {erros.ordem && <p id="pergunta-ordem-erro" role="alert" className="text-xs text-crit">{erros.ordem}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-soft">
            <input type="checkbox" className="h-5 w-5 accent-accent" checked={form.obrigatoria} onChange={(evento) => setForm((atual) => ({ ...atual, obrigatoria: evento.target.checked }))} />
            Resposta obrigatória
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-soft">
            <input type="checkbox" className="h-5 w-5 accent-accent" checked={form.ativa} onChange={(evento) => setForm((atual) => ({ ...atual, ativa: evento.target.checked }))} />
            Pergunta ativa
          </label>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-line-soft p-4">
          <legend className="px-2 text-sm font-semibold text-ink">Exibição condicional</legend>
          <p className="text-xs text-ink-faint">Sem condições, a pergunta aparece sempre. Com condições, basta uma delas ser atendida.</p>
          {condicoes.map((condicao, indice) => {
            const origem = origens.find((item) => item.id === condicao.perguntaId)
            return (
              <div key={indice} className="space-y-1">
                <div className="grid items-start gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <select
                    className="select-input"
                    aria-label={`Pergunta de origem da condição ${indice + 1}`}
                    value={condicao.perguntaId}
                    onChange={(evento) => alterarCondicao(indice, { perguntaId: evento.target.value, opcao: '' })}
                    aria-invalid={!!erros[`condicao-${indice}`]}
                  >
                    <option value="">Selecione a pergunta</option>
                    {origens.map((item) => <option key={item.id} value={item.id}>{item.rotulo}</option>)}
                  </select>
                  <select
                    className="select-input"
                    aria-label={`Resposta da condição ${indice + 1}`}
                    value={condicao.opcao}
                    disabled={!condicao.perguntaId}
                    onChange={(evento) => alterarCondicao(indice, { opcao: evento.target.value })}
                  >
                    <option value="">Qualquer resposta</option>
                    {(origem?.opcoes ?? []).map((opcao, posicao) => <option key={`${opcao.rotulo}-${posicao}`} value={opcao.rotulo}>{opcao.rotulo}</option>)}
                  </select>
                  <button type="button" className="icon-button text-crit" aria-label={`Remover condição ${indice + 1}`} onClick={() => setCondicoes((atual) => atual.filter((_, posicao) => posicao !== indice))}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {erros[`condicao-${indice}`] && <p role="alert" className="text-xs text-crit">{erros[`condicao-${indice}`]}</p>}
              </div>
            )
          })}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setCondicoes((atual) => [...atual, { perguntaId: '', opcao: '' }])} disabled={!origens.length}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar condição
            </button>
            {condicoes.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => { setCondicoes([]); limparErro('condicoes') }}>Exibir sempre</button>}
          </div>
          {!origens.length && <p className="text-xs text-ink-faint">Cadastre outra pergunta de opções nesta categoria para criar condições.</p>}
        </fieldset>

        {form.tipo === 'OPCOES' && (
          <fieldset className="space-y-3 rounded-xl border border-line-soft p-4">
            <legend className="px-2 text-sm font-semibold text-ink">Opções de resposta *</legend>
            {erros.opcoes && <p role="alert" className="text-xs text-crit">{erros.opcoes}</p>}
            {opcoes.map((opcao, indice) => (
              <div key={indice} className="space-y-2 rounded-xl bg-paper-muted p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="flex">
                    <button type="button" className="icon-button" aria-label={`Mover opção ${indice + 1} para cima`} disabled={indice === 0} onClick={() => moverOpcao(indice, -1)}>
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-button" aria-label={`Mover opção ${indice + 1} para baixo`} disabled={indice === opcoes.length - 1} onClick={() => moverOpcao(indice, 1)}>
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="min-w-48 flex-1">
                    <label className="sr-only" htmlFor={`opcao-${indice}`}>Rótulo da opção {indice + 1}</label>
                    <input
                      id={`opcao-${indice}`}
                      className="input"
                      value={opcao.rotulo}
                      maxLength={150}
                      onChange={(evento) => alterarOpcao(indice, { rotulo: evento.target.value })}
                      placeholder={`Opção ${indice + 1}`}
                      aria-invalid={!!erros[`opcao-${indice}`]}
                    />
                    {erros[`opcao-${indice}`] && <p role="alert" className="mt-1 text-xs text-crit">{erros[`opcao-${indice}`]}</p>}
                  </div>
                  <button
                    type="button"
                    className={`icon-button ${opcao.alerta ? 'bg-warn-soft text-warn' : ''}`}
                    aria-label={opcao.alerta ? `Remover alerta da opção ${indice + 1}` : `Adicionar alerta à opção ${indice + 1}`}
                    aria-pressed={!!opcao.alerta}
                    onClick={() => alterarOpcao(indice, { alerta: opcao.alerta ? null : { texto: '', tipo: 'aviso' } })}
                  >
                    <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-button text-crit" aria-label={`Remover opção ${indice + 1}`} onClick={() => setOpcoes((atual) => atual.filter((_, posicao) => posicao !== indice))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {opcao.alerta && (
                  <div className="space-y-3 rounded-xl border-l-2 border-warn bg-paper p-3">
                    <div className="field">
                      <label htmlFor={`alerta-${indice}`}>Texto do alerta *</label>
                      <textarea id={`alerta-${indice}`} className="input resize-y" rows={2} value={opcao.alerta.texto} onChange={(evento) => alterarAlerta(indice, { texto: evento.target.value })} aria-invalid={!!erros[`alerta-${indice}`]} />
                      {erros[`alerta-${indice}`] && <p role="alert" className="text-xs text-crit">{erros[`alerta-${indice}`]}</p>}
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      <select className="select-input" aria-label={`Tipo do alerta da opção ${indice + 1}`} value={opcao.alerta.tipo} onChange={(evento) => alterarAlerta(indice, { tipo: evento.target.value as 'info' | 'aviso' })}>
                        <option value="info">Informativo</option>
                        <option value="aviso">Aviso</option>
                      </select>
                      <label className="flex min-h-11 items-center gap-2 text-xs text-ink-soft"><input type="checkbox" className="h-5 w-5 accent-accent" checked={!!opcao.alerta.encerra} onChange={(evento) => alterarAlerta(indice, { encerra: evento.target.checked })} /> Bloqueia o avanço</label>
                      <label className="flex min-h-11 items-center gap-2 text-xs text-ink-soft"><input type="checkbox" className="h-5 w-5 accent-accent" checked={!!opcao.alerta.exigeAnexo} onChange={(evento) => alterarAlerta(indice, { exigeAnexo: evento.target.checked })} /> Exige anexo</label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input className="input" aria-label={`Rótulo do link da opção ${indice + 1}`} placeholder="Rótulo do link (opcional)" value={opcao.alerta.linkRotulo ?? ''} onChange={(evento) => alterarAlerta(indice, { linkRotulo: evento.target.value })} />
                      <input className="input" type="url" aria-label={`URL do link da opção ${indice + 1}`} placeholder="https://..." value={opcao.alerta.linkUrl ?? ''} onChange={(evento) => alterarAlerta(indice, { linkUrl: evento.target.value })} />
                    </div>
                    {erros[`link-${indice}`] && <p role="alert" className="text-xs text-crit">{erros[`link-${indice}`]}</p>}
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-outline" onClick={() => setOpcoes((atual) => [...atual, { rotulo: '', alerta: null }])}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar opção
            </button>
          </fieldset>
        )}
      </form>
    </BaseModal>
  )
}
