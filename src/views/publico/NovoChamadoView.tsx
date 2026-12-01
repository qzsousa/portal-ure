import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { AxiosError } from 'axios'
import {
  AlertTriangle, AppWindow, ArrowLeft, ArrowRight, CheckCircle2, Copy, FileText, HelpCircle, Info, Loader2, Mail,
  Monitor, PackageSearch, Paperclip, Phone, Search, Send, Wifi, X, type LucideIcon,
} from 'lucide-react'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { condicaoSatisfeita, condicoesDe } from '@/utils/formulario'
import { validarArquivo, validarArquivos, ACCEPT_ANEXO, LIMITE_ANEXO_TEXTO } from '@/utils/anexos'
import {
  criarChamadoPublico, getFormularioPublico, listarCategoriasEquipamento, listarEscolasPublico, listarMarcasEquipamento,
  listarModelosEquipamento, type FormularioCategoria, type FormularioOpcao, type FormularioPergunta, type NovoChamadoPayload,
} from '@/api/publico'
import './NovoChamadoView.css'

const OUTRO = '__OUTRO__'
const OUTRO_PERGUNTA = '__OUTRO_PERGUNTA__'
const URGENCIAS = ['Baixa', 'Média', 'Alta'] as const
const CARGOS = [
  'Diretor',
  'Vice-diretor',
  'Coordenador',
  'Gerente de Organização Escolar',
  'Agente de Organização Escolar',
  'Professor',
  'Estagiário (Proati)',
] as const
const EMAIL_SETEC = 'lt3.setec@educacao.sp.gov.br'

type Etapa = 0 | 1 | 2 | 3
type Urgencia = '' | (typeof URGENCIAS)[number]

const ICONES: Record<string, LucideIcon> = { rede: Wifi, equipamento: Monitor, sistemas: AppWindow, email: Mail }

function emailValido(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function formatarTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
}

function rolarTopo() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const IDENT_VAZIA = { nome: '', cargo: '', email: '', escola: '', descricaoAdicional: '', urgencia: '' as Urgencia }

