import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { AxiosError } from 'axios'
import {
  Camera, CheckCheck, CheckCircle2, ChevronDown, ClipboardPen, Clock, Copy, FileText, Heart, History,
  KeyRound, Layers, Loader2, Mail, MessageCircle, MessageSquare, Monitor, Paperclip, RefreshCcw,
  RotateCcw, School, Send, Settings, Star, ThumbsDown, ThumbsUp, UserPlus, Wrench, X,
  type LucideIcon,
} from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import StatusPill from '@/components/ui/StatusPill'
import {
  aceitarChamado, atualizarCategoriaChamado, atualizarStatusChamado, conferirChamado, concluirChamado,
  emailDoSolicitante, ehRecuperacaoDeSenha, encaminharChamado, getChamado, listarTecnicos,
  listarTecnicosDaUnidade, registrarAtividade, responderChamado, rotuloStatusChamado, STATUS_FLUXO,
  type AnexoMensagemPayload, type TecnicoDestino,
} from '@/api/chamados'
import { atualizarEquipamento, listarEquipamentosDaFilial, registrarManutencao } from '@/api/sce'
import { gerarCodigoPrimeiroAcesso } from '@/api/usuarios'
import { avaliarChamadoPorProtocolo, type FormularioCategoria } from '@/api/publico'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { ACCEPT_ANEXO, MAX_ANEXOS, validarArquivo } from '@/utils/anexos'
import { emailsDaUnidade } from '@/utils/emailsEscolas'
import { formatDateTime } from '@/utils/format'
import { GRUPO_UNIDADE, chaveDaCategoria, ehCategoriaComLiberacao, ordenarTecnicos } from '@/utils/tecnicos'
import { travarRolagem } from '@/utils/travarRolagem'
import { ROTULO_TIPO_ATIVIDADE, type Chamado, type Equipamento, type StatusChamado, type TipoAtividade } from '@/types'

type Secao = 'identificacao' | 'atendimento' | 'conversa' | 'historico' | 'matriz' | 'escola'
type Tom = 'green' | 'blue' | 'purple' | 'slate' | 'red' | 'yellow'

const AGUARDANDO_ACEITE: StatusChamado[] = ['ABERTO', 'ENCAMINHADO']
const COM_TECNICO_ACEITO: StatusChamado[] = ['ANDAMENTO', 'COMUNICADO', 'AGUARDANDO_CONFERENCIA']
const CAMPOS_COPIAVEIS = ['rg', 'cie', 'nome']
const NOMES_NOTA = ['', 'Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente']
const TOM_ATIVIDADE: Record<TipoAtividade, Tom> = { REGISTRO: 'blue', CONCLUSAO: 'purple', CONTESTACAO: 'red', APROVACAO: 'green' }

const COR_TOM: Record<Tom, string> = {
  green: '#22C55E', blue: '#3B82F6', purple: '#A855F7', slate: '#94A3B8', red: '#F43F5E', yellow: '#F5B921',
}

