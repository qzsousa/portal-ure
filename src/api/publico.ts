import axios from 'axios'
import { CHAMADOS_BASE, SCE_BASE, createBackendErrorInterceptor } from './http'
import type { Chamado, SceResponse } from '@/types'

/**
 * Endpoints PÚBLICOS do backend de chamados (sem autenticação).
 *
 * Usa axios puro — NÃO passa por `chamadosApi` (que anexa token e
 * intercepta 401). As rotas abaixo são montadas como públicas no
 * backend (ver backend/src/index.ts).
 */

const publicoHttp = axios.create({
  baseURL: CHAMADOS_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Mesma captura de erros de backend dos clientes autenticados (toast + log).
publicoHttp.interceptors.response.use((r) => r, createBackendErrorInterceptor('Chamados'))

/* ---------- Abertura de chamado ---------- */

export interface NovoChamadoPayload {
  unidade: string
  solicitante: string
  funcao?: string
  tipo: string
  descricao: string
  urgencia: string
  email?: string
  /**
   * Chave da categoria escolhida (ex.: 'equipamento'). O backend usa para
   * encaminhar automaticamente o chamado para o técnico da unidade.
   */
  categoriaChave?: string
  anexoBase64?: string
  anexoNome?: string
  anexoTipo?: string
  /**
   * Anexos das perguntas do formulário (tipo ARQUIVO). Um arquivo por pergunta.
   * `pergunta` é o rótulo, enviado para o arquivo continuar identificado mesmo
   * que a pergunta seja renomeada no formulário depois.
   */
  anexosPergunta?: Array<{
    perguntaId: string
    pergunta: string
    nome: string
    tipo: string
    base64: string
  }>
  /**
   * Patrimônios/séries dos equipamentos quebrados informados pela escola
   * (opcional). O técnico confirma/corrige na conclusão.
   */
  equipamentos?: string[]
}

export async function listarEscolasPublico(): Promise<string[]> {
  const { data } = await publicoHttp.get<string[]>('/escolas/nomes')
  return data
}

export async function listarCategoriasEquipamento(): Promise<string[]> {
  const { data } = await publicoHttp.get<string[]>('/equipamentos/categorias')
  return data
}

export async function listarMarcasEquipamento(categoria: string): Promise<string[]> {
  const { data } = await publicoHttp.get<string[]>('/equipamentos/marcas', { params: { categoria } })
  return data
}

export async function listarModelosEquipamento(categoria: string, marca: string): Promise<string[]> {
  const { data } = await publicoHttp.get<string[]>('/equipamentos/modelos', { params: { categoria, marca } })
  return data
}

/** Cria um chamado (público). Retorna o chamado completo (201), com `protocolo`. */
export async function criarChamadoPublico(payload: NovoChamadoPayload): Promise<Chamado> {
  const { data } = await publicoHttp.post<Chamado>('/chamados', payload)
  return data
}

/* ---------- Consulta por protocolo ---------- */

export interface AvaliacaoChamado {
  nota: number
  comentario: string | null
}

/** Mensagem da conversa matriz ↔ unidade (pergunta "Aguardando resposta"). */
export interface MensagemConversaAnexo {
  nome: string
  tipo: string
  url: string
  expiresAt?: string
}

export interface MensagemConversa {
  id: string
  tipo: 'PERGUNTA' | 'RESPOSTA'
  autorNome: string
  texto: string
  createdAt: string
  anexos: MensagemConversaAnexo[]
}

/** Anexo do registro de atendimento (permanente, não expira como o da conversa). */
export interface AtividadeAnexo {
  nome: string
  tipo?: string | null
  url: string
}

/** Registro datado do atendimento, visível ao solicitante na consulta pública. */
export interface AtividadePublica {
  id: string
  tipo: 'REGISTRO' | 'CONCLUSAO' | 'CONTESTACAO' | 'APROVACAO'
  autorNome: string
  texto: string
  criadoEm: string
  anexos: AtividadeAnexo[]
}

export interface AnexoEnviado {
  nome: string
  tipo: string | null
  url: string
  path?: string
  /** Subpasta do bucket onde o arquivo foi gravado. */
  pasta?: string
  /**
   * Só existe nos anexos que vieram de uma pergunta do formulário: diz a qual
   * pergunta o arquivo responde. Vem do servidor desde a T-010 — sem isso o
   * anexo chegava e o formulário não sabia de onde ele era.
   */
  perguntaId?: string
  pergunta?: string
}

export interface ChamadoPublico {
  protocolo: string
  unidade: string
  solicitante: string
  tipo: string
  status: string
  descricao: string
  descricaoResolucao: string | null
  /** Quantas vezes a unidade contestou e o chamado voltou para ABERTO. */
  reaberturas: number
  anexoUrl: string | null
  timestamp: string
  ultimaAtualizacao: string
  avaliacao?: AvaliacaoChamado | null
  /** Conversa matriz ↔ unidade (perguntas e respostas do chamado). */
  mensagens?: MensagemConversa[]
  /** O que a equipe registrou no atendimento, com data e hora de cada passo. */
  atividades?: AtividadePublica[]
  /** Anexos que subiram na abertura, com o vínculo de pergunta quando houver. */
  anexos?: AnexoEnviado[]
}

/**
 * Consulta pública por PROTOCOLO + E-MAIL.
 *
 * O e-mail precisa ser o mesmo informado na abertura do chamado — sozinho, o
 * protocolo é sequencial e adivinhável. Lança AxiosError 404 quando o par não
 * confere (o backend responde a mesma coisa para protocolo inexistente).
 */
export async function consultarChamadoPorProtocolo(protocolo: string, email: string): Promise<ChamadoPublico> {
  const { data } = await publicoHttp.get<ChamadoPublico>(`/chamados/protocolo/${encodeURIComponent(protocolo)}`, {
    params: { email: email.trim() },
  })
  return data
}

/* ---------- Dashboard público (matriz) ---------- */

export interface MatrizKpis {
  total: number
  /** ABERTO + ENCAMINHADO: fila que ainda não começou a ser executada. */
  abertos: number
  andamento: number
  comunicado: number
  /** Técnico concluiu, a escola ainda não conferiu. */
  aguardandoConferencia: number
  resolvidos: number
  altaPrioridade: number
}

export interface DashboardMatriz {
  kpis: MatrizKpis
  chamados: Chamado[]
  /**
   * Nota média do atendimento (só agregado). Ausente em backends antigos —
   * o painel do setor mostra "—" enquanto isso.
   */
  avaliacoes?: {
    total: number
    media: number | null
    /** chaves '1'..'5' → quantidade de avaliações com aquela nota */
    porNota: Record<string, number>
  }
  graficos: {
    porStatus: Record<string, number>
    porUrgencia: Record<string, number>
    resolvidosPorTecnico: Record<string, number>
  }
}

export async function getDashboardMatriz(): Promise<DashboardMatriz> {
  const { data } = await publicoHttp.get<DashboardMatriz>('/dashboard/matriz')
  return data
}

/* ---------- Landing page (público, silencioso) ---------- */

export interface ResumoEquipamentosPublico {
  total: number
  porStatus: Record<string, number>
  categorias: Array<{ nome: string; quantidade: number }>
  unidades: number
  atualizadoEm: string
}

/**
 * A landing atualiza sozinha em segundo plano: uma falha de rede não pode
 * disparar toast para quem só está olhando a página. Por isso usa axios
 * sem o interceptor de erro dos outros clientes.
 */
export async function obterDashboardMatrizSilencioso(): Promise<DashboardMatriz> {
  const { data } = await axios.get<DashboardMatriz>(`${CHAMADOS_BASE}/dashboard/matriz`, { timeout: 20000 })
  return data
}

export async function listarEscolasSilencioso(): Promise<string[]> {
  const { data } = await axios.get<string[]>(`${CHAMADOS_BASE}/escolas/nomes`, { timeout: 20000 })
  return data
}

export async function obterResumoEquipamentosPublico(): Promise<ResumoEquipamentosPublico> {
  const { data } = await axios.get<SceResponse<ResumoEquipamentosPublico>>(
    `${SCE_BASE}/publico/resumo-equipamentos`,
    { timeout: 30000 },
  )
  if (!data.success || !data.data) throw new Error(data.error || 'Resumo de equipamentos indisponível')
  return data.data
}

/* ---------- Avaliação do atendimento (público) ---------- */

export interface AvaliacaoPayload {
  nota: number
  comentario?: string
}

/**
 * Avalia um chamado RESOLVIDO (público). Exige o mesmo par protocolo + e-mail
 * da consulta — sem ele, qualquer um com o protocolo avaliaria o chamado.
 * Lança AxiosError: 400 se não está resolvido, 404 se o par não confere,
 * 409 se já foi avaliado.
 */
export async function avaliarChamadoPorProtocolo(
  protocolo: string,
  email: string,
  payload: AvaliacaoPayload,
): Promise<void> {
  await publicoHttp.post(`/chamados/protocolo/${encodeURIComponent(protocolo)}/avaliar`, payload, {
    params: { email: email.trim() },
  })
}

/* ---------- Tutoriais (público, link compartilhável) ---------- */

export interface TutorialAnexoPublico {
  id: string
  nome: string
  tipo: string
  url: string
}

export interface TutorialPublico {
  id: string
  titulo: string
  subtitulo: string | null
  conteudo: string
  categoria: { id: string; nome: string; cor: string | null }
  criadoPor: string
  visualizacoes: number
  createdAt: string
  anexos: TutorialAnexoPublico[]
}

/** Lê um tutorial SEM autenticação (link público /tutorial/:id). 404 se não existir. */
export async function obterTutorialPublico(id: string): Promise<TutorialPublico> {
  const { data } = await publicoHttp.get<TutorialPublico>(`/tutoriais/publico/${encodeURIComponent(id)}`)
  return data
}

/** URL pública compartilhável de um tutorial neste portal. */
export function linkPublicoTutorial(id: string): string {
  return `${window.location.origin}/tutorial/${id}`
}

/* ---------- Elogios e sugestões (público) ---------- */

export type TipoFeedback = 'ELOGIO' | 'SUGESTAO'

export interface NovoFeedbackPayload {
  tipo: TipoFeedback
  nome?: string
  unidade?: string
  mensagem: string
}

/** Envia um elogio ou sugestão (público). */
export async function enviarFeedbackPublico(payload: NovoFeedbackPayload): Promise<void> {
  await publicoHttp.post('/feedback', payload)
}

/* ---------- Formulário dinâmico de abertura de chamado (público) ---------- */

export interface FormularioOpcaoAlerta {
  texto: string
  tipo: 'info' | 'aviso'
  /** true: exibe o alerta e BLOQUEIA a continuação do wizard. */
  encerra?: boolean
  /** true: anexo vira obrigatório na etapa final. */
  exigeAnexo?: boolean
  /** Botão de ação dentro do alerta (abre em nova aba). */
  linkRotulo?: string
  linkUrl?: string
}

export interface FormularioOpcao {
  rotulo: string
  alerta?: FormularioOpcaoAlerta
}

export type FormularioPerguntaTipo = 'OPCOES' | 'TEXTO' | 'TEXTO_LONGO' | 'ESCOLA' | 'ARQUIVO'

/**
 * Uma condição de exibição: a pergunta aparece quando a resposta de
 * `perguntaId` for `opcao`. Várias condições formam uma OU.
 */
export interface FormularioCondicao {
  perguntaId: string
  opcao: string
}

export interface FormularioPergunta {
  id: string
  categoriaId: string
  rotulo: string
  ajuda: string | null
  tipo: FormularioPerguntaTipo
  obrigatoria: boolean
  ordem: number
  ativa: boolean
  /** Condições de exibição (OU). Vazio = sempre exibir. */
  condicoes: FormularioCondicao[]
  /** Legado: par único de condição, anterior às condicionais múltiplas. */
  dependeDePerguntaId: string | null
  dependeDeOpcao: string | null
  /** [] salvo em OPCOES. */
  opcoes: FormularioOpcao[]
}

export interface FormularioCategoria {
  id: string
  chave: string
  nome: string
  descricao: string | null
  cor: string | null
  ordem: number
  ativa: boolean
  perguntas?: FormularioPergunta[]
}

/** Formulário público de abertura de chamado (categorias + perguntas). */
export async function getFormularioPublico(): Promise<FormularioCategoria[]> {
  const { data } = await publicoHttp.get<{ data: FormularioCategoria[] }>('/formulario/publico')
  return data.data
}