export default function NovoChamadoView() {
  const ui = useUiStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [buscaProtocolo, setBuscaProtocolo] = useState('')
  const [buscaEmail, setBuscaEmail] = useState('')
  const [buscaErro, setBuscaErro] = useState('')

  const [passo, setPasso] = useState<Etapa>(0)
  const [formulario, setFormulario] = useState<FormularioCategoria[]>([])
  const [carregandoFormulario, setCarregandoFormulario] = useState(true)
  const [erroFormulario, setErroFormulario] = useState('')
  const buscandoFormulario = useRef(false)

  const [respostas, setRespostas] = useState<Record<string, string>>({})
  const [outrosTextos, setOutrosTextos] = useState<Record<string, string>>({})
  const [anexosPergunta, setAnexosPergunta] = useState<Record<string, File | null>>({})
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<FormularioCategoria | null>(null)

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
  const [carregandoEscolas, setCarregandoEscolas] = useState(false)
  const [ident, setIdent] = useState(IDENT_VAZIA)
  const [anexo, setAnexo] = useState<File | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const [protocolo, setProtocolo] = useState('')
  const [protocoloCopiado, setProtocoloCopiado] = useState(false)
  const [emailCopiado, setEmailCopiado] = useState(false)

  const corCategoria = categoriaSelecionada?.cor?.trim() || 'var(--blue)'
  const ehEquipamento = categoriaSelecionada?.chave === 'equipamento'

  function alterarIdent<K extends keyof typeof IDENT_VAZIA>(chave: K, valor: (typeof IDENT_VAZIA)[K]) {
    setIdent((i) => ({ ...i, [chave]: valor }))
  }

  function consultarProtocolo(e: FormEvent) {
    e.preventDefault()
    setBuscaErro('')
    const p = buscaProtocolo.trim()
    if (!p) { setBuscaErro('Informe o número do protocolo.'); return }
    const email = buscaEmail.trim()
    if (!email) { setBuscaErro('Informe o e-mail usado na abertura do chamado.'); return }
    if (!emailValido(email)) { setBuscaErro('Informe um e-mail válido (ex.: nome@educacao.sp.gov.br).'); return }
    navigate({ pathname: '/consulta', search: `?${new URLSearchParams({ protocolo: p, email })}` })
  }

  async function carregarFormulario(): Promise<FormularioCategoria[] | null> {
    if (buscandoFormulario.current) return null
    buscandoFormulario.current = true
    setCarregandoFormulario(true)
    setErroFormulario('')
    try {
      const f = await getFormularioPublico()
      setFormulario(f)
      return f
    } catch (e) {
      setErroFormulario(apiError(e, 'Não foi possível carregar o formulário. Tente novamente.'))
      return null
    } finally {
      setCarregandoFormulario(false)
      buscandoFormulario.current = false
    }
  }

  async function garantirCategoriasEquipamento() {
    if (eqCategorias.length || carregandoEquip) return
    setCarregandoEquip(true)
    try {
      setEqCategorias(await listarCategoriasEquipamento())
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar o catálogo de equipamentos.'))
    } finally {
      setCarregandoEquip(false)
    }
  }

  function limparEquipamento() {
    setEqCategoria('')
    setEqMarca('')
    setEqModelo('')
    setEqMarcaCustom('')
    setEqModeloCustom('')
    setEqPatrimonios('')
    setEqCategorias([])
    setEqMarcas([])
    setEqModelos([])
  }

  function selecionarCategoria(cat: FormularioCategoria, respostasIniciais: Record<string, string> = {}) {
    setCategoriaSelecionada(cat)
    setRespostas(respostasIniciais)
    setOutrosTextos({})
    setErros({})
    limparEquipamento()
    setPasso(1)
    if (cat.chave === 'equipamento') void garantirCategoriasEquipamento()
    rolarTopo()
  }

  function abrirEm(lista: FormularioCategoria[], categoriaChave: string, respostaSeed: string | null, resposta: string | null) {
    const cat = lista.find((c) => c.chave === categoriaChave)
    if (!cat) return
    const iniciais: Record<string, string> = {}
    if (respostaSeed && resposta) {
      const pergunta = cat.perguntas?.find((p) => p.id === respostaSeed)
      const opcaoValida = pergunta?.tipo === 'OPCOES' && pergunta.opcoes?.some((o) => o.rotulo === resposta)
      if (pergunta && opcaoValida) iniciais[pergunta.id] = resposta
    }
    selecionarCategoria(cat, iniciais)
  }

  function voltarHome() {
    setPasso(0)
    rolarTopo()
  }

  useEffect(() => {
    let vivo = true
    void (async () => {
      let lista: FormularioCategoria[]
      try {
        lista = await getFormularioPublico()
      } catch (e) {
        if (vivo) {
          setErroFormulario(apiError(e, 'Não foi possível carregar o formulário. Tente novamente.'))
          setCarregandoFormulario(false)
        }
        return
      }
      if (!vivo) return
      setFormulario(lista)
      setCarregandoFormulario(false)
      const categoria = params.get('categoria')
      if (categoria) abrirEm(lista, categoria, params.get('respostaSeed'), params.get('resposta'))
      setCarregandoEscolas(true)
      listarEscolasPublico()
        .then((l) => { if (vivo) setEscolas(l) })
        .catch(() => {})
        .finally(() => { if (vivo) setCarregandoEscolas(false) })
    })()
    return () => { vivo = false }
  }, [])

  function escolherEqCategoria(c: string) {
    setEqCategoria(c)
    setEqMarcaCustom('')
    setEqModeloCustom('')
    setEqMarcas([])
    setEqMarca('')
    setEqModelos([])
    setEqModelo('')
    if (!c) return
    listarMarcasEquipamento(c).then(setEqMarcas).catch(() => setEqMarcas([]))
  }

  function escolherEqMarca(m: string) {
    setEqMarca(m)
    setEqModeloCustom('')
    setEqModelos([])
    setEqModelo('')
    if (!eqCategoria || !m || m === OUTRO) return
    listarModelosEquipamento(eqCategoria, m).then(setEqModelos).catch(() => setEqModelos([]))
  }

  const perguntasVisiveis = useMemo<FormularioPergunta[]>(() => {
    if (!categoriaSelecionada) return []
    const visivel = (p: FormularioPergunta) => {
      const condicoes = condicoesDe(p)
      return !condicoes.length || condicoes.some((c) => condicaoSatisfeita(respostas, c))
    }
    return (categoriaSelecionada.perguntas ?? [])
      .filter((p) => p.ativa && visivel(p))
      .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id))
  }, [categoriaSelecionada, respostas])

  function selecionada(p: FormularioPergunta): FormularioOpcao | null {
    const atual = respostas[p.id]
    if (p.tipo !== 'OPCOES' || !atual) return null
    return p.opcoes.find((o) => o.rotulo === atual) ?? null
  }

  function rotuloResposta(p: FormularioPergunta): string | null {
    const atual = respostas[p.id]
    if (p.tipo !== 'OPCOES' || !atual) return null
    if (atual === OUTRO_PERGUNTA) return 'Outro'
    return atual
  }

  const opcoesEscolhidas = perguntasVisiveis.map((p) => selecionada(p)).filter((o): o is FormularioOpcao => !!o)
  const temEncerra = opcoesEscolhidas.some((o) => o.alerta?.encerra)
  const exigeAnexo = opcoesEscolhidas.some((o) => o.alerta?.exigeAnexo)

  const equipamentoCompleto = (() => {
    if (!eqCategoria || !eqMarca) return false
    if (eqMarca === OUTRO) return !!eqMarcaCustom.trim()
    if (!eqModelo) return false
    if (eqModelo === OUTRO) return !!eqModeloCustom.trim()
    return true
  })()

  const equipamentoDescricao = (() => {
    if (!eqCategoria) return ''
    const marca = eqMarca === OUTRO ? eqMarcaCustom.trim() : eqMarca
    const modelo = eqModelo === OUTRO ? eqModeloCustom.trim() : eqModelo
    return [eqCategoria, marca, modelo].filter(Boolean).join(' / ')
  })()

  const resumoPills = (() => {
    if (!categoriaSelecionada) return []
    const pills = [categoriaSelecionada.nome, ...perguntasVisiveis.map((p) => rotuloResposta(p)).filter((r): r is string => !!r)]
    if (ehEquipamento && equipamentoDescricao) pills.push(equipamentoDescricao)
    return pills
  })()

  const podeAvancarPerguntas = (() => {
    if (!categoriaSelecionada || temEncerra) return false
    for (const p of perguntasVisiveis) {
      if (!p.obrigatoria) continue
      if (p.tipo === 'ARQUIVO') {
        if (!anexosPergunta[p.id]) return false
        continue
      }
      const resp = (respostas[p.id] ?? '').trim()
      if (p.tipo === 'OPCOES') {
        if (!resp) return false
        if (resp === OUTRO_PERGUNTA && (outrosTextos[p.id] ?? '').trim().length < 2) return false
      } else if (resp.length < 2) {
        return false
      }
    }
    if (ehEquipamento && !equipamentoCompleto) return false
    return true
  })()

  function avancarParaIdentificacao() {
    if (!podeAvancarPerguntas) return
    setPasso(2)
    rolarTopo()
  }

  function voltarPerguntas() {
    setErroEnvio('')
    setPasso(1)
    rolarTopo()
  }

  function responder(id: string, valor: string) {
    setRespostas((r) => ({ ...r, [id]: valor }))
  }

  function onAnexoChange(e: ChangeEvent<HTMLInputElement>) {
    setErros((er) => ({ ...er, anexo: '' }))
    const input = e.target
    const file = input.files?.[0] || null
    if (file) {
      const problema = validarArquivo(file)[0]
      if (problema) {
        setAnexo(null)
        input.value = ''
        setErros((er) => ({ ...er, anexo: problema }))
        return
      }
    }
    setAnexo(file)
  }

  function removerAnexo() {
    setAnexo(null)
    const input = document.getElementById('anexo') as HTMLInputElement | null
    if (input) input.value = ''
  }

  function onAnexoPerguntaChange(p: FormularioPergunta, e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files?.[0] ?? null
    if (file) {
      const problema = validarArquivo(file)[0]
      if (problema) {
        setAnexosPergunta((a) => ({ ...a, [p.id]: null }))
        input.value = ''
        setErros((er) => ({ ...er, [`anexo-${p.id}`]: problema }))
        return
      }
    }
    setErros((er) => ({ ...er, [`anexo-${p.id}`]: '' }))
    setAnexosPergunta((a) => ({ ...a, [p.id]: file }))
  }

  function removerAnexoPergunta(p: FormularioPergunta) {
    setAnexosPergunta((a) => ({ ...a, [p.id]: null }))
    const input = document.getElementById(`anexo-${p.id}`) as HTMLInputElement | null
    if (input) input.value = ''
  }

  function tipoFinal(): string {
    if (!categoriaSelecionada) return ''
    const primeira = perguntasVisiveis.map((p) => rotuloResposta(p)).find((r) => !!r)
    const base = primeira ? `${categoriaSelecionada.nome} - ${primeira}` : categoriaSelecionada.nome
    return base.length > 100 ? base.slice(0, 100) : base
  }

  function descricaoFinal(): string {
    const linhas: string[] = []
    for (const p of perguntasVisiveis) {
      if (p.tipo === 'ARQUIVO') {
        if (anexosPergunta[p.id]) linhas.push(`[${p.rotulo}] arquivo anexado`)
        continue
      }
      const bruta = respostas[p.id] ?? ''
      const r = bruta === OUTRO_PERGUNTA ? `Outro: ${(outrosTextos[p.id] ?? '').trim()}` : bruta.trim()
      if (r) linhas.push(`[${p.rotulo}] ${r}`)
    }
    if (ehEquipamento && equipamentoDescricao) linhas.push(`[Equipamento] ${equipamentoDescricao}`)
    const extra = ident.descricaoAdicional.trim()
    if (extra) linhas.push(extra)
    return linhas.join('\n')
  }

  function validarIdentificacao(): boolean {
    const novos: Record<string, string> = {}
    if (!ident.nome.trim()) novos.nome = 'Informe o nome completo.'
    if (!ident.cargo) novos.cargo = 'Selecione o cargo/função.'
    if (!ident.email.trim()) novos.email = 'Informe o e-mail institucional.'
    else if (!emailValido(ident.email.trim())) novos.email = 'Informe um e-mail válido (ex.: nome@educacao.sp.gov.br).'
    if (!ident.escola) novos.escola = 'Selecione a escola/unidade.'
    if (!ident.urgencia) novos.urgencia = 'Selecione a urgência.'
    if (exigeAnexo && !anexo) novos.anexo = 'Anexe ao menos uma foto (obrigatório para esta opção).'
    if (!descricaoFinal().trim()) novos.descricaoAdicional = 'Descreva brevemente o problema.'
    setErros(novos)
    return Object.keys(novos).length === 0
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    setErroEnvio('')
    if (!validarIdentificacao()) {
      rolarTopo()
      return
    }
    setEnviando(true)
    try {
      const payload: NovoChamadoPayload = {
        unidade: ident.escola,
        solicitante: ident.nome.trim(),
        funcao: ident.cargo,
        tipo: tipoFinal(),
        categoriaChave: categoriaSelecionada?.chave,
        descricao: descricaoFinal(),
        urgencia: ident.urgencia as Exclude<Urgencia, ''>,
        email: ident.email.trim(),
        equipamentos: ehEquipamento ? eqPatrimonios.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean) : undefined,
      }
      const comArquivo = perguntasVisiveis.filter((p) => p.tipo === 'ARQUIVO' && anexosPergunta[p.id])
      const todosOsArquivos = [...(anexo ? [anexo] : []), ...comArquivo.map((p) => anexosPergunta[p.id] as File)]
      const problema = validarArquivos(todosOsArquivos)
      if (problema) {
        setErroEnvio(problema)
        rolarTopo()
        return
      }
      if (anexo) {
        payload.anexoBase64 = await fileToBase64(anexo)
        payload.anexoNome = anexo.name
        payload.anexoTipo = anexo.type
      }
      if (comArquivo.length) {
        payload.anexosPergunta = await Promise.all(comArquivo.map(async (p) => {
          const arquivo = anexosPergunta[p.id] as File
          return { perguntaId: p.id, pergunta: p.rotulo, nome: arquivo.name, tipo: arquivo.type, base64: await fileToBase64(arquivo) }
        }))
      }
      const chamado = await criarChamadoPublico(payload)
      setProtocolo(chamado.protocolo)
      setPasso(3)
      rolarTopo()
    } catch (err) {
      const status = (err as AxiosError)?.response?.status
      setErroEnvio(status === 413 ? 'O anexo é muito grande para ser enviado. Tente um arquivo menor.' : apiError(err, 'Não foi possível enviar o chamado. Tente novamente.'))
      rolarTopo()
    } finally {
      setEnviando(false)
    }
  }

  function novoChamado() {
    setProtocolo('')
    setProtocoloCopiado(false)
    setCategoriaSelecionada(null)
    setRespostas({})
    setOutrosTextos({})
    setErros({})
    limparEquipamento()
    setIdent(IDENT_VAZIA)
    removerAnexo()
    setErroEnvio('')
    voltarHome()
  }

  async function copiarProtocolo() {
    await copiarTexto(protocolo)
    setProtocoloCopiado(true)
    window.setTimeout(() => setProtocoloCopiado(false), 2000)
  }

  async function copiarEmail() {
    await copiarTexto(EMAIL_SETEC)
    setEmailCopiado(true)
    window.setTimeout(() => setEmailCopiado(false), 2000)
  }

  if (carregandoFormulario && passo === 0 && !formulario.length) {
    return (
      <div className="leg-app">
        <div className="boot-loading">
          <Loader2 size={34} className="spin" />
          <p>Carregando...</p>
        </div>
      </div>
    )
  }

  const cabecalhoEtapa = (titulo: string, sub: string, voltar: () => void) => (
    <header className="etapa-head">
      <div className="etapa-topo">
        <button type="button" className="lg-btn-ghost" onClick={voltar}>
          <ArrowLeft size={14} />
          Voltar
        </button>
        <span className="badge-cat" style={{ background: corCategoria }}>{categoriaSelecionada?.nome}</span>
      </div>
      <h1>{titulo}</h1>
      <p className="etapa-sub">{sub}</p>
    </header>
  )

  return (
    <div className="leg-app">
      <header className="leg-topo">
        <img src="/logo-ure.png" alt="Brasão da URE Leste 3" className="leg-logo" />
        <div className="leg-topo-org">
          <small>Governo do Estado de São Paulo</small>
          <strong>SETEC — Unidade Regional de Ensino Leste 3</strong>
        </div>
      </header>

      <main className="leg-main">
        <div className="wiz-page">
          {passo === 0 && (
            <>
              <header className="home-head">
                <p className="lg-eyebrow">Abertura de Chamados — SETEC</p>
                <h1>Como podemos ajudar?</h1>
                <p className="home-sub">
                  Selecione o tipo de problema abaixo. O chamado será encaminhado automaticamente à equipe do SETEC.
                </p>
              </header>

              {carregandoFormulario ? (
                <div className="estado lg-card">
                  <Loader2 size={22} className="spin" />
                  <p>Carregando tipos de chamado...</p>
                </div>
              ) : erroFormulario ? (
                <div className="aviso lg-card">
                  <p>{erroFormulario}</p>
                  <button type="button" className="lg-btn lg-btn-primary" onClick={() => void carregarFormulario()}>Tentar novamente</button>
                </div>
              ) : !formulario.length ? (
                <div className="estado lg-card">
                  <PackageSearch size={22} />
                  <p>Nenhuma categoria disponível no momento.</p>
                </div>
              ) : (
                <div className="home-grid">
                  {formulario.map((cat) => {
                    const Icone = ICONES[cat.chave] ?? HelpCircle
                    const cor = cat.cor || 'var(--blue)'
                    return (
                      <button key={cat.id} type="button" className="cat-card" style={{ borderLeftColor: cor }} onClick={() => selecionarCategoria(cat)}>
                        <span className="cat-icone" style={{ color: cor }}><Icone size={20} /></span>
                        <strong className="cat-nome">{cat.nome}</strong>
                        {cat.descricao && <span className="cat-desc">{cat.descricao}</span>}
                        <span className="cat-link" style={{ color: cor }}>Abrir chamado <ArrowRight size={13} /></span>
                      </button>
                    )
                  })}
                </div>
              )}

              <section className="lg-card contato">
                <div className="contato-info">
                  <h2>Fale com o SETEC</h2>
                  <p className="contato-nome">Jessica Moraes — Chefe de Seção SETEC</p>
                  <p className="contato-sub">(11) 2523-7010 · {EMAIL_SETEC}</p>
                </div>
                <div className="contato-acoes">
                  <a className="btn-pill" href="tel:+551125237010">
                    <Phone size={14} />
                    Ligar
                  </a>
                  <button type="button" className="btn-pill" onClick={() => void copiarEmail()}>
                    {emailCopiado ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                    {emailCopiado ? 'Copiado!' : 'Copiar e-mail'}
                  </button>
                </div>
              </section>

              <section className="lg-card busca-chamado">
                <div className="busca-info">
                  <Search size={18} />
                  <div>
                    <h2>Acompanhar chamado</h2>
                    <p>Já abriu um chamado? Informe o protocolo e o e-mail usado na abertura.</p>
                  </div>
                </div>
                <form className="busca-grupo" onSubmit={consultarProtocolo}>
                  <div className="busca-campo">
                    <label htmlFor="busca-protocolo">Protocolo</label>
                    <input id="busca-protocolo" value={buscaProtocolo} onChange={(e) => setBuscaProtocolo(e.target.value)} type="text" placeholder="Ex.: CH-20260923-0007" autoComplete="off" />
                  </div>
                  <div className="busca-campo">
                    <label htmlFor="busca-email">E-mail usado na abertura</label>
                    <input id="busca-email" value={buscaEmail} onChange={(e) => setBuscaEmail(e.target.value)} type="email" placeholder="nome@educacao.sp.gov.br" autoComplete="email" />
                  </div>
                  <button type="submit" disabled={!buscaProtocolo.trim() || !buscaEmail.trim()}>
                    <Search size={15} />
                    Consultar
                  </button>
                  {buscaErro && <p className="busca-erro">{buscaErro}</p>}
                </form>
              </section>
            </>
          )}

          {passo === 1 && categoriaSelecionada && (
            <>
              {cabecalhoEtapa(categoriaSelecionada.nome, 'Responda as perguntas para detalhar o chamado.', voltarHome)}

              <div className="etapa-lista">
                {perguntasVisiveis.map((p) => {
                  const alerta = p.tipo === 'OPCOES' ? selecionada(p)?.alerta ?? null : null
                  const AlertaIcone = alerta?.tipo === 'aviso' ? AlertTriangle : Info
                  return (
                    <section key={p.id} className="lg-card bloco">
                      <h3 className="bloco-titulo">
                        {p.rotulo}
                        {p.obrigatoria && <>{' '}<span className="req" aria-hidden="true">*</span></>}
                      </h3>
                      {p.ajuda && <p className="bloco-ajuda">{p.ajuda}</p>}

                      {p.tipo === 'OPCOES' && (
                        <div className="opcoes" role="radiogroup" aria-label={p.rotulo}>
                          {[...p.opcoes.map((op) => ({ valor: op.rotulo, texto: op.rotulo })), { valor: OUTRO_PERGUNTA, texto: 'Outro (descrever)' }].map((op) => (
                            <button
                              key={op.valor}
                              type="button"
                              className={`opcao${respostas[p.id] === op.valor ? ' sel' : ''}`}
                              style={{ '--cat-cor': corCategoria } as CSSProperties}
                              role="radio"
                              aria-checked={respostas[p.id] === op.valor}
                              onClick={() => responder(p.id, op.valor)}
                            >
                              <span className="opcao-radio" aria-hidden="true"></span>
                              <span className="opcao-texto">{op.texto}</span>
                            </button>
                          ))}
                          {respostas[p.id] === OUTRO_PERGUNTA && (
                            <div className="outro-box">
                              <label htmlFor={`outro-${p.id}`}>Descreva o problema {p.obrigatoria ? '*' : '(opcional)'}</label>
                              <textarea
                                id={`outro-${p.id}`}
                                value={outrosTextos[p.id] ?? ''}
                                onChange={(e) => setOutrosTextos((o) => ({ ...o, [p.id]: e.target.value }))}
                                className="lg-input textarea"
                                rows={3}
                                placeholder="Conte com suas palavras o que está acontecendo..."
                              />
                            </div>
                          )}
                        </div>
                      )}
                      {alerta && (
                        <div className={`alerta ${alerta.tipo}`}>
                          <AlertaIcone size={15} />
                          <div className="alerta-corpo">
                            <p>{alerta.texto}</p>
                            {(alerta.linkUrl || alerta.encerra) && (
                              <div className="alerta-acoes">
                                {alerta.linkUrl && <a className="alerta-link" href={alerta.linkUrl} target="_blank" rel="noopener">{alerta.linkRotulo || 'Saiba mais'}</a>}
                                {alerta.encerra && (
                                  <button type="button" className="lg-btn lg-btn-outline alerta-voltar" onClick={voltarHome}>
                                    <ArrowLeft size={13} />
                                    Voltar ao início
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {p.tipo === 'TEXTO' && (
                        <input id={`p-${p.id}`} value={respostas[p.id] ?? ''} onChange={(e) => responder(p.id, e.target.value)} className="lg-input" type="text" placeholder="Digite sua resposta" aria-label={p.rotulo} />
                      )}
                      {p.tipo === 'TEXTO_LONGO' && (
                        <textarea id={`p-${p.id}`} value={respostas[p.id] ?? ''} onChange={(e) => responder(p.id, e.target.value)} className="lg-input textarea" rows={4} placeholder="Digite sua resposta" aria-label={p.rotulo} />
                      )}
                      {p.tipo === 'ESCOLA' && (
                        <>
                          <select id={`p-${p.id}`} value={respostas[p.id] ?? ''} onChange={(e) => responder(p.id, e.target.value)} className="lg-select" disabled={carregandoEscolas} aria-label={p.rotulo}>
                            <option value="" disabled>— Selecione —</option>
                            {escolas.map((e) => <option key={e} value={e}>{e}</option>)}
                          </select>
                          {carregandoEscolas && <p className="bloco-ajuda">Carregando escolas...</p>}
                        </>
                      )}
                      {p.tipo === 'ARQUIVO' && (
                        <div className="perg-anexo">
                          <input id={`anexo-${p.id}`} type="file" accept={ACCEPT_ANEXO} className="lg-input" aria-label={p.rotulo} onChange={(e) => onAnexoPerguntaChange(p, e)} />
                          {anexosPergunta[p.id] && (
                            <p className="perg-anexo-nome">
                              {anexosPergunta[p.id]?.name} ({formatarTamanho(anexosPergunta[p.id]?.size ?? 0)})
                              <button type="button" className="lg-btn-ghost perg-anexo-x" onClick={() => removerAnexoPergunta(p)}>
                                <X size={13} />
                                Remover
                              </button>
                            </p>
                          )}
                          {erros[`anexo-${p.id}`] && <p className="campo-erro">{erros[`anexo-${p.id}`]}</p>}
                        </div>
                      )}
                    </section>
                  )
                })}

                {ehEquipamento && (
                  <section className="lg-card bloco">
                    <h3 className="bloco-titulo">Selecione o equipamento <span className="req" aria-hidden="true">*</span></h3>
                    <p className="bloco-ajuda">Escolha no catálogo ou use "Outro" para digitar manualmente.</p>
                    <div className="tripla">
                      <div className="lg-field">
                        <label htmlFor="eq-categoria">Categoria</label>
                        <select id="eq-categoria" value={eqCategoria} onChange={(e) => escolherEqCategoria(e.target.value)} className="lg-select" disabled={carregandoEquip}>
                          <option value="" disabled>— Selecione —</option>
                          {eqCategorias.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="lg-field">
                        <label htmlFor="eq-marca">Marca</label>
                        <select id="eq-marca" value={eqMarca} onChange={(e) => escolherEqMarca(e.target.value)} className="lg-select" disabled={!eqCategoria}>
                          <option value="">— Selecione —</option>
                          {eqMarcas.map((m) => <option key={m} value={m}>{m}</option>)}
                          {eqCategoria && <option value={OUTRO}>Outro (digitar manualmente)</option>}
                        </select>
                      </div>
                      <div className="lg-field">
                        <label htmlFor="eq-modelo">Modelo</label>
                        <select id="eq-modelo" value={eqModelo} onChange={(e) => setEqModelo(e.target.value)} className="lg-select" disabled={!eqMarca || eqMarca === OUTRO}>
                          <option value="">— Selecione —</option>
                          {eqModelos.map((m) => <option key={m} value={m}>{m}</option>)}
                          {eqMarca && eqMarca !== OUTRO && <option value={OUTRO}>Outro (digitar manualmente)</option>}
                        </select>
                      </div>
                    </div>
                    {eqMarca === OUTRO ? (
                      <div className="dupla">
                        <div className="lg-field">
                          <label htmlFor="eq-marca-custom">Qual é a marca? *</label>
                          <input id="eq-marca-custom" value={eqMarcaCustom} onChange={(e) => setEqMarcaCustom(e.target.value)} className="lg-input" type="text" placeholder="Digite a marca" />
                        </div>
                        <div className="lg-field">
                          <label htmlFor="eq-modelo-custom">Qual é o modelo? <span className="opcional">(opcional)</span></label>
                          <input id="eq-modelo-custom" value={eqModeloCustom} onChange={(e) => setEqModeloCustom(e.target.value)} className="lg-input" type="text" placeholder="Digite o modelo" />
                        </div>
                      </div>
                    ) : eqModelo === OUTRO ? (
                      <div className="lg-field">
                        <label htmlFor="eq-modelo-custom2">Qual é o modelo? *</label>
                        <input id="eq-modelo-custom2" value={eqModeloCustom} onChange={(e) => setEqModeloCustom(e.target.value)} className="lg-input" type="text" placeholder="Digite o modelo" />
                      </div>
                    ) : null}
                    {carregandoEquip ? (
                      <p className="bloco-info">Carregando equipamentos...</p>
                    ) : equipamentoDescricao ? (
                      <p className="bloco-info">
                        <FileText size={14} />
                        Equipamento selecionado: <strong>{equipamentoDescricao}</strong>
                      </p>
                    ) : (
                      <p className="bloco-info neutro">{eqCategorias.length} equipamento(s) no catálogo. Complete a seleção acima.</p>
                    )}
                    <div className="lg-field" style={{ marginTop: 12 }}>
                      <label htmlFor="eq-patrimonios">Patrimônios / séries dos equipamentos quebrados <span className="opcional">(opcional)</span></label>
                      <textarea id="eq-patrimonios" value={eqPatrimonios} onChange={(e) => setEqPatrimonios(e.target.value)} className="lg-input textarea" placeholder="Um por linha (ex.: 123456, ABC-789)" rows={3} />
                      <p className="bloco-info neutro">O técnico confirma/corrige na conclusão do chamado.</p>
                    </div>
                  </section>
                )}
              </div>

              <footer className="acoes-rodape">
                <button type="button" className="lg-btn lg-btn-outline" onClick={voltarHome}>
                  <ArrowLeft size={15} />
                  Voltar
                </button>
                {podeAvancarPerguntas && (
                  <button type="button" className="lg-btn btn-continuar btn-grande" style={{ background: corCategoria }} onClick={avancarParaIdentificacao}>
                    Continuar
                    <ArrowRight size={15} />
                  </button>
                )}
              </footer>
            </>
          )}

          {passo === 2 && categoriaSelecionada && (
            <>
              {cabecalhoEtapa('Identificação', 'Informe seus dados para concluir o chamado.', voltarPerguntas)}

              <div className="resumo-pills" aria-label="Resumo do chamado">
                {resumoPills.map((pill) => <span key={pill} className="lg-pill">{pill}</span>)}
              </div>

              <form noValidate onSubmit={(e) => void enviar(e)}>
                {erroEnvio && (
                  <div className="erro-envio" role="alert">
                    <AlertTriangle size={16} />
                    <p>{erroEnvio}</p>
                  </div>
                )}

                <section className="lg-card bloco">
                  <div className="lg-field">
                    <label htmlFor="f-nome">Nome completo *</label>
                    <input id="f-nome" value={ident.nome} onChange={(e) => alterarIdent('nome', e.target.value)} className={`lg-input${erros.nome ? ' inv' : ''}`} type="text" placeholder="Ex.: Maria Silva" aria-invalid={!!erros.nome} />
                    {erros.nome && <p className="erro-campo">{erros.nome}</p>}
                  </div>
                  <div className="lg-field">
                    <label htmlFor="f-cargo">Cargo/Função *</label>
                    <select id="f-cargo" value={ident.cargo} onChange={(e) => alterarIdent('cargo', e.target.value)} className={`lg-select${erros.cargo ? ' inv' : ''}`} aria-invalid={!!erros.cargo}>
                      <option value="" disabled>— Selecione —</option>
                      {CARGOS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {erros.cargo && <p className="erro-campo">{erros.cargo}</p>}
                  </div>
                  <div className="lg-field">
                    <label htmlFor="f-email">E-mail institucional *</label>
                    <input id="f-email" value={ident.email} onChange={(e) => alterarIdent('email', e.target.value)} className={`lg-input${erros.email ? ' inv' : ''}`} type="email" placeholder="nome@educacao.sp.gov.br" aria-invalid={!!erros.email} />
                    {erros.email && <p className="erro-campo">{erros.email}</p>}
                    <p className="aviso-senha">
                      Perdeu a senha? Peça a categoria de acesso/senha: o serviço responde com um <strong>código de primeiro acesso</strong> e a
                      senha é criada por você, na tela de acesso. <strong>Nunca escreva sua senha aqui</strong> — ela não é enviada, não é
                      anotada e não chega a ninguém.
                    </p>
                  </div>
                  <div className="lg-field">
                    <label htmlFor="f-escola">Escola/Unidade *</label>
                    <select id="f-escola" value={ident.escola} onChange={(e) => alterarIdent('escola', e.target.value)} className={`lg-select${erros.escola ? ' inv' : ''}`} disabled={carregandoEscolas} aria-invalid={!!erros.escola}>
                      <option value="" disabled>— Selecione a escola —</option>
                      {escolas.map((e) => <option key={e} value={e}>{e}</option>)}
                    </select>
                    {erros.escola && <p className="erro-campo">{erros.escola}</p>}
                  </div>
                </section>

                <section className="lg-card bloco">
                  <div className="lg-field">
                    <label htmlFor="f-desc">Descrição adicional <span className="opcional">(opcional)</span></label>
                    <textarea id="f-desc" value={ident.descricaoAdicional} onChange={(e) => alterarIdent('descricaoAdicional', e.target.value)} className="lg-input textarea" rows={4} placeholder="Algo mais que a equipe deva saber?" />
                    {erros.descricaoAdicional && <p className="erro-campo">{erros.descricaoAdicional}</p>}
                  </div>

                  <div className="lg-field">
                    <span id="lbl-urgencia" className="label-urgencia">Urgência *</span>
                    <div className="urgencias" role="radiogroup" aria-labelledby="lbl-urgencia">
                      {URGENCIAS.map((u) => (
                        <button
                          key={u}
                          type="button"
                          className={`urgencia ${u.toLowerCase().replace('é', 'e')}${ident.urgencia === u ? ' sel' : ''}`}
                          role="radio"
                          aria-checked={ident.urgencia === u}
                          onClick={() => alterarIdent('urgencia', u)}
                        >
                          {u}
                          {u === 'Alta' && <small>(impacta o funcionamento)</small>}
                        </button>
                      ))}
                    </div>
                    {erros.urgencia && <p className="erro-campo">{erros.urgencia}</p>}
                  </div>

                  <div className="lg-field">
                    <label htmlFor="anexo">
                      Anexo{' '}
                      {exigeAnexo ? <span className="anexo-req">(obrigatório — fotos dos locais)</span> : <span className="opcional">(opcional — {LIMITE_ANEXO_TEXTO})</span>}
                    </label>
                    <input id="anexo" type="file" className="lg-input arquivo" accept={ACCEPT_ANEXO} onChange={onAnexoChange} />
                    {erros.anexo && <p className="erro-campo">{erros.anexo}</p>}
                    {anexo && (
                      <div className="anexo-info">
                        <Paperclip size={14} />
                        <span>{anexo.name} ({formatarTamanho(anexo.size)})</span>
                        <button type="button" className="anexo-remover" onClick={removerAnexo}>remover</button>
                      </div>
                    )}
                  </div>
                </section>

                <footer className="acoes-rodape">
                  <button type="button" className="lg-btn lg-btn-outline" onClick={voltarPerguntas}>
                    <ArrowLeft size={15} />
                    Voltar
                  </button>
                  <button type="submit" className="lg-btn lg-btn-primary btn-grande" disabled={enviando}>
                    {enviando ? <Loader2 className="spin" size={16} /> : <Send size={16} />}
                    {enviando ? 'Enviando...' : 'Enviar chamado'}
                  </button>
                </footer>
              </form>
            </>
          )}

          {passo === 3 && (
            <div className="lg-card sucesso">
              <div className="selo"><CheckCircle2 size={34} strokeWidth={2.2} /></div>
              <h2>Chamado registrado!</h2>
              <p className="sucesso-sub">Seu protocolo é:</p>
              <div className="protocolo-linha">
                <div className="protocolo-chip">{protocolo}</div>
                <button type="button" className="lg-btn lg-btn-outline btn-copiar" onClick={() => void copiarProtocolo()}>
                  {protocoloCopiado ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                  {protocoloCopiado ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <p className="sucesso-dica">
                Guarde este número junto com o e-mail informado no formulário — os dois juntos são o acesso para acompanhar o chamado. A
                equipe do SETEC foi notificada e entrará em contato com a sua unidade.
              </p>
              <div className="sucesso-acoes">
                <Link to={{ pathname: '/consulta', search: `?${new URLSearchParams({ protocolo, email: ident.email.trim() })}` }} className="lg-btn lg-btn-primary btn-grande">
                  <Search size={15} />
                  Acompanhar chamado
                </Link>
                <button type="button" className="lg-btn lg-btn-outline btn-grande" onClick={novoChamado}>Abrir outro chamado</button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="leg-rodape">SETEC · Unidade Regional de Ensino Leste 3 · Governo do Estado de São Paulo</footer>
    </div>
  )
}