function normalizarNome(nome?: string | null) {
  return (nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase()
}

function extrairSubcategoria(tipo?: string | null): string {
  const t = (tipo || '').trim()
  const idx = t.indexOf(' - ')
  return idx < 0 ? '' : t.slice(idx + 3).trim()
}

function tomDaEntrada(texto: string): Tom {
  const t = texto.toLowerCase()
  if (t.includes('resolvido') || t.includes('concluído') || t.includes('concluido')) return 'green'
  if (t.includes('status alterado') || t.includes('aceito por')) return 'blue'
  if (t.includes('respond') || t.includes('comunicado')) return 'purple'
  return 'slate'
}

function partesDescricao(texto?: string | null) {
  return (texto || '').split(/\r?\n|\s*\|\s*/).map((p) => p.trim()).filter(Boolean)
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function SecaoGlass({ titulo, icone: Icone, tom, contador, aberta, alternar, children }: {
  titulo: string
  icone: LucideIcon
  tom: Tom
  contador?: ReactNode
  aberta: boolean
  alternar: () => void
  children: ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-[22px] border border-[var(--card-borda)] bg-[var(--campo-bg)]">
      <button type="button" onClick={alternar} aria-expanded={aberta} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--campo-bg)]">
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: `${COR_TOM[tom]}22`, color: COR_TOM[tom] }}>
            <Icone className="h-[18px] w-[18px]" />
          </span>
          <span className="font-bold text-ink">{titulo}</span>
          {contador != null && contador !== false && (
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: `${COR_TOM[tom]}22`, color: COR_TOM[tom] }}>{contador}</span>
          )}
        </span>
        <motion.span animate={{ rotate: aberta ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
          <ChevronDown className="h-4 w-4 text-ink-faint" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-line px-4 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function Caixa({ titulo, icone: Icone, children, destaque, refExterno }: { titulo: string; icone: LucideIcon; children: ReactNode; destaque?: Tom; refExterno?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={refExterno}
      className="mt-4 rounded-[18px] border p-4 first:mt-0"
      style={destaque ? { borderColor: `${COR_TOM[destaque]}55`, backgroundColor: `${COR_TOM[destaque]}10` } : { borderColor: 'var(--card-borda)', backgroundColor: 'var(--campo-bg)' }}
    >
      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink"><Icone className="h-4 w-4" /> {titulo}</h4>
      {children}
    </div>
  )
}

function Dica({ children, aviso }: { children: ReactNode; aviso?: boolean }) {
  return <p className={`mt-2 text-xs leading-relaxed ${aviso ? 'text-warn-text' : 'text-ink-faint'}`}>{children}</p>
}

function ListaAnexosLinks({ anexos }: { anexos?: Array<{ id: string; url: string; nome: string }> }) {
  if (!anexos?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {anexos.map((a) => (
        <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-[var(--card-borda)] bg-[var(--campo-bg)] px-2.5 py-1 text-[11px] font-semibold text-blue hover:border-blue/40">
          <Paperclip className="h-3 w-3" /> {a.nome}
        </a>
      ))}
    </div>
  )
}

function CampoAnexos({ rotulo, anexos, setAnexos, foto = false }: { rotulo: string; anexos: AnexoMensagemPayload[]; setAnexos: (a: AnexoMensagemPayload[]) => void; foto?: boolean }) {
  const ui = useUiStore()
  async function aoEscolher(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const novos = [...anexos]
    for (const arquivo of Array.from(input.files || [])) {
      if (novos.length >= MAX_ANEXOS) { ui.error(`Máximo de ${MAX_ANEXOS} anexos por mensagem.`); break }
      const problema = validarArquivo(arquivo)[0]
      if (problema) { ui.error(problema); continue }
      novos.push({ nome: arquivo.name, tipo: arquivo.type, base64: await fileToBase64(arquivo) })
    }
    setAnexos(novos)
    input.value = ''
  }
  return (
    <div className="mt-2">
      {foto ? (
        <label className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-blue/40 bg-blue-soft px-4 text-sm font-bold text-blue transition hover:border-blue hover:bg-blue/15 focus-within:ring-2 focus-within:ring-blue/50 active:scale-[0.98]">
          <Camera className="h-5 w-5" /> {rotulo}
          <input type="file" multiple accept={ACCEPT_ANEXO} className="sr-only" onChange={aoEscolher} />
        </label>
      ) : (
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-line-soft px-3 py-2 text-xs font-semibold text-ink-soft transition hover:border-accent/60 hover:text-ink">
          <Paperclip className="h-3.5 w-3.5" /> {rotulo}
          <input type="file" multiple accept={ACCEPT_ANEXO} className="sr-only" onChange={aoEscolher} />
        </label>
      )}
      {anexos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {anexos.map((a, i) => (
            <li key={`${a.nome}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-blue-soft px-2.5 py-1 text-[11px] font-semibold text-blue">
              <Paperclip className="h-3 w-3" /> {a.nome}
              <button type="button" title="Remover anexo" onClick={() => setAnexos(anexos.filter((_, j) => j !== i))} className="ml-0.5 flex h-4 min-h-0 w-4 items-center justify-center rounded-full hover:bg-blue/20"><X className="h-3 w-3" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Estrelas({ nota, tamanho = 26 }: { nota: number; tamanho?: number }) {
  return (
    <div className="mt-3 flex gap-1" aria-label={`Nota ${nota} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={tamanho} fill={i <= nota ? '#F5B921' : 'none'} color={i <= nota ? '#F5B921' : '#94A3B8'} />)}
    </div>
  )
}

interface Props {
  chamado: Chamado
  aberto: boolean
  fechar: () => void
  categorias: FormularioCategoria[]
  modoInicial?: 'conclusao' | 'encaminhar' | null
  aoMudar: (atualizado?: Chamado) => void
}

export default function ChamadoDetalhe({ chamado, aberto, fechar, categorias, modoInicial, aoMudar }: Props) {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const [, setParams] = useSearchParams()
  const nivel = auth.user?.nivel || ''
  const ehMatriz = nivel === 'ADMIN' || nivel === 'TECNICO'
  const ehAdmin = nivel === 'ADMIN'
  const ehEscola = nivel === 'GESTOR' || nivel === 'VISUALIZADOR'

  const [detalhe, setDetalhe] = useState<Chamado>(chamado)
  const [secao, setSecao] = useState<Secao | ''>('atendimento')
  const [acaoFluxo, setAcaoFluxo] = useState(false)
  const [salvando, setSalvando] = useState(false)

  const [registroAberto, setRegistroAberto] = useState(false)
  const [textoAtividade, setTextoAtividade] = useState('')
  const [anexosAtividade, setAnexosAtividade] = useState<AnexoMensagemPayload[]>([])
  const [conclusaoAberta, setConclusaoAberta] = useState(false)
  const [textoConclusao, setTextoConclusao] = useState('')
  const [anexosConclusao, setAnexosConclusao] = useState<AnexoMensagemPayload[]>([])
  const [equipamentosConclusao, setEquipamentosConclusao] = useState('')
  const [conferenciaAberta, setConferenciaAberta] = useState(false)
  const [modalidadeConferencia, setModalidadeConferencia] = useState<'aprovado' | 'contestar'>('aprovado')
  const [textoConferencia, setTextoConferencia] = useState('')
  const [anexosConferencia, setAnexosConferencia] = useState<AnexoMensagemPayload[]>([])

  const [reparadosRegistro, setReparadosRegistro] = useState<Set<string>>(new Set())
  const [reparadosConclusao, setReparadosConclusao] = useState<Set<string>>(new Set())
  const [modalEquip, setModalEquip] = useState<'registro' | 'conclusao' | null>(null)
  const [carregandoEquip, setCarregandoEquip] = useState(false)
  const [equipUnidade, setEquipUnidade] = useState<Equipamento[]>([])
  const [buscaEquip, setBuscaEquip] = useState('')
  const [selecaoEquip, setSelecaoEquip] = useState<Set<string>>(new Set())

  const [encaminharAberto, setEncaminharAberto] = useState(false)
  const [encaminhando, setEncaminhando] = useState(false)
  const [carregandoTecnicos, setCarregandoTecnicos] = useState(false)
  const [tecnicos, setTecnicos] = useState<TecnicoDestino[]>([])
  const [tecnicosDaUnidade, setTecnicosDaUnidade] = useState<TecnicoDestino[]>([])
  const [encDestino, setEncDestino] = useState('UNIDADE')
  const [encObservacao, setEncObservacao] = useState('')

  const [novoStatus, setNovoStatus] = useState<StatusChamado>(chamado.status)
  const [descricaoResolucao, setDescricaoResolucao] = useState(chamado.descricaoResolucao || '')
  const [perguntaEscola, setPerguntaEscola] = useState('')
  const [anexosPergunta, setAnexosPergunta] = useState<AnexoMensagemPayload[]>([])
  const [textoResposta, setTextoResposta] = useState('')

  const [novaCategoria, setNovaCategoria] = useState('')
  const [subcategoria, setSubcategoria] = useState('')
  const [categoriaOriginal, setCategoriaOriginal] = useState('')
  const [subcategoriaOriginal, setSubcategoriaOriginal] = useState('')
  const [salvandoCategoria, setSalvandoCategoria] = useState(false)

  const [respostaEscola, setRespostaEscola] = useState('')
  const [anexosResposta, setAnexosResposta] = useState<AnexoMensagemPayload[]>([])
  const [responderAberto, setResponderAberto] = useState(false)

  const [emitindoCodigo, setEmitindoCodigo] = useState(false)
  const [codigoSenha, setCodigoSenha] = useState<{ email: string; codigo: string } | null>(null)

  const [nota, setNota] = useState(0)
  const [notaHover, setNotaHover] = useState(0)
  const [comentarioAvaliacao, setComentarioAvaliacao] = useState('')
  const [enviandoAvaliacao, setEnviandoAvaliacao] = useState(false)
  const [erroAvaliacao, setErroAvaliacao] = useState('')
  const [avaliacaoEnviada, setAvaliacaoEnviada] = useState(0)

  const timelineRef = useRef<HTMLDivElement>(null)
  const conferenciaRef = useRef<HTMLDivElement>(null)
  const perguntaRef = useRef<HTMLDivElement>(null)
  const registroRef = useRef<HTMLTextAreaElement>(null)

  function chaveCategoriaDoChamado(c: Chamado | null): string {
    const raw = (c?.categoriaChave || '').trim()
    if (raw) return raw
    const tipoUp = (c?.tipo || '').trim().toUpperCase()
    if (tipoUp) {
      for (const cat of categorias) {
        const nomeUp = (cat.nome || '').trim().toUpperCase()
        const chaveUp = (cat.chave || '').trim().toUpperCase()
        if ((nomeUp && (tipoUp === nomeUp || tipoUp.startsWith(nomeUp + ' ') || tipoUp.startsWith(nomeUp + '-') || tipoUp.startsWith(nomeUp + '–'))) || (chaveUp && tipoUp.startsWith(chaveUp))) return cat.chave
      }
    }
    const norm = chaveDaCategoria(c).toLowerCase()
    return categorias.find((x) => x.chave.toLowerCase() === norm)?.chave || ''
  }

  function sincronizarCategoria(c: Chamado) {
    const chave = chaveCategoriaDoChamado(c)
    const sub = extrairSubcategoria(c.tipo)
    setNovaCategoria(chave)
    setSubcategoria(sub)
    setCategoriaOriginal(chave)
    setSubcategoriaOriginal(sub)
  }

  function aplicar(atualizado: Chamado) {
    setDetalhe(atualizado)
    setNovoStatus(atualizado.status)
  }

  useEffect(() => {
    sincronizarCategoria(chamado)
    if (modoInicial === 'conclusao' && COM_TECNICO_ACEITO.includes(chamado.status) && chamado.status !== 'AGUARDANDO_CONFERENCIA') {
      setConclusaoAberta(true)
      setTextoConclusao(chamado.descricaoResolucao || '')
    }
    let vivo = true
    getChamado(chamado.id)
      .then((completo) => { if (vivo) { setDetalhe(completo); sincronizarCategoria(completo) } })
      .catch(() => {})
    if (modoInicial === 'encaminhar') void abrirEncaminhar()
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    if (!aberto) setParams((p) => { if (!p.has('chamado')) return p; const n = new URLSearchParams(p); n.delete('chamado'); return n }, { replace: true })
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    return travarRolagem()
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !modalEquip && !codigoSenha) fechar() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey) }
  }, [aberto, modalEquip, codigoSenha, fechar])

  useEffect(() => {
    const el = timelineRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [detalhe.historico, secao])

  const chaveCategoria = chaveDaCategoria(detalhe)
  const categoriaLiberada = ehCategoriaComLiberacao(chaveCategoria)
  const souEuResponsavel = detalhe.responsavelId && auth.user?.id
    ? detalhe.responsavelId === auth.user.id
    : !!detalhe.responsavel && normalizarNome(detalhe.responsavel) === normalizarNome(auth.user?.nome)
  const souDaMatriz = ehMatriz && (ehAdmin || souEuResponsavel)
  const podeAceitar = !acaoFluxo && souDaMatriz && AGUARDANDO_ACEITE.includes(detalhe.status)
  const podeRegistrar = !acaoFluxo && souDaMatriz && COM_TECNICO_ACEITO.includes(detalhe.status) && detalhe.status !== 'AGUARDANDO_CONFERENCIA'
  const podeConcluir = podeRegistrar
  const podeConferir = !acaoFluxo && ehEscola && detalhe.status === 'AGUARDANDO_CONFERENCIA'
  const atividades = detalhe.atividades || []
  const conversa = detalhe.mensagens || []
  const ultimaPergunta = [...conversa].reverse().find((m) => m.tipo === 'PERGUNTA') || null
  const emailsEscola = emailsDaUnidade(detalhe.unidade)
  const chamadoDeSenha = ehRecuperacaoDeSenha(detalhe)
  const emailDaUnidade = emailDoSolicitante(detalhe)
  const podeResponderComCodigo = ehAdmin && chamadoDeSenha && !!emailDaUnidade && detalhe.status !== 'RESOLVIDO'
  const eDono = !!detalhe.email && detalhe.email.trim().toLowerCase() === auth.user?.email?.trim().toLowerCase()
  const podeAvaliar = ehEscola && detalhe.status === 'RESOLVIDO' && !!detalhe.conferidoEm && !detalhe.avaliacao && !avaliacaoEnviada

  const ehPortalNet = chaveCategoria === 'PORTALNET' || /portal\s*net/i.test(detalhe.tipo || '')
  const linhasDescricao = partesDescricao(detalhe.descricao)
  const camposPortalNet = useMemo(() => {
    if (!ehPortalNet) return null
    const campos: Record<string, string> = {}
    for (const parte of linhasDescricao) {
      const idx = parte.indexOf(':')
      if (idx > 0) {
        const chave = parte.slice(0, idx).trim()
        const valor = parte.slice(idx + 1).trim()
        if (chave && valor) campos[chave] = valor
      }
    }
    return Object.keys(campos).length ? campos : null
  }, [ehPortalNet, detalhe.descricao])
  const extrasPortalNet = ehPortalNet
    ? linhasDescricao.filter((p) => { const i = p.indexOf(':'); return !(i > 0 && p.slice(0, i).trim() && p.slice(i + 1).trim()) })
    : []

  const historico = (detalhe.historico || '').split('\n').map((l) => l.trim()).filter(Boolean).map((linha) => {
    if (linha.startsWith('[')) {
      const fecha = linha.indexOf(']')
      if (fecha > 1) return { horario: linha.slice(1, fecha), texto: linha.slice(fecha + 1).trim(), tom: tomDaEntrada(linha) }
    }
    return { horario: null as string | null, texto: linha, tom: tomDaEntrada(linha) }
  })

  const categoriaAdmin = categorias.find((c) => c.chave === novaCategoria) || null
  const perguntaSub = categoriaAdmin?.perguntas?.find((p) => p.ativa && p.tipo === 'OPCOES' && p.opcoes?.length) || null
  const opcoesSub = (perguntaSub?.opcoes || []).map((o) => o.rotulo)
  const opcoesSubComAtual = subcategoria && !opcoesSub.includes(subcategoria) ? [subcategoria, ...opcoesSub] : opcoesSub

  const gruposTecnicos = useMemo(() => {
    const atende = new Set(tecnicosDaUnidade.map((t) => t.id))
    const rotulo = (t: TecnicoDestino) => t.abertos === undefined ? t.nome : `${t.nome} · ${t.abertos} aberto${t.abertos === 1 ? '' : 's'}`
    const ordenados = ordenarTecnicos(tecnicos, { categoriaChave: chaveCategoria })
    const daUnidade = ordenados.filter((t) => atende.has(t.id))
    const outros = ordenados.filter((t) => !atende.has(t.id))
    const grupos: Array<{ nome: string; opcoes: Array<{ valor: string; rotulo: string }> }> = []
    if (daUnidade.length) grupos.push({ nome: GRUPO_UNIDADE, opcoes: daUnidade.map((t) => ({ valor: `TEC:${t.id}`, rotulo: rotulo(t) })) })
    if (outros.length) grupos.push({ nome: categoriaLiberada ? 'Liberados para este assunto' : 'Outros técnicos', opcoes: outros.map((t) => ({ valor: `TEC:${t.id}`, rotulo: rotulo(t) })) })
    return grupos
  }, [tecnicos, tecnicosDaUnidade, chaveCategoria, categoriaLiberada])
  const unidadeNaLista = gruposTecnicos[0]?.nome === GRUPO_UNIDADE
  const sugerido = tecnicosDaUnidade[0]
  const rotuloTecnicoUnidade = carregandoTecnicos ? 'Carregando técnicos...'
    : !sugerido ? 'Técnico da unidade — nenhum técnico cadastrado'
      : !unidadeNaLista ? 'Técnico da unidade'
        : `Técnico da unidade — ${sugerido.nome} (sugerido)`
  const podeEncaminhar = !encaminhando && (encDestino === 'UNIDADE' || encDestino.startsWith('TEC:'))

  const equipFiltrados = useMemo(() => {
    const termo = buscaEquip.trim().toLowerCase()
    if (!termo) return equipUnidade
    return equipUnidade.filter((e) => [e.patrimonio, e.numeroSerie, e.numeroEtiqueta, e.modelo].some((v) => (v || '').toLowerCase().includes(termo)))
  }, [equipUnidade, buscaEquip])

  function irPara(s: Secao, ref?: React.RefObject<HTMLDivElement>) {
    setSecao(s)
    if (ref) setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 320)
  }

  function rolarParaRegistro() {
    setTimeout(() => {
      const campo = registroRef.current
      if (!campo) return
      campo.scrollIntoView({ behavior: 'smooth', block: 'center' })
      campo.focus({ preventScroll: true })
    }, 320)
  }

  function alternarRegistro() {
    const abrir = !registroAberto
    setRegistroAberto(abrir)
    if (abrir) { setConclusaoAberta(false); setTextoConclusao(''); setAnexosConclusao([]); rolarParaRegistro() }
    else { setTextoAtividade(''); setAnexosAtividade([]) }
    setSecao('atendimento')
  }

  function alternarConclusao() {
    const abrir = !conclusaoAberta
    setConclusaoAberta(abrir)
    if (abrir) { setRegistroAberto(false); setTextoAtividade(''); setAnexosAtividade([]); setTextoConclusao(detalhe.descricaoResolucao || '') }
    else setTextoConclusao('')
    setAnexosConclusao([])
    setSecao('atendimento')
  }

  async function aceitar() {
    if (acaoFluxo) return
    setAcaoFluxo(true)
    try {
      const atualizado = await aceitarChamado(detalhe.id)
      aplicar(atualizado)
      ui.success('Chamado aceito! O horário ficou registrado.')
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível aceitar o chamado.'))
    } finally {
      setAcaoFluxo(false)
    }
  }

  async function abrirEncaminhar() {
    setSecao('matriz')
    setEncaminharAberto(true)
    setEncDestino('UNIDADE')
    setEncObservacao('')
    setTecnicos([])
    setTecnicosDaUnidade([])
    setCarregandoTecnicos(true)
    try {
      const [daUnidade, todos] = await Promise.all([
        listarTecnicosDaUnidade(chamado.id).catch(() => []),
        listarTecnicos(chaveDaCategoria(chamado)).catch(() => []),
      ])
      setTecnicosDaUnidade(daUnidade)
      setTecnicos(todos)
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar os técnicos.'))
    } finally {
      setCarregandoTecnicos(false)
    }
  }

  async function confirmarEncaminhar() {
    if (!podeEncaminhar) return
    if (detalhe.responsavel && !window.confirm(`O chamado já tem ${detalhe.responsavel} como responsável. Reencaminhar para outro técnico?`)) return
    setEncaminhando(true)
    try {
      const ehUnidade = encDestino === 'UNIDADE'
      const res = await encaminharChamado(detalhe.id, {
        modo: ehUnidade ? 'UNIDADE' : 'TECNICO',
        tecnicoId: ehUnidade ? undefined : encDestino.slice(4),
        observacao: encObservacao.trim() || undefined,
      })
      aplicar(res.chamado)
      setEncaminharAberto(false)
      ui.success(`Chamado encaminhado para ${res.tecnico.nome}.`)
      aoMudar(res.chamado)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao encaminhar o chamado.'))
    } finally {
      setEncaminhando(false)
    }
  }

  async function abrirSelecaoEquipamentos(contexto: 'registro' | 'conclusao') {
    setModalEquip(contexto)
    setCarregandoEquip(true)
    setBuscaEquip('')
    setSelecaoEquip(new Set(contexto === 'registro' ? reparadosRegistro : reparadosConclusao))
    try {
      const lista = await listarEquipamentosDaFilial(detalhe.unidade)
      const unidade = detalhe.unidade.toLowerCase()
      setEquipUnidade(lista.filter((e) => (e.unidade || '').toLowerCase() === unidade || (e.unidade || '').toLowerCase().includes(unidade.split(' ')[0])))
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar os equipamentos da unidade.'))
      setEquipUnidade([])
    } finally {
      setCarregandoEquip(false)
    }
  }

  function confirmarSelecaoEquipamentos() {
    if (modalEquip === 'registro') setReparadosRegistro(new Set(selecaoEquip))
    else if (modalEquip === 'conclusao') setReparadosConclusao(new Set(selecaoEquip))
    setModalEquip(null)
  }

  async function processarEquipamentosManutencao(texto: string, ids: Set<string>) {
    if (!ids.size) return
    try {
      const lista = await listarEquipamentosDaFilial()
      const selecionados = lista.filter((eq) => ids.has(eq.id))
      await Promise.all(selecionados.map((eq) => registrarManutencao(eq.id, texto, 'Em andamento').catch(() => {})))
      if (selecionados.length) ui.success(`${selecionados.length} equipamento(s) registrado(s) como em manutenção.`)
    } catch {
      return
    }
  }

  async function salvarRegistro() {
    if (acaoFluxo) return
    const texto = textoAtividade.trim()
    if (!texto) { ui.error('Descreva o que foi feito.'); return }
    const ids = new Set(reparadosRegistro)
    setAcaoFluxo(true)
    try {
      const atividade = await registrarAtividade(detalhe.id, { texto, anexos: anexosAtividade })
      setDetalhe((d) => ({ ...d, atividades: [...(d.atividades || []), atividade] }))
      setRegistroAberto(false)
      setTextoAtividade('')
      setAnexosAtividade([])
      ui.success('Registro adicionado ao atendimento.')
      await processarEquipamentosManutencao(texto, ids)
      setReparadosRegistro(new Set())
    } catch (e) {
      ui.error(apiError(e, 'Falha ao registrar o atendimento.'))
    } finally {
      setAcaoFluxo(false)
    }
  }

  async function salvarConclusao() {
    if (acaoFluxo) return
    const texto = textoConclusao.trim()
    if (!texto) { ui.error('Registre o que foi feito — é isso que a escola vai conferir.'); return }
    const manual = equipamentosConclusao.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean)
    const ids = new Set(reparadosConclusao)
    setAcaoFluxo(true)
    try {
      const listaEquip = await listarEquipamentosDaFilial()
      const selecionados = listaEquip.filter((eq) => ids.has(eq.id))
      const equipamentos = [...manual, ...selecionados.map((eq) => eq.patrimonio || eq.numeroSerie || eq.id).filter(Boolean)]
      const atualizado = await concluirChamado(detalhe.id, { texto, anexos: anexosConclusao, equipamentos })
      aplicar(atualizado)
      setConclusaoAberta(false)
      setAnexosConclusao([])
      ui.success('Atendimento concluído. A escola foi avisada para conferir.')
      const alvo = new Set(equipamentos.map((e) => e.toLowerCase()))
      const encontrados = listaEquip.filter((eq) => alvo.has((eq.patrimonio || '').toLowerCase()) || alvo.has((eq.numeroSerie || '').toLowerCase()) || alvo.has(eq.id.toLowerCase()))
      await Promise.all(encontrados.map((eq) => registrarManutencao(eq.id, texto, 'Concluído').catch(() => {})))
      await Promise.all(encontrados.map((eq) => atualizarEquipamento(eq.id, { status: 'Disponível', statusManutencao: 'Concluído', numeroChamadoManutencao: '' }).catch(() => {})))
      if (encontrados.length) ui.success(`${encontrados.length} equipamento(s) atualizado(s) no inventário.`)
      setEquipamentosConclusao('')
      setReparadosConclusao(new Set())
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao concluir o atendimento.'))
    } finally {
      setAcaoFluxo(false)
    }
  }

  function abrirConferencia(modalidade: 'aprovado' | 'contestar') {
    setModalidadeConferencia(modalidade)
    setConferenciaAberta(true)
    setTextoConferencia('')
    setAnexosConferencia([])
  }

  async function salvarConferencia() {
    if (acaoFluxo) return
    const texto = textoConferencia.trim()
    const contestando = modalidadeConferencia === 'contestar'
    if (contestando && !texto) { ui.error('Registre o que ficou faltando para o técnico refazer.'); return }
    setAcaoFluxo(true)
    try {
      const atualizado = await conferirChamado(detalhe.id, { aprovado: !contestando, texto: texto || undefined, anexos: anexosConferencia })
      aplicar(atualizado)
      setConferenciaAberta(false)
      setAnexosConferencia([])
      ui.success(contestando ? `Chamado reaberto (${atualizado.reaberturas ?? 1}x). Administrador e técnico foram avisados.` : 'Chamado concluído. O técnico foi avisado.')
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, contestando ? 'Falha ao reabrir o chamado.' : 'Falha ao concluir o chamado.'))
    } finally {
      setAcaoFluxo(false)
    }
  }

  async function salvarStatus() {
    if (ehMatriz && novoStatus === 'COMUNICADO' && detalhe.status !== 'COMUNICADO' && !perguntaEscola.trim()) {
      ui.error('Escreva a pergunta/solicitação para o solicitante antes de salvar.')
      return
    }
    setSalvando(true)
    try {
      const atualizado = await atualizarStatusChamado(detalhe.id, {
        status: novoStatus,
        descricaoResolucao: descricaoResolucao || undefined,
        ...(novoStatus === 'COMUNICADO' && perguntaEscola.trim() ? { pergunta: perguntaEscola.trim(), perguntaAnexos: anexosPergunta } : {}),
      })
      aplicar(atualizado)
      setPerguntaEscola('')
      setAnexosPergunta([])
      ui.success(`Chamado ${atualizado.protocolo} atualizado para "${rotuloStatusChamado(atualizado.status)}".`)
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao atualizar o status.'))
    } finally {
      setSalvando(false)
    }
  }

  function trocarCategoria(nova: string) {
    setNovaCategoria(nova)
    if (nova === categoriaOriginal) { setSubcategoria(subcategoriaOriginal); return }
    const cat = categorias.find((c) => c.chave === nova)
    const opcoes = (cat?.perguntas?.find((p) => p.ativa && p.tipo === 'OPCOES' && p.opcoes?.length)?.opcoes || []).map((o) => o.rotulo)
    setSubcategoria(opcoes[0] || '')
  }

  async function salvarCategoria() {
    if (salvandoCategoria) return
    const payload: { categoriaChave?: string; tipo?: string } = {}
    if (novaCategoria && novaCategoria !== (detalhe.categoriaChave || '')) payload.categoriaChave = novaCategoria
    const nomeCategoria = categoriaAdmin?.nome || detalhe.tipo?.split(' - ')[0]?.trim() || ''
    const tipoNovo = subcategoria ? `${nomeCategoria} - ${subcategoria}` : nomeCategoria
    if (tipoNovo && tipoNovo !== (detalhe.tipo || '')) payload.tipo = tipoNovo
    if (!Object.keys(payload).length) { ui.error('Nada para alterar.'); return }
    setSalvandoCategoria(true)
    try {
      const atualizado = await atualizarCategoriaChamado(detalhe.id, payload)
      setDetalhe(atualizado)
      setNovaCategoria(chaveCategoriaDoChamado(atualizado))
      setSubcategoria(extrairSubcategoria(atualizado.tipo))
      ui.success(`Categoria/subcategoria do chamado ${atualizado.protocolo} atualizada.`)
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao alterar a categoria/subcategoria.'))
    } finally {
      setSalvandoCategoria(false)
    }
  }

  async function enviarComentario() {
    if (!textoResposta.trim()) return
    setSalvando(true)
    try {
      setDetalhe(await responderChamado(detalhe.id, { texto: textoResposta.trim() }))
      setTextoResposta('')
      ui.success('Comentário registrado no histórico.')
    } catch (e) {
      ui.error(apiError(e, 'Falha ao registrar resposta.'))
    } finally {
      setSalvando(false)
    }
  }

  async function responderComCodigo() {
    if (!podeResponderComCodigo || emitindoCodigo) return
    setEmitindoCodigo(true)
    try {
      const { codigo } = await gerarCodigoPrimeiroAcesso(emailDaUnidade)
      const texto = `Código de primeiro acesso: ${codigo}\n\nUse este código na tela de acesso do portal para criar a sua senha por lá. Ele vale uma vez só e expira em 24 horas; se não usar, peça um novo.\n\nA Matriz não recebe, não gera e não vê a senha de ninguém.`
      const atualizado = await responderChamado(detalhe.id, { texto })
      setDetalhe(atualizado)
      setCodigoSenha({ email: emailDaUnidade, codigo })
      ui.success(`Código enviado ao chamado ${atualizado.protocolo}.`)
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível gerar o código de acesso.'))
    } finally {
      setEmitindoCodigo(false)
    }
  }

  async function responderAoChamado() {
    if (!respostaEscola.trim()) return
    setSalvando(true)
    try {
      const atualizado = await responderChamado(detalhe.id, { texto: respostaEscola.trim(), anexos: anexosResposta })
      aplicar(atualizado)
      setRespostaEscola('')
      setAnexosResposta([])
      setResponderAberto(false)
      ui.success('Resposta enviada para a equipe.')
      aoMudar(atualizado)
    } catch (e) {
      ui.error(apiError(e, 'Falha ao enviar a resposta.'))
    } finally {
      setSalvando(false)
    }
  }

  async function enviarAvaliacao() {
    if (enviandoAvaliacao) return
    if (nota < 1) { setErroAvaliacao('Escolha uma nota de 1 a 5 estrelas.'); return }
    setErroAvaliacao('')
    setEnviandoAvaliacao(true)
    try {
      await avaliarChamadoPorProtocolo(detalhe.protocolo, auth.user?.email || '', { nota, comentario: comentarioAvaliacao.trim() || undefined })
      setDetalhe((d) => ({ ...d, avaliacao: { nota, comentario: comentarioAvaliacao.trim() || null } }))
      setAvaliacaoEnviada(nota)
    } catch (e) {
      const status = (e as AxiosError).response?.status
      setErroAvaliacao(
        status === 409 ? 'Este chamado já recebeu uma avaliação.'
          : status === 400 ? 'Este chamado ainda não está disponível para avaliação.'
            : status === 404 ? 'Não foi possível confirmar a avaliação deste chamado.'
              : 'Não foi possível enviar sua avaliação agora. Tente novamente.',
      )
    } finally {
      setEnviandoAvaliacao(false)
    }
  }

  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); ui.success('Copiado!') } catch { ui.error('Falha ao copiar') }
  }

  const acaoDoMomento = (() => {
    if (podeConferir) return { titulo: 'Confira o atendimento', dica: `A equipe concluiu em ${detalhe.concluidoEm ? formatDateTime(detalhe.concluidoEm) : '—'}. Confira os registros abaixo e diga se ficou tudo certo.`, rotulo: 'Ver a decisão', tom: 'purple' as Tom, icone: ClipboardPen, acao: () => irPara('atendimento', conferenciaRef) }
    if (ehEscola && detalhe.status === 'COMUNICADO') return { titulo: 'A equipe precisa de um retorno', dica: 'Responda a pergunta para o atendimento continuar.', rotulo: 'Ver a pergunta', tom: 'purple' as Tom, icone: MessageCircle, acao: () => irPara('escola', perguntaRef) }
    if (podeAceitar) return { titulo: 'Este chamado é seu', dica: detalhe.responsavel ? `Encaminhado para ${detalhe.responsavel}. Aceite para assumir o atendimento.` : 'Aceite para assumir o atendimento.', rotulo: 'Aceitar chamado', tom: 'blue' as Tom, icone: CheckCheck, acao: () => void aceitar() }
    if (podeRegistrar) return { titulo: 'Chamado em suas mãos', dica: atividades.some((a) => a.tipo === 'REGISTRO') ? 'Pode registrar mais uma visita ou concluir quando terminar.' : 'Registre o que você fez. Pode registrar quantas vezes quiser.', rotulo: 'Registrar o que foi feito', tom: 'blue' as Tom, icone: ClipboardPen, acao: () => { setSecao('atendimento'); if (!registroAberto && !conclusaoAberta) alternarRegistro(); else if (registroAberto) rolarParaRegistro() } }
    if (souDaMatriz && !detalhe.responsavel && !detalhe.aceitoEm) return { titulo: 'Falta um responsável', dica: 'Este chamado não tem técnico. Encaminhe para um poder aceitar.', rotulo: 'Encaminhar para técnico', tom: 'yellow' as Tom, icone: UserPlus, acao: () => void abrirEncaminhar() }
    return null
  })()

  const passos = [
    { rotulo: 'Aceito', icone: CheckCheck, feito: !!detalhe.aceitoEm, atual: podeAceitar },
    { rotulo: 'Registro', icone: ClipboardPen, feito: atividades.some((a) => a.tipo === 'REGISTRO'), atual: podeRegistrar },
    { rotulo: 'Concluído', icone: Send, feito: !!detalhe.concluidoEm, atual: podeConcluir },
    { rotulo: 'Conferência', icone: School, feito: !!detalhe.conferidoEm, atual: detalhe.status === 'AGUARDANDO_CONFERENCIA' },
  ]
  const notaExibida = notaHover || nota
  const alternarSecao = (s: Secao) => setSecao((atual) => (atual === s ? '' : s))

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {aberto && (
            <motion.div key="fundo" className="fixed inset-0 z-[60] flex justify-end bg-[#040B18]/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fechar}>
              <motion.aside
                role="dialog"
                aria-modal="true"
                aria-label={`Chamado #${detalhe.protocolo}`}
                initial={reduzirMovimento ? { opacity: 0 } : { x: '100%', opacity: 0.6 }}
                animate={{ x: 0, opacity: 1 }}
                exit={reduzirMovimento ? { opacity: 0 } : { x: '100%', opacity: 0.6 }}
                transition={{ type: 'spring', stiffness: 320, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                className="card-elev relative m-0 flex h-full w-full max-w-[760px] flex-col overflow-hidden rounded-none sm:m-3 sm:h-[calc(100%-24px)] sm:rounded-[28px]"
              >
                {acaoFluxo && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[var(--card-elev-bg)] backdrop-blur-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-accent-text" />
                    <p className="text-sm font-semibold text-ink-soft">Processando, aguarde...</p>
                  </div>
                )}

                <header className="relative overflow-hidden border-b border-line px-5 pb-5 pt-5 sm:px-7">
                  <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-[#2563EB] opacity-20 blur-[60px]" aria-hidden="true" />
                  <div className="pointer-events-none absolute -left-10 top-10 h-40 w-40 rounded-full bg-[#F5B921] opacity-15 blur-[60px]" aria-hidden="true" />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-ink-faint">#{detalhe.protocolo}</span>
                        <StatusPill status={rotuloStatusChamado(detalhe.status)} />
                        {detalhe.urgencia === 'Alta' && <span className="rounded-full bg-crit-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-crit-text">urgente</span>}
                        {!!detalhe.reaberturas && <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2 py-0.5 text-[10px] font-bold text-warn-text"><RotateCcw className="h-3 w-3" /> reaberto {detalhe.reaberturas}x</span>}
                      </div>
                      <h2 className="mt-2 text-xl font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-2xl">{detalhe.unidade}</h2>
                      <p className="mt-1 text-sm text-ink-soft">
                        {detalhe.solicitante}{detalhe.funcao ? ` · ${detalhe.funcao}` : ''}{detalhe.responsavel ? ` · técnico ${detalhe.responsavel}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-faint">{detalhe.tipo}</p>
                    </div>
                    <button type="button" onClick={fechar} className="icon-button flex-none" aria-label="Fechar chamado"><X className="h-5 w-5" /></button>
                  </div>
                </header>

                <div className="thin-scrollbar flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
                  <AnimatePresence mode="popLayout">
                    {acaoDoMomento && (
                      <motion.div
                        key={acaoDoMomento.titulo}
                        initial={{ opacity: 0, y: -10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        className="relative overflow-hidden rounded-[22px] border p-4 sm:p-5"
                        style={{ borderColor: `${COR_TOM[acaoDoMomento.tom]}55`, background: `linear-gradient(135deg, ${COR_TOM[acaoDoMomento.tom]}22, ${COR_TOM[acaoDoMomento.tom]}08)` }}
                      >
                        <p className="font-extrabold text-ink">{acaoDoMomento.titulo}</p>
                        {acaoDoMomento.dica && <p className="mt-1 text-sm text-ink-soft">{acaoDoMomento.dica}</p>}
                        <motion.button
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.97 }}
                          disabled={acaoFluxo}
                          onClick={acaoDoMomento.acao}
                          className={`ds-reflexo mt-3 inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 text-sm font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_24px_-10px_rgba(4,11,24,0.6)] ${acaoDoMomento.tom === 'yellow' ? 'text-[#081A33]' : 'text-white'}`}
                          style={{ background: acaoDoMomento.tom === 'yellow' ? 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' : `linear-gradient(135deg, ${COR_TOM[acaoDoMomento.tom]}, ${COR_TOM[acaoDoMomento.tom]}CC)` }}
                        >
                          <acaoDoMomento.icone className="h-5 w-5" /> {acaoDoMomento.rotulo}
                        </motion.button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <SecaoGlass titulo="Chamado" icone={FileText} tom="slate" contador={detalhe.urgencia === 'Alta' ? 'urgente' : null} aberta={secao === 'identificacao'} alternar={() => alternarSecao('identificacao')}>
                    <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
                      {[
                        ['Unidade', detalhe.unidade],
                        ['Solicitante', detalhe.solicitante],
                        ['Cargo / Função', detalhe.funcao || '—'],
                        ['E-mail do solicitante', detalhe.email || '—'],
                        ['Tipo', detalhe.tipo],
                        ['Urgência', detalhe.urgencia],
                        ['Responsável', detalhe.responsavel || '—'],
                        ...(detalhe.aceitoEm ? [['Aceito em', formatDateTime(detalhe.aceitoEm)]] : []),
                        ...(detalhe.concluidoEm ? [['Concluído em', formatDateTime(detalhe.concluidoEm)]] : []),
                      ].map(([dt, dd]) => (
                        <div key={dt}>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{dt}</dt>
                          <dd className="mt-0.5 break-words text-ink">{dd}</dd>
                        </div>
                      ))}
                      <div className="sm:col-span-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">E-mails da escola</dt>
                        <dd className="mt-1 flex flex-wrap gap-2">
                          {emailsEscola.length ? emailsEscola.map((e) => (
                            <span key={e.email} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--card-borda)] bg-[var(--campo-bg)] py-1 pl-3 pr-1 text-xs text-ink">
                              <Mail className="h-3.5 w-3.5 text-ink-faint" /> {e.email}
                              <button type="button" title="Copiar e-mail" onClick={() => copiar(e.email)} className="flex h-7 min-h-0 w-7 items-center justify-center rounded-full text-ink-faint hover:bg-blue-soft hover:text-blue"><Copy className="h-3.5 w-3.5" /></button>
                            </span>
                          )) : <span className="text-ink-faint">—</span>}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-4 rounded-[18px] border border-[var(--card-borda)] bg-[var(--campo-bg)] p-4">
                      <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink"><FileText className="h-4 w-4" /> Descrição</h4>
                      {camposPortalNet ? (
                        <>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {Object.entries(camposPortalNet).map(([chave, valor]) => (
                              <div key={chave} className="rounded-xl border border-line px-3 py-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">{chave}</div>
                                <div className="flex items-center justify-between gap-2 text-sm text-ink">
                                  <span className="break-all">{valor}</span>
                                  {CAMPOS_COPIAVEIS.includes(chave.trim().toLowerCase()) && (
                                    <button type="button" title={`Copiar ${chave}`} onClick={() => copiar(valor)} className="flex h-7 min-h-0 w-7 flex-none items-center justify-center rounded-lg text-ink-faint hover:bg-blue-soft hover:text-blue"><Copy className="h-3.5 w-3.5" /></button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          {extrasPortalNet.length > 0 && <div className="mt-3 space-y-1 text-sm text-ink-soft">{extrasPortalNet.map((t, i) => <p key={i}>{t}</p>)}</div>}
                        </>
                      ) : linhasDescricao.length ? (
                        <div className="space-y-1 text-sm leading-relaxed text-ink-soft">{linhasDescricao.map((l, i) => <p key={i}>{l}</p>)}</div>
                      ) : <p className="text-sm text-ink-soft">{detalhe.descricao}</p>}
                    </div>
                  </SecaoGlass>

                  <SecaoGlass titulo="Histórico" icone={History} tom="slate" contador={historico.length || null} aberta={secao === 'historico'} alternar={() => alternarSecao('historico')}>
                    <div ref={timelineRef} className="thin-scrollbar pr-1 sm:max-h-80 sm:overflow-y-auto sm:overscroll-contain">
                      <ol className="relative space-y-3 border-l border-line pl-5">
                        {historico.map((h, i) => (
                          <li key={i} className="relative">
                            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-[var(--card-elev-bg)]" style={{ backgroundColor: COR_TOM[h.tom] }} />
                            {h.horario && <span className="font-mono text-[10px] text-ink-faint">{h.horario}</span>}
                            <p className="text-sm text-ink">{h.texto}</p>
                          </li>
                        ))}
                        {historico.length === 0 && <li className="text-sm text-ink-faint">Sem registros no histórico.</li>}
                      </ol>
                    </div>
                  </SecaoGlass>

                  {conversa.length > 0 && (
                    <SecaoGlass titulo="Perguntas e respostas" icone={MessageSquare} tom="purple" contador={conversa.length} aberta={secao === 'conversa'} alternar={() => alternarSecao('conversa')}>
                      <div className="flex flex-col gap-3">
                        {conversa.map((m) => {
                          const pergunta = m.tipo === 'PERGUNTA'
                          return (
                            <div key={m.id} className={`max-w-[88%] rounded-[18px] px-4 py-3 ${pergunta ? 'self-start rounded-tl-md bg-purple/10' : 'self-end rounded-tr-md bg-blue-soft'}`}>
                              <span className="text-[11px] text-ink-faint">
                                <strong className="text-ink-soft">{pergunta ? 'Pergunta da matriz' : 'Resposta do solicitante'}</strong> · {m.autorNome} · {formatDateTime(m.createdAt)}
                              </span>
                              <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{m.texto}</p>
                              <ListaAnexosLinks anexos={m.anexos} />
                            </div>
                          )
                        })}
                      </div>
                    </SecaoGlass>
                  )}

                  <SecaoGlass titulo="Atendimento" icone={Wrench} tom="blue" contador={atividades.length || null} aberta={secao === 'atendimento'} alternar={() => alternarSecao('atendimento')}>
                    <ol className="flex flex-wrap items-center gap-1.5">
                      {passos.map((p, i) => (
                        <li key={p.rotulo} className="flex items-center gap-1.5">
                          {i > 0 && <span className="text-ink-faint">→</span>}
                          <motion.span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${p.feito ? 'border-green/30 bg-green-soft text-green' : p.atual ? 'border-accent/50 bg-accent-soft text-accent-dark' : 'border-line text-ink-faint'}`}
                            animate={p.atual && !reduzirMovimento ? { scale: [1, 1.06, 1] } : undefined}
                            transition={{ duration: 1.6, repeat: Infinity }}
                          >
                            <p.icone className="h-3 w-3" /> {p.rotulo}
                          </motion.span>
                        </li>
                      ))}
                    </ol>

                    {atividades.length ? (
                      <ol className="relative mt-4 space-y-4 border-l border-line pl-5">
                        {atividades.map((a) => (
                          <li key={a.id} className="relative">
                            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-[var(--card-elev-bg)]" style={{ backgroundColor: COR_TOM[TOM_ATIVIDADE[a.tipo]] }} />
                            <span className="font-mono text-[10px] text-ink-faint">{formatDateTime(a.criadoEm)}</span>
                            <p className="text-sm text-ink"><strong>{ROTULO_TIPO_ATIVIDADE[a.tipo]}</strong> — {a.autorNome}</p>
                            <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-soft">{a.texto}</p>
                            <ListaAnexosLinks anexos={a.anexos} />
                          </li>
                        ))}
                      </ol>
                    ) : <Dica>Nenhum registro ainda. O técnico anota aqui o que fez em cada visita.</Dica>}

                    <dl className="mt-4 grid gap-2 rounded-[18px] border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3 text-xs sm:grid-cols-3">
                      <div><dt className="font-semibold text-ink-faint">Aceito</dt><dd className="mt-0.5 text-ink">{detalhe.aceitoEm ? `${formatDateTime(detalhe.aceitoEm)}${detalhe.aceitoPor ? ` · ${detalhe.aceitoPor}` : ''}` : '—'}</dd></div>
                      <div><dt className="font-semibold text-ink-faint">Concluído pelo técnico</dt><dd className="mt-0.5 text-ink">{detalhe.concluidoEm ? formatDateTime(detalhe.concluidoEm) : '—'}</dd></div>
                      <div><dt className="font-semibold text-ink-faint">Conferido pela escola</dt><dd className="mt-0.5 text-ink">{detalhe.conferidoEm ? `${formatDateTime(detalhe.conferidoEm)}${detalhe.conferidoPor ? ` · ${detalhe.conferidoPor}` : ''}` : '—'}</dd></div>
                    </dl>

                    {podeRegistrar && (
                      <Caixa titulo="Registrar o serviço" icone={ClipboardPen}>
                        <Dica>Registre cada etapa do serviço. Pode repetir quantas vezes quiser — cada registro guarda data e hora.</Dica>
                        {!registroAberto ? (
                          <button type="button" onClick={alternarRegistro} className="btn btn-outline mt-3 w-full"><Paperclip className="h-4 w-4" /> Registrar o que foi feito</button>
                        ) : (
                          <div className="mt-3">
                            <textarea ref={registroRef} value={textoAtividade} onChange={(e) => setTextoAtividade(e.target.value)} className="input min-h-24" placeholder="Ex.: troquei o cabo de rede da sala 3 e o sinal normalizou." />
                            <CampoAnexos rotulo="Anexar foto" foto anexos={anexosAtividade} setAnexos={setAnexosAtividade} />
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={acaoFluxo} onClick={() => void abrirSelecaoEquipamentos('registro')} className="btn btn-outline"><Monitor className="h-4 w-4" /> Selecionar equipamentos ({reparadosRegistro.size})</button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={acaoFluxo || !textoAtividade.trim()} onClick={() => void salvarRegistro()} className="btn btn-primary">Salvar registro</button>
                              <button type="button" disabled={acaoFluxo} onClick={() => setRegistroAberto(false)} className="btn btn-ghost">Cancelar</button>
                            </div>
                          </div>
                        )}
                      </Caixa>
                    )}

                    {podeConcluir && (
                      <Caixa titulo="Concluir atendimento" icone={CheckCircle2}>
                        <Dica>Terminou? Escreva o que foi feito — é este texto que a escola lê para conferir.</Dica>
                        {!conclusaoAberta ? (
                          <button type="button" onClick={alternarConclusao} className="btn btn-primary mt-3 w-full"><CheckCircle2 className="h-4 w-4" /> Concluir atendimento</button>
                        ) : (
                          <div className="mt-3">
                            <textarea value={textoConclusao} onChange={(e) => setTextoConclusao(e.target.value)} className="input min-h-24" placeholder="O que foi feito de verdade? A escola lê este texto para conferir." />
                            <CampoAnexos rotulo="Fotos (opcional)" anexos={anexosConclusao} setAnexos={setAnexosConclusao} />
                            <button type="button" disabled={acaoFluxo} onClick={() => void abrirSelecaoEquipamentos('conclusao')} className="btn btn-outline mt-3"><Monitor className="h-4 w-4" /> Selecionar equipamentos reparados ({reparadosConclusao.size})</button>
                            <div className="field mt-3">
                              <label>Equipamentos reparados (patrimônio/série, opcional)</label>
                              <textarea value={equipamentosConclusao} onChange={(e) => setEquipamentosConclusao(e.target.value)} className="input" rows={2} placeholder="Um por linha" />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={acaoFluxo || !textoConclusao.trim()} onClick={() => void salvarConclusao()} className="btn btn-primary">Enviar para conferência</button>
                              <button type="button" disabled={acaoFluxo} onClick={() => setConclusaoAberta(false)} className="btn btn-ghost">Cancelar</button>
                            </div>
                          </div>
                        )}
                      </Caixa>
                    )}

                    {detalhe.status === 'AGUARDANDO_CONFERENCIA' && (
                      <Dica>Aguardando a <strong>escola</strong> conferir o serviço. Ela pode confirmar ou reabrir o chamado.</Dica>
                    )}

                    {podeConferir && (
                      <Caixa titulo="Conferência do atendimento" icone={ClipboardPen} destaque="purple" refExterno={conferenciaRef}>
                        <Dica>A equipe concluiu o serviço em <strong>{detalhe.concluidoEm ? formatDateTime(detalhe.concluidoEm) : '—'}</strong>. Confira os registros acima e diga se ficou tudo certo.</Dica>
                        {!conferenciaAberta ? (
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            <button type="button" disabled={acaoFluxo} onClick={() => abrirConferencia('aprovado')} className="btn btn-primary"><ThumbsUp className="h-4 w-4" /> Ficou tudo certo</button>
                            <button type="button" disabled={acaoFluxo} onClick={() => abrirConferencia('contestar')} className="btn border-crit/40 bg-crit-soft text-crit-text"><ThumbsDown className="h-4 w-4" /> Ficou faltando</button>
                          </div>
                        ) : (
                          <div className="mt-3">
                            <label htmlFor="texto-conferencia" className="text-xs font-semibold text-ink-soft">
                              {modalidadeConferencia === 'aprovado' ? <>Comentário <span className="text-ink-faint">opcional</span></> : <>O que ficou faltando <span className="text-crit-text">obrigatório</span></>}
                            </label>
                            <textarea id="texto-conferencia" value={textoConferencia} onChange={(e) => setTextoConferencia(e.target.value)} className="input mt-1 min-h-24" placeholder={modalidadeConferencia === 'aprovado' ? 'Tudo certo por aqui, obrigado.' : 'Ex.: a impressora continua sem imprimir, só ligou e piscou.'} />
                            <CampoAnexos rotulo="Fotos (opcional — comprovam o que ficou faltando)" anexos={anexosConferencia} setAnexos={setAnexosConferencia} />
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" disabled={acaoFluxo || (modalidadeConferencia === 'contestar' && !textoConferencia.trim())} onClick={() => void salvarConferencia()} className="btn btn-primary">
                                {acaoFluxo ? <Loader2 className="h-4 w-4 animate-spin" /> : modalidadeConferencia === 'aprovado' ? 'Confirmar e encerrar' : 'Reabrir chamado'}
                              </button>
                              <button type="button" disabled={acaoFluxo} onClick={() => setConferenciaAberta(false)} className="btn btn-ghost">Cancelar</button>
                            </div>
                            {modalidadeConferencia === 'contestar' && <Dica aviso>Ao reabrir, o chamado volta para a fila e o <strong>administrador</strong> e o <strong>técnico responsável</strong> recebem um aviso.</Dica>}
                          </div>
                        )}
                      </Caixa>
                    )}
                  </SecaoGlass>

                  {ehAdmin && (
                    <SecaoGlass titulo="Ações da matriz" icone={Settings} tom="yellow" aberta={secao === 'matriz'} alternar={() => alternarSecao('matriz')}>
                      <Caixa titulo="Encaminhar para técnico" icone={Wrench}>
                        {!encaminharAberto ? (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <Dica>{detalhe.responsavel ? <>Este chamado está com <strong>{detalhe.responsavel}</strong> como responsável.</> : 'Ainda sem responsável técnico.'}</Dica>
                            <button type="button" onClick={() => void abrirEncaminhar()} className="btn btn-outline"><UserPlus className="h-4 w-4" /> {detalhe.responsavel ? 'Reencaminhar' : 'Encaminhar'}</button>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap gap-2">
                              <select value={encDestino} onChange={(e) => setEncDestino(e.target.value)} disabled={carregandoTecnicos} className="input min-w-0 flex-1">
                                <option value="UNIDADE">{rotuloTecnicoUnidade}</option>
                                {gruposTecnicos.map((g) => (
                                  <optgroup key={g.nome} label={g.nome}>{g.opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</optgroup>
                                ))}
                              </select>
                              <button type="button" disabled={!podeEncaminhar} onClick={() => void confirmarEncaminhar()} className="btn btn-primary"><UserPlus className="h-4 w-4" /> Encaminhar</button>
                              <button type="button" disabled={encaminhando} onClick={() => setEncaminharAberto(false)} className="btn btn-ghost">Cancelar</button>
                            </div>
                            <input value={encObservacao} onChange={(e) => setEncObservacao(e.target.value)} maxLength={500} className="input mt-2" placeholder="Observação (opcional) — fica registrada no histórico" />
                            {carregandoTecnicos ? <Dica>Carregando técnicos...</Dica>
                              : categoriaLiberada && !tecnicosDaUnidade.length ? <Dica aviso>Nenhum técnico está liberado para este assunto no perfil. Em <strong>Configurações → Encaminhamento</strong> ou em <strong>Usuários → Escopo de tipos</strong> você marca quem atende esta categoria.</Dica>
                                : !tecnicosDaUnidade.length ? <Dica aviso>Nenhum técnico ativo atendendo {detalhe.unidade} está cadastrado — escolha um técnico na lista.</Dica>
                                  : !unidadeNaLista && categoriaLiberada ? <Dica aviso>Este chamado não é atendido pelo técnico de {detalhe.unidade}: em Sistemas e E-mail só entra quem tem a categoria liberada no perfil.</Dica>
                                    : detalhe.responsavel ? <Dica aviso>Ao encaminhar, <strong>{detalhe.responsavel}</strong> deixa de ser o responsável.</Dica> : null}
                          </>
                        )}
                      </Caixa>

                      <Caixa titulo="Alterar status" icone={RefreshCcw}>
                        <div className="flex flex-wrap gap-2">
                          <select value={novoStatus} onChange={(e) => setNovoStatus(e.target.value as StatusChamado)} className="input min-w-0 flex-1">
                            {STATUS_FLUXO.map((s) => <option key={s} value={s}>{rotuloStatusChamado(s)}</option>)}
                          </select>
                          <button type="button" disabled={salvando} onClick={() => void salvarStatus()} className="btn btn-primary">Salvar</button>
                        </div>
                        <Dica>Correção para casos fora do fluxo (erro de encaminhamento, chamado encerrado por decisão da matriz). O caminho normal é o botão da barra de ação acima.</Dica>
                        {novoStatus === 'COMUNICADO' && (
                          <div className="mt-3">
                            <textarea value={perguntaEscola} onChange={(e) => setPerguntaEscola(e.target.value)} className="input min-h-20" placeholder="O que você precisa que a escola informe ou faça?" />
                            <CampoAnexos rotulo="Anexar arquivos (opcional — ficam disponíveis por 7 dias)" anexos={anexosPergunta} setAnexos={setAnexosPergunta} />
                          </div>
                        )}
                        {novoStatus === 'AGUARDANDO_CONFERENCIA' && (
                          <textarea value={descricaoResolucao} onChange={(e) => setDescricaoResolucao(e.target.value)} className="input mt-3 min-h-20" placeholder="Descreva a conclusão (obrigatório informar o que foi feito)" />
                        )}
                      </Caixa>

                      <Caixa titulo="Alterar categoria e subcategoria" icone={Layers}>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="field">
                            <label>Categoria</label>
                            <select value={novaCategoria} onChange={(e) => trocarCategoria(e.target.value)} className="input">
                              <option value="" disabled>Selecione a categoria...</option>
                              {categorias.filter((c) => c.ativa).map((c) => <option key={c.id} value={c.chave}>{c.nome}</option>)}
                            </select>
                          </div>
                          <div className="field">
                            <label>Subcategoria (tipo)</label>
                            {opcoesSubComAtual.length
                              ? <select value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)} className="input">{opcoesSubComAtual.map((op) => <option key={op} value={op}>{op}</option>)}</select>
                              : <input value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)} className="input" placeholder="Subcategoria livre (sem opções cadastradas)" />}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" disabled={salvandoCategoria} onClick={() => void salvarCategoria()} className="btn btn-primary">
                            {salvandoCategoria && <Loader2 className="h-4 w-4 animate-spin" />}{salvandoCategoria ? 'Salvando...' : 'Salvar'}
                          </button>
                          <button type="button" disabled={salvandoCategoria} title="Voltar à categoria/subcategoria original do chamado" onClick={() => { setNovaCategoria(categoriaOriginal); setSubcategoria(subcategoriaOriginal); ui.success('Categoria/subcategoria restaurada para a original do chamado.') }} className="btn btn-outline"><RefreshCcw className="h-4 w-4" /> Restaurar</button>
                        </div>
                        <Dica>Reclassifica apenas a categoria e a subcategoria. Não altera status, responsável, atendimento nem histórico do chamado.</Dica>
                      </Caixa>

                      {podeResponderComCodigo && (
                        <Caixa titulo="Pedido de senha da unidade" icone={KeyRound} destaque="yellow">
                          <Dica>A Matriz não define a senha de ninguém. O que responde este chamado é um <strong>código de primeiro acesso</strong>, que a pessoa usa na tela de acesso do portal para criar a senha dela.</Dica>
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <span className="font-mono text-sm text-ink">{emailDaUnidade}</span>
                            <button type="button" disabled={emitindoCodigo} onClick={() => void responderComCodigo()} className="btn btn-primary">
                              {emitindoCodigo && <Loader2 className="h-4 w-4 animate-spin" />}{emitindoCodigo ? 'Gerando...' : 'Responder com código de acesso'}
                            </button>
                          </div>
                        </Caixa>
                      )}

                      <Caixa titulo="Adicionar comentário ao histórico" icone={Send}>
                        <div className="flex flex-wrap gap-2">
                          <input value={textoResposta} onChange={(e) => setTextoResposta(e.target.value)} className="input min-w-0 flex-1" placeholder="Escreva uma atualização..." />
                          <button type="button" disabled={salvando || !textoResposta.trim()} onClick={() => void enviarComentario()} className="btn btn-outline">Registrar</button>
                        </div>
                      </Caixa>
                    </SecaoGlass>
                  )}

                  {ehEscola && detalhe.status !== 'RESOLVIDO' && (
                    <SecaoGlass titulo="Ações da escola" icone={School} tom="purple" aberta={secao === 'escola'} alternar={() => alternarSecao('escola')}>
                      {!podeConferir && detalhe.status !== 'COMUNICADO' && (
                        <Caixa titulo="Aguardando a equipe" icone={Clock}>
                          <Dica>{detalhe.responsavel ? <>O técnico <strong>{detalhe.responsavel}</strong> está com o chamado ({rotuloStatusChamado(detalhe.status)}).</> : 'O chamado está na fila da equipe.'}</Dica>
                        </Caixa>
                      )}
                      {detalhe.status === 'COMUNICADO' && (
                        <Caixa titulo="Pergunta da matriz" icone={MessageCircle} destaque="purple" refExterno={perguntaRef}>
                          <p className="whitespace-pre-wrap text-sm text-ink">{ultimaPergunta?.texto || 'A equipe aguarda um retorno da sua unidade.'}</p>
                          <ListaAnexosLinks anexos={ultimaPergunta?.anexos} />
                          {!responderAberto ? (
                            <button type="button" onClick={() => setResponderAberto(true)} className="btn btn-primary mt-3">Responder chamado</button>
                          ) : (
                            <div className="mt-3">
                              <textarea value={respostaEscola} onChange={(e) => setRespostaEscola(e.target.value)} className="input min-h-24" placeholder="Escreva a resposta do solicitante..." />
                              <CampoAnexos rotulo="Anexar arquivos (opcional — ficam disponíveis por 7 dias)" anexos={anexosResposta} setAnexos={setAnexosResposta} />
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button type="button" disabled={salvando || !respostaEscola.trim()} onClick={() => void responderAoChamado()} className="btn btn-primary">Enviar resposta</button>
                                <button type="button" disabled={salvando} onClick={() => setResponderAberto(false)} className="btn btn-ghost">Cancelar</button>
                              </div>
                            </div>
                          )}
                        </Caixa>
                      )}
                    </SecaoGlass>
                  )}

                  {ehEscola && detalhe.status === 'RESOLVIDO' && (
                    <div className="rounded-[22px] border border-accent/40 bg-accent-soft/40 p-5">
                      {avaliacaoEnviada ? (
                        <>
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-crit-soft text-crit-text"><Heart className="h-5 w-5" /></span>
                            <div><h4 className="font-bold text-ink">Obrigado pela sua avaliação!</h4><p className="text-sm text-ink-soft">Seu retorno ajuda a equipe a melhorar o atendimento às escolas.</p></div>
                          </div>
                          <Estrelas nota={avaliacaoEnviada} />
                        </>
                      ) : detalhe.avaliacao ? (
                        <>
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent-soft text-accent-text"><Star className="h-5 w-5" /></span>
                            <div><h4 className="font-bold text-ink">Sua avaliação</h4><p className="text-sm text-ink-soft">Você já avaliou este atendimento. Obrigado — a equipe usa o comentário para melhorar o serviço.</p></div>
                          </div>
                          <Estrelas nota={detalhe.avaliacao.nota} />
                          {detalhe.avaliacao.comentario && <p className="mt-2 text-sm italic text-ink-soft">"{detalhe.avaliacao.comentario}"</p>}
                        </>
                      ) : podeAvaliar && eDono ? (
                        <>
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent-soft text-accent-text"><Star className="h-5 w-5" /></span>
                            <div><h4 className="font-bold text-ink">Avalie o atendimento</h4><p className="text-sm text-ink-soft">Este chamado foi concluído. Conte como foi o atendimento da nossa equipe — leva menos de um minuto e ajuda a melhorar.</p></div>
                          </div>
                          <div className="mt-3 flex items-center gap-1" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
                            {[1, 2, 3, 4, 5].map((i) => (
                              <motion.button key={i} type="button" whileHover={{ scale: 1.15, rotate: -6 }} whileTap={{ scale: 0.9 }} aria-label={`${i} ${i === 1 ? 'estrela' : 'estrelas'}`} onClick={() => setNota(i)} onMouseEnter={() => setNotaHover(i)} onMouseLeave={() => setNotaHover(0)} className="min-h-0 p-0.5">
                                <Star size={34} fill={i <= notaExibida ? '#F5B921' : 'none'} color={i <= notaExibida ? '#F5B921' : '#94A3B8'} />
                              </motion.button>
                            ))}
                            {nota > 0 && <span className="ml-2 text-sm font-bold text-accent-text">{NOMES_NOTA[nota]}</span>}
                          </div>
                          <label htmlFor="comentario-avaliacao" className="mt-3 block text-xs font-semibold text-ink-soft">Comentário <span className="text-ink-faint">opcional</span></label>
                          <textarea id="comentario-avaliacao" value={comentarioAvaliacao} onChange={(e) => setComentarioAvaliacao(e.target.value)} className="input mt-1" rows={3} placeholder="Conte como foi o atendimento (opcional)..." />
                          {erroAvaliacao && <p className="mt-2 text-xs font-semibold text-crit-text">{erroAvaliacao}</p>}
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <button type="button" disabled={enviandoAvaliacao || nota < 1} onClick={() => void enviarAvaliacao()} className="btn btn-primary">
                              {enviandoAvaliacao ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{enviandoAvaliacao ? 'Enviando...' : 'Enviar avaliação'}
                            </button>
                            {nota < 1 && <span className="text-xs text-ink-faint">Escolha uma nota para enviar.</span>}
                          </div>
                        </>
                      ) : podeAvaliar ? (
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-soft text-blue"><Star className="h-5 w-5" /></span>
                          <div><h4 className="font-bold text-ink">Avaliação</h4><p className="text-sm text-ink-soft">Este chamado foi aberto com outro e-mail, então só quem abriu pode avaliá-lo. Se preferir, use a tela de consulta com o e-mail da abertura.</p></div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      <BaseModal titulo="Código de primeiro acesso" aberto={!!codigoSenha} fechar={() => setCodigoSenha(null)}>
        {codigoSenha && (
          <div className="space-y-4 text-sm text-ink-soft">
            <p>Já foi registrado como resposta no chamado <strong className="text-ink">{detalhe.protocolo}</strong>. Repasse a <strong className="text-ink">{codigoSenha.email}</strong> — é com ele que a pessoa cria a própria senha na tela de acesso.</p>
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="rounded-2xl border border-accent/50 bg-accent-soft py-5 text-center font-mono text-3xl font-extrabold tracking-[0.4em] text-ink">
              {codigoSenha.codigo}
            </motion.div>
            <p className="text-xs text-ink-faint">Vale por 24 horas e só pode ser usado uma vez. Gerar outro código anula este.</p>
            <button type="button" onClick={() => void copiar(codigoSenha.codigo)} className="btn btn-outline"><Copy className="h-4 w-4" /> Copiar código</button>
          </div>
        )}
      </BaseModal>

      <BaseModal titulo="Selecionar equipamentos reparados" aberto={!!modalEquip} fechar={() => setModalEquip(null)} largura="max-w-4xl">
        <Dica>Unidade: <strong>{detalhe.unidade}</strong>. Marque os equipamentos que receberam manutenção.</Dica>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={buscaEquip} onChange={(e) => setBuscaEquip(e.target.value)} className="input min-w-0 flex-1" placeholder="Buscar por patrimônio, série, etiqueta ou modelo..." />
          <button type="button" disabled={selecaoEquip.size === 0} onClick={confirmarSelecaoEquipamentos} className="btn btn-primary">Confirmar seleção ({selecaoEquip.size})</button>
        </div>
        {carregandoEquip ? (
          <div className="flex flex-col items-center gap-2 py-10 text-sm text-ink-faint"><Loader2 className="h-6 w-6 animate-spin" /> Carregando equipamentos da unidade...</div>
        ) : equipFiltrados.length === 0 ? (
          <Dica>Nenhum equipamento encontrado para esta unidade.</Dica>
        ) : (
          <div className="thin-scrollbar mt-3 max-h-[55vh] overflow-auto">
            <table className="data-table">
              <thead><tr><th /><th>Modelo</th><th>Patrimônio</th><th>Série</th><th>Etiqueta</th><th>Status</th></tr></thead>
              <tbody>
                {equipFiltrados.map((e) => (
                  <tr key={e.id} className="cursor-pointer" onClick={() => setSelecaoEquip((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })}>
                    <td><input type="checkbox" readOnly checked={selecaoEquip.has(e.id)} className="h-4 w-4 accent-[#F5B921]" /></td>
                    <td>{e.modelo}</td><td>{e.patrimonio || '—'}</td><td>{e.numeroSerie || '—'}</td><td>{e.numeroEtiqueta || '—'}</td>
                    <td><StatusPill status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </BaseModal>
    </>
  )
}
