import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Copy, FileText, Loader2, Paperclip, Send, X,
} from 'lucide-react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { condicaoSatisfeita, condicoesDe } from '@/utils/formulario'
import { validarArquivo, validarArquivos, ACCEPT_ANEXO } from '@/utils/anexos'
import {
  criarChamadoPublico, getFormularioPublico, listarCategoriasEquipamento, listarEscolasPublico,
  listarMarcasEquipamento, listarModelosEquipamento,
  type FormularioCategoria, type FormularioOpcao, type FormularioPergunta, type NovoChamadoPayload,
} from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'

const OUTRO = 'Outro (descrever)'

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
function formatarTamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
function emailValido(v: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) }

export default function NovoChamadoView() {
  const ui = useUiStore()
  const [sp] = useSearchParams()

  const [passo, setPasso] = useState<0 | 1 | 2 | 3>(0)
  const [formulario, setFormulario] = useState<FormularioCategoria[]>([])
  const [carregandoFormulario, setCarregandoFormulario] = useState(true)
  const [erroFormulario, setErroFormulario] = useState('')

  const [respostas, setRespostas] = useState<Record<string, string>>({})
  const [outrosTextos, setOutrosTextos] = useState<Record<string, string>>({})
  const [anexosPergunta, setAnexosPergunta] = useState<Record<string, File | null>>({})

  const [categoriaSelecionada, setCategoriaSelecionada] = useState<FormularioCategoria | null>(null)
  const corCategoria = categoriaSelecionada?.cor?.trim() || 'var(--blue)'

  const [eqCategorias, setEqCategorias] = useState<string[]>([])
  const [eqMarcas, setEqMarcas] = useState<string[]>([])
  const [eqModelos, setEqModelos] = useState<string[]>([])
  const [eqCategoria, setEqCategoria] = useState('')
  const [eqMarca, setEqMarca] = useState('')
  const [eqModelo, setEqModelo] = useState('')
  const [eqMarcaCustom, setEqMarcaCustom] = useState('')
  const [eqModeloCustom, setEqModeloCustom] = useState('')
  const [eqPatrimonios, setEqPatrimonios] = useState('')
  const [carregandoEquip, setCarregandoEquip] = useState(false)

  const [escolas, setEscolas] = useState<string[]>([])
  const [ident, setIdent] = useState({ nome: '', cargo: '', email: '', escola: '', descricaoAdicional: '', urgencia: '' as '' | 'Baixa' | 'Média' | 'Alta' })
  const [anexo, setAnexo] = useState<File | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [protocolo, setProtocolo] = useState('')
  const [protocoloCopiado, setProtocoloCopiado] = useState(false)

  useEffect(() => {
    let alive = true
    setCarregandoFormulario(true)
    getFormularioPublico().then((f) => { if (alive) setFormulario(f) })
      .catch((e) => { if (alive) setErroFormulario(apiError(e, 'Não foi possível carregar o formulário.')) })
      .finally(() => { if (alive) setCarregandoFormulario(false) })
    listarEscolasPublico().then((e) => { if (alive) setEscolas(e) }).catch(() => {})
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const cat = sp.get('categoria'); const seed = sp.get('respostaSeed'); const resp = sp.get('resposta')
    if (cat && formulario.length) {
      const c = formulario.find((x) => x.chave === cat)
      if (c) {
        setCategoriaSelecionada(c)
        if (seed && resp) {
          const p = c.perguntas?.find((x) => x.id === seed)
          if (p && p.tipo === 'OPCOES' && p.opcoes?.some((o) => o.rotulo === resp)) {
            setRespostas((r) => ({ ...r, [p.id]: resp }))
          }
        }
        setPasso(1)
      }
    }
  }, [formulario, sp])

  const ehEquipamento = categoriaSelecionada?.chave === 'equipamento'

  const perguntasVisiveis = useMemo<FormularioPergunta[]>(() => {
    const cat = categoriaSelecionada
    if (!cat) return []
    return (cat.perguntas ?? [])
      .filter((p) => {
        if (!p.ativa) return false
        const condicoes = condicoesDe(p)
        if (condicoes.length === 0) return true
        return condicoes.some((c) => condicaoSatisfeita(respostas, c))
      })
      .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id))
  }, [categoriaSelecionada, respostas])

  const selecionada = (p: FormularioPergunta): FormularioOpcao | null => {
    const atual = respostas[p.id]
    if (p.tipo !== 'OPCOES' || !atual) return null
    return p.opcoes.find((o) => o.rotulo === atual) ?? null
  }
  const alertaDaPergunta = (p: FormularioPergunta) => selecionada(p)?.alerta ?? null
  const opcoesEscolhidas = useMemo(() => perguntasVisiveis.map((p) => selecionada(p)).filter(Boolean) as FormularioOpcao[], [perguntasVisiveis, respostas])
  const exigeAnexo = opcoesEscolhidas.some((o) => o.alerta?.exigeAnexo)

  const podeAvancarPerguntas = useMemo(() => {
    for (const p of perguntasVisiveis) {
      const resp = respostas[p.id] ?? ''
      if (p.obrigatoria) {
        if (p.tipo === 'ARQUIVO') {
          if (!anexosPergunta[p.id]) return false
        } else if (p.tipo === 'OPCOES') {
          if (!resp) return false
          if (resp === OUTRO && (outrosTextos[p.id] ?? '').trim().length < 2) return false
        } else if (resp.trim().length < 2) return false
      }
    }
    if (ehEquipamento && !eqCategoria) return false
    return true
  }, [perguntasVisiveis, respostas, outrosTextos, anexosPergunta, ehEquipamento, eqCategoria])

  const equipamentoDescricao = useMemo(() => {
    if (!ehEquipamento) return ''
    const marca = eqMarca === '__outro__' ? eqMarcaCustom : eqMarca
    const modelo = eqModelo === '__outro__' ? eqModeloCustom : eqModelo
    return [eqCategoria, marca, modelo].filter(Boolean).join(' / ')
  }, [ehEquipamento, eqCategoria, eqMarca, eqMarcaCustom, eqModelo, eqModeloCustom])

  useEffect(() => {
    if (!ehEquipamento) return
    setCarregandoEquip(true)
    listarCategoriasEquipamento().then(setEqCategorias).catch(() => ui.error('Não foi possível carregar o catálogo.')).finally(() => setCarregandoEquip(false))
  }, [ehEquipamento])

  useEffect(() => {
    if (!eqCategoria) { setEqMarcas([]); return }
    listarMarcasEquipamento(eqCategoria).then(setEqMarcas).catch(() => {})
  }, [eqCategoria])

  useEffect(() => {
    if (!eqCategoria || !eqMarca || eqMarca === '__outro__') { setEqModelos([]); return }
    listarModelosEquipamento(eqCategoria, eqMarca).then(setEqModelos).catch(() => {})
  }, [eqCategoria, eqMarca])

  const tipoFinal = () => {
    const cat = categoriaSelecionada
    if (!cat) return ''
    const primeira = perguntasVisiveis.map((p) => {
      const atual = respostas[p.id]
      if (p.tipo !== 'OPCOES' || !atual) return null
      if (atual === OUTRO) return 'Outro'
      return atual
    }).find((r) => !!r)
    const base = primeira ? `${cat.nome} - ${primeira}` : cat.nome
    return base.length > 100 ? base.slice(0, 100) : base
  }
  const descricaoFinal = () => {
    const linhas: string[] = []
    for (const p of perguntasVisiveis) {
      if (p.tipo === 'ARQUIVO') {
        if (anexosPergunta[p.id]) linhas.push(`[${p.rotulo}] arquivo anexado`)
        continue
      }
      const bruta = respostas[p.id] ?? ''
      const r = bruta === OUTRO ? `Outro: ${(outrosTextos[p.id] ?? '').trim()}` : bruta.trim()
      if (r) linhas.push(`[${p.rotulo}] ${r}`)
    }
    if (ehEquipamento && equipamentoDescricao) linhas.push(`[Equipamento] ${equipamentoDescricao}`)
    const extra = ident.descricaoAdicional.trim()
    if (extra) linhas.push(extra)
    return linhas.join('\n')
  }

  const validarIdentificacao = () => {
    const e: Record<string, string> = {}
    if (!ident.nome.trim()) e.nome = 'Informe o nome completo.'
    if (!ident.cargo) e.cargo = 'Selecione o cargo/função.'
    if (!ident.email.trim()) e.email = 'Informe o e-mail institucional.'
    else if (!emailValido(ident.email.trim())) e.email = 'Informe um e-mail válido.'
    if (!ident.escola) e.escola = 'Selecione a escola/unidade.'
    if (!ident.urgencia) e.urgencia = 'Selecione a urgência.'
    if (exigeAnexo && !anexo) e.anexo = 'Anexe ao menos uma foto (obrigatório para esta opção).'
    if (!descricaoFinal().trim()) e.descricaoAdicional = 'Descreva brevemente o problema.'
    setErros(e)
    return Object.keys(e).length === 0
  }

  const onAnexoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErros((prev) => ({ ...prev, anexo: '' }))
    const file = e.target.files?.[0] || null
    if (file) {
      const problema = validarArquivo(file)[0]
      if (problema) { setAnexo(null); e.target.value = ''; setErros((prev) => ({ ...prev, anexo: problema })); return }
    }
    setAnexo(file)
  }
  const onAnexoPerguntaChange = (p: FormularioPergunta, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (file) {
      const problema = validarArquivo(file)[0]
      if (problema) {
        setAnexosPergunta((prev) => ({ ...prev, [p.id]: null }))
        e.target.value = ''
        setErros((prev) => ({ ...prev, [`anexo-${p.id}`]: problema }))
        return
      }
    }
    setErros((prev) => ({ ...prev, [`anexo-${p.id}`]: '' }))
    setAnexosPergunta((prev) => ({ ...prev, [p.id]: file }))
  }

  const enviar = async () => {
    if (enviando) return
    setErroEnvio('')
    if (!validarIdentificacao()) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setEnviando(true)
    try {
      const payload: NovoChamadoPayload = {
        unidade: ident.escola,
        solicitante: ident.nome.trim(),
        funcao: ident.cargo,
        tipo: tipoFinal(),
        categoriaChave: categoriaSelecionada?.chave,
        descricao: descricaoFinal(),
        urgencia: ident.urgencia,
        email: ident.email.trim(),
        equipamentos: ehEquipamento ? eqPatrimonios.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean) : undefined,
      }
      const todos = [...(anexo ? [anexo] : []), ...perguntasVisiveis.filter((p) => p.tipo === 'ARQUIVO' && anexosPergunta[p.id]).map((p) => anexosPergunta[p.id] as File)]
      const problema = validarArquivos(todos)
      if (problema) { setErroEnvio(problema); window.scrollTo({ top: 0, behavior: 'smooth' }); return }

      if (anexo) {
        payload.anexoBase64 = await fileToBase64(anexo)
        payload.anexoNome = anexo.name
        payload.anexoTipo = anexo.type
      }
      const anexos = perguntasVisiveis.filter((p) => p.tipo === 'ARQUIVO' && anexosPergunta[p.id]).map(async (p) => ({
        perguntaId: p.id, pergunta: p.rotulo, nome: (anexosPergunta[p.id] as File).name,
        tipo: (anexosPergunta[p.id] as File).type, base64: await fileToBase64(anexosPergunta[p.id] as File),
      }))
      if (anexos.length) payload.anexosPergunta = await Promise.all(anexos)

      const chamado = await criarChamadoPublico(payload)
      setProtocolo(chamado.protocolo)
      setPasso(3)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e: any) {
      const status = e?.response?.status
      setErroEnvio(status === 413 ? 'O anexo é muito grande para ser enviado. Tente um arquivo menor.' : apiError(e, 'Não foi possível enviar o chamado. Tente novamente.'))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setEnviando(false)
    }
  }

  const novoChamado = () => {
    setProtocolo(''); setProtocoloCopiado(false); setCategoriaSelecionada(null)
    setRespostas({}); setOutrosTextos({}); setErros({})
    setEqCategoria(''); setEqMarca(''); setEqModelo(''); setEqMarcaCustom(''); setEqModeloCustom(''); setEqPatrimonios('')
    setIdent({ nome: '', cargo: '', email: '', escola: '', descricaoAdicional: '', urgencia: '' })
    setAnexo(null); setAnexosPergunta({})
    setPasso(0)
  }
  const copiarProtocolo = async () => {
    try { await navigator.clipboard.writeText(protocolo); setProtocoloCopiado(true); setTimeout(() => setProtocoloCopiado(false), 2000) } catch { /* ignore */ }
  }

  const selecionarCategoria = (cat: FormularioCategoria) => {
    setCategoriaSelecionada(cat)
    setRespostas({}); setOutrosTextos({}); setErros({})
    setEqCategoria(''); setEqMarca(''); setEqModelo(''); setEqMarcaCustom(''); setEqModeloCustom(''); setEqPatrimonios('')
    setPasso(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (cat.chave === 'equipamento') {
      setCarregandoEquip(true)
      listarCategoriasEquipamento().then(setEqCategorias).catch(() => ui.error('Não foi possível carregar o catálogo.')).finally(() => setCarregandoEquip(false))
    }
  }

  const renderPergunta = (p: FormularioPergunta) => {
    const condicoes = condicoesDe(p)
    const visivel = condicoes.length === 0 || condicoes.some((c) => condicaoSatisfeita(respostas, c))
    if (!p.ativa || !visivel) return null
    return (
      <div key={p.id} className="space-y-2">
        <label className="text-sm font-medium text-ink-secondary">{p.rotulo}{p.obrigatoria ? ' *' : ''}</label>
        {p.tipo === 'TEXTO' ? (
          <input className="input" value={respostas[p.id] ?? ''} onChange={(e) => setRespostas((r) => ({ ...r, [p.id]: e.target.value }))} />
        ) : p.tipo === 'TEXTO_LONGO' ? (
          <textarea className="input" rows={3} value={respostas[p.id] ?? ''} onChange={(e) => setRespostas((r) => ({ ...r, [p.id]: e.target.value }))} />
        ) : p.tipo === 'OPCOES' ? (
          <div className="space-y-2">
            {p.opcoes.map((o) => (
              <label key={o.rotulo} className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name={p.id} checked={respostas[p.id] === o.rotulo} onChange={() => setRespostas((r) => ({ ...r, [p.id]: o.rotulo }))} />
                <span className="text-sm text-ink-primary">{o.rotulo}</span>
              </label>
            ))}
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name={p.id} checked={respostas[p.id] === OUTRO} onChange={() => setRespostas((r) => ({ ...r, [p.id]: OUTRO }))} />
              <span className="text-sm text-ink-primary">{OUTRO}</span>
            </label>
            {respostas[p.id] === OUTRO && (
              <input className="input" placeholder="Descreva..." value={outrosTextos[p.id] ?? ''} onChange={(e) => setOutrosTextos((o) => ({ ...o, [p.id]: e.target.value }))} />
            )}
            {alertaDaPergunta(p) && (
              <div className="p-3 rounded-xl bg-yellow-soft/40 text-sm text-yellow flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5" /> {alertaDaPergunta(p)?.texto}
              </div>
            )}
          </div>
        ) : false ? (
          <div className="space-y-2">
            {p.opcoes.map((o) => {
              const arr = (respostas[p.id] ?? '').split(',').filter(Boolean)
              const checked = arr.includes(o.rotulo)
              return (
                <label key={o.rotulo} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={checked} onChange={(e) => {
                    const next = e.target.checked ? [...arr, o.rotulo] : arr.filter((x) => x !== o.rotulo)
                    setRespostas((r) => ({ ...r, [p.id]: next.join(',') }))
                  }} />
                  <span className="text-sm text-ink-primary">{o.rotulo}</span>
                </label>
              )
            })}
          </div>
        ) : p.tipo === 'ARQUIVO' ? (
          <div>
            <input id={`anexo-${p.id}`} type="file" accept={ACCEPT_ANEXO} onChange={(e) => onAnexoPerguntaChange(p, e)} className="input" />
            {anexosPergunta[p.id] && (
              <div className="flex items-center gap-2 mt-2 text-sm text-ink-secondary">
                <Paperclip className="w-4 h-4" /> {anexosPergunta[p.id]?.name} ({formatarTamanho(anexosPergunta[p.id]!.size)})
                <button type="button" onClick={() => { setAnexosPergunta((prev) => ({ ...prev, [p.id]: null })); const i = document.getElementById(`anexo-${p.id}`) as HTMLInputElement | null; if (i) i.value = '' }} className="text-red"><X className="w-4 h-4" /></button>
              </div>
            )}
            {erros[`anexo-${p.id}`] && <p className="text-xs text-red mt-1">{erros[`anexo-${p.id}`]}</p>}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <PublicoLayout>
      <Reveal>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-ink-primary">Novo chamado</h1>
          <p className="text-ink-muted mt-1">Abra um chamado de suporte para sua unidade.</p>
        </div>
      </Reveal>

      {carregandoFormulario && <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue" /></div>}
      {erroFormulario && <div className="card p-6 text-center text-red">{erroFormulario}</div>}

      {passo === 0 && !carregandoFormulario && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {formulario.map((cat) => (
            <motion.button key={cat.chave} whileHover={{ y: -4, scale: 1.02 }} onClick={() => selecionarCategoria(cat)}
              className="card p-6 text-left hover:shadow-lift transition">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: cat.cor || 'var(--blue)' }}>
                <FileText className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-semibold text-ink-primary">{cat.nome}</h3>
              <p className="text-sm text-ink-muted mt-1">{cat.descricao}</p>
            </motion.button>
          ))}
        </div>
      )}

      {passo === 1 && categoriaSelecionada && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ background: corCategoria }}>{categoriaSelecionada.nome}</span>
              <h2 className="text-lg font-semibold text-ink-primary">Perguntas</h2>
            </div>
            <button onClick={() => { setPasso(0); setCategoriaSelecionada(null) }} className="btn-ghost"><ArrowLeft className="w-4 h-4" /> Voltar</button>
          </div>
          {perguntasVisiveis.map(renderPergunta)}
          {ehEquipamento && (
            <div className="space-y-3 border-t border-border pt-4">
              <h3 className="font-semibold text-ink-primary">Equipamento</h3>
              {carregandoEquip && <p className="text-sm text-ink-muted">Carregando catálogo...</p>}
              <select className="input" value={eqCategoria} onChange={(e) => { setEqCategoria(e.target.value); setEqMarca(''); setEqModelo('') }}>
                <option value="">Selecione a categoria</option>
                {eqCategorias.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {eqCategoria && (
                <select className="input" value={eqMarca} onChange={(e) => { setEqMarca(e.target.value); setEqModelo('') }}>
                  <option value="">Selecione a marca</option>
                  {eqMarcas.map((m) => <option key={m} value={m}>{m}</option>)}
                  <option value="__outro__">Outra (descrever)</option>
                </select>
              )}
              {eqMarca === '__outro__' && <input className="input" placeholder="Marca" value={eqMarcaCustom} onChange={(e) => setEqMarcaCustom(e.target.value)} />}
              {eqMarca && eqMarca !== '__outro__' && (
                <select className="input" value={eqModelo} onChange={(e) => setEqModelo(e.target.value)}>
                  <option value="">Selecione o modelo</option>
                  {eqModelos.map((m) => <option key={m} value={m}>{m}</option>)}
                  <option value="__outro__">Outro (descrever)</option>
                </select>
              )}
              {eqModelo === '__outro__' && <input className="input" placeholder="Modelo" value={eqModeloCustom} onChange={(e) => setEqModeloCustom(e.target.value)} />}
              <textarea className="input" rows={3} placeholder="Patrimônios/séries (um por linha)" value={eqPatrimonios} onChange={(e) => setEqPatrimonios(e.target.value)} />
            </div>
          )}
          <div className="flex justify-end">
            <button disabled={!podeAvancarPerguntas} onClick={() => { setPasso(2); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="btn-primary">
              Continuar <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {passo === 2 && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink-primary">Identificação</h2>
            <button onClick={() => { setPasso(1); setErroEnvio('') }} className="btn-ghost"><ArrowLeft className="w-4 h-4" /> Voltar</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-ink-secondary">Nome completo *</label>
              <input className="input mt-1" value={ident.nome} onChange={(e) => setIdent({ ...ident, nome: e.target.value })} />
              {erros.nome && <p className="text-xs text-red mt-1">{erros.nome}</p>}
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">Cargo/função *</label>
              <select className="input mt-1" value={ident.cargo} onChange={(e) => setIdent({ ...ident, cargo: e.target.value })}>
                <option value="">Selecione</option>
                {['Diretor','Vice-diretor','Coordenador','Gerente de Organização Escolar','Agente de Organização Escolar','Professor','Estagiário (Proati)'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {erros.cargo && <p className="text-xs text-red mt-1">{erros.cargo}</p>}
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">E-mail institucional *</label>
              <input className="input mt-1" value={ident.email} onChange={(e) => setIdent({ ...ident, email: e.target.value })} />
              {erros.email && <p className="text-xs text-red mt-1">{erros.email}</p>}
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">Escola/unidade *</label>
              <select className="input mt-1" value={ident.escola} onChange={(e) => setIdent({ ...ident, escola: e.target.value })}>
                <option value="">Selecione</option>
                {escolas.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {erros.escola && <p className="text-xs text-red mt-1">{erros.escola}</p>}
            </div>
            <div>
              <label className="text-sm font-medium text-ink-secondary">Urgência *</label>
              <select className="input mt-1" value={ident.urgencia} onChange={(e) => setIdent({ ...ident, urgencia: e.target.value as any })}>
                <option value="">Selecione</option>
                <option value="Baixa">Baixa</option>
                <option value="Média">Média</option>
                <option value="Alta">Alta</option>
              </select>
              {erros.urgencia && <p className="text-xs text-red mt-1">{erros.urgencia}</p>}
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-ink-secondary">Descrição adicional</label>
              <textarea className="input mt-1" rows={3} value={ident.descricaoAdicional} onChange={(e) => setIdent({ ...ident, descricaoAdicional: e.target.value })} />
              {erros.descricaoAdicional && <p className="text-xs text-red mt-1">{erros.descricaoAdicional}</p>}
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-ink-secondary">Anexo (opcional)</label>
              <input type="file" accept={ACCEPT_ANEXO} onChange={onAnexoChange} className="input mt-1" />
              {anexo && <p className="text-xs text-ink-secondary mt-1 flex items-center gap-2"><Paperclip className="w-3 h-3" />{anexo.name} ({formatarTamanho(anexo.size)}) <button onClick={() => setAnexo(null)} className="text-red"><X className="w-3 h-3" /></button></p>}
              {erros.anexo && <p className="text-xs text-red mt-1">{erros.anexo}</p>}
            </div>
          </div>
          {erroEnvio && <p className="text-sm text-red">{erroEnvio}</p>}
          <div className="flex justify-end">
            <button disabled={enviando} onClick={enviar} className="btn-primary">
              {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Enviar chamado
            </button>
          </div>
        </div>
      )}

      {passo === 3 && (
        <div className="card p-8 text-center space-y-4">
          <CheckCircle2 className="w-16 h-16 text-green mx-auto" />
          <h2 className="text-2xl font-bold text-ink-primary">Chamado enviado!</h2>
          <p className="text-ink-secondary">Protocolo:</p>
          <div className="font-mono text-lg text-ink-primary bg-surface-muted rounded-xl p-3 inline-block">{protocolo}</div>
          <div className="flex justify-center gap-3">
            <button onClick={copiarProtocolo} className="btn-ghost">
              <Copy className="w-4 h-4" /> {protocoloCopiado ? 'Copiado!' : 'Copiar protocolo'}
            </button>
            <button onClick={novoChamado} className="btn-primary">Novo chamado</button>
          </div>
        </div>
      )}
    </PublicoLayout>
  )
}
