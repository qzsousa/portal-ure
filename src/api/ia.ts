import axios from 'axios'
import { chamadosApi } from '@/api/http'
import { listarChamados, type FiltrosChamado } from '@/api/chamados'
import { obterDvr } from '@/api/dvr'
import { listarPainelUnidades } from '@/api/escolas'
import { listarNotificacoes } from '@/api/notificacoes'
import { listarEmprestimosAtivos, listarEquipamentosGlobal, listarUnidadesResumo } from '@/api/sce'
import { listarEscolas, listarUsuarios } from '@/api/usuarios'
import { LINKS_INTERNET } from '@/data/linksInternetData'
import { ACOES_TOOLS, WRITE_TOOLS, executarAcao } from '@/ia/acoes'
import { buscarLinkInternetPorEscola } from '@/utils/linksInternet'
import type { Chamado, Equipamento, StatusChamado } from '@/types'

export const MODELO_PADRAO = 'Beam-1.0-501B-A23B'
const MAX_PASSOS_TOOLS = 24
const TTL_BASE_MS = 5 * 60 * 1000

export interface MensagemChat {
  role: 'user' | 'assistant'
  content: string
  reasoning_content?: string
}

interface ToolCall { id: string; function: { name: string; arguments?: string } }
interface MensagemBackend { role: string; content?: string; tool_call_id?: string; tool_calls?: ToolCall[]; reasoning_content?: string; reasoning?: string }
interface RespostaChat { choices?: Array<{ finish_reason?: string; message?: MensagemBackend }> }
type Args = Record<string, unknown>

const semFiltros = { type: 'object', properties: {}, required: [] }
const ferramenta = (name: string, description: string, parameters: object = semFiltros) => ({ type: 'function' as const, function: { name, description, parameters } })

const TOOLS_LEITURA = [
  ferramenta('listar_chamados', 'Lista chamados com filtro por status, unidade (escola) e responsavel (tecnico).', {
    type: 'object',
    properties: {
      status: { type: 'string', description: 'Status do chamado (ex.: ABERTO, RESOLVIDO)' },
      unidade: { type: 'string', description: 'Nome (ou parte) da escola/unidade' },
      responsavel: { type: 'string', description: 'Nome do tecnico responsavel (ou parte)' },
      limite: { type: 'number', description: 'Quantidade (max 100)' },
    },
    required: [],
  }),
  ferramenta('listar_equipamentos', 'Lista equipamentos com filtro por status, unidade, busca, categoria, marca e modelo.', {
    type: 'object',
    properties: {
      status: { type: 'string', description: 'Status do equipamento' },
      unidade: { type: 'string', description: 'Nome (ou parte) da escola/unidade' },
      busca: { type: 'string', description: 'Busca livre (patrimonio, serie, modelo)' },
      categoria: { type: 'string', description: 'Categoria do equipamento' },
      marca: { type: 'string', description: 'Marca' },
      modelo: { type: 'string', description: 'Modelo' },
      limite: { type: 'number', description: 'Quantidade (max 500)' },
    },
    required: [],
  }),
  ferramenta(
    'resumo_chamados',
    'Conta chamados agregando por tipo, status, unidade e responsavel (tecnico). Filtros opcionais por responsavel (tecnico), status e unidade. ' +
      'Os responsaveis ja vem normalizados (sem diferenca de caixa ou espaco), entao cada chave e uma pessoa so - NAO invente ressalva de grafia duplicada. ' +
      'Use SEMPRE para perguntas do tipo "quais tipos o tecnico X resolveu", "quantos chamados por tipo", "tipos mais comum".',
    {
      type: 'object',
      properties: {
        responsavel: { type: 'string', description: 'Nome do tecnico responsavel' },
        status: { type: 'string', description: 'Ex.: ABERTO, RESOLVIDO' },
        unidade: { type: 'string', description: 'Nome (ou parte) da escola' },
      },
      required: [],
    },
  ),
  ferramenta('resumo_equipamentos', 'Conta equipamentos agregando por status, categoria, modelo e unidade. Filtros opcionais por status, unidade, categoria, marca e modelo.', {
    type: 'object',
    properties: {
      status: { type: 'string', description: 'Ex.: Disponivel, Quebrado, Em Manutencao' },
      unidade: { type: 'string', description: 'Nome (ou parte) da escola' },
      categoria: { type: 'string', description: 'Categoria' },
      marca: { type: 'string', description: 'Marca' },
      modelo: { type: 'string', description: 'Modelo' },
    },
    required: [],
  }),
  ferramenta('consultar_tecnicos', 'Lista técnicos cadastrados e as escolas (filial) que atendem.'),
  ferramenta('listar_escolas', 'Lista escolas cadastradas (nomes).'),
  ferramenta('listar_notificacoes', 'Lista notificacoes do usuario logado e quantas nao lidas.'),
  ferramenta('listar_emprestimos_ativos', 'Lista emprestimos ativos de equipamentos (com atraso).'),
  ferramenta('obter_dvr', 'Resumo do monitor de DVRs: totais, online/offline e por escola.'),
  ferramenta('buscar_link_internet', 'Busca o link de internet de uma escola (provedor, velocidade, status).', {
    type: 'object',
    properties: { escola: { type: 'string', description: 'Nome da escola' } },
    required: ['escola'],
  }),
  ferramenta('listar_links_internet', 'Lista os links de internet de todas as unidades.'),
  ferramenta('listar_painel_unidades', 'Painel de unidades: tecnico, inventario, chamados por predio.'),
]

export const TOOLS_IA = [...TOOLS_LEITURA, ...ACOES_TOOLS]

export const ROTULO_TOOL: Record<string, string> = {
  listar_chamados: 'lendo os chamados',
  listar_equipamentos: 'lendo os equipamentos',
  resumo_chamados: 'contando os chamados',
  resumo_equipamentos: 'contando os equipamentos',
  consultar_tecnicos: 'consultando os técnicos',
}

const normalizarNome = (valor: unknown) => String(valor ?? '').trim().replace(/\s+/g, ' ').toUpperCase()
const texto = (v: unknown) => (v == null ? '' : String(v))
const ordenar = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]))
const contar = (o: Record<string, number>, chave: string) => { o[chave] = (o[chave] || 0) + 1 }

async function emLotes<T>(n: number, concorrencia: number, fn: (i: number) => Promise<T[]>): Promise<T[]> {
  const resultados: T[][] = []
  let proxima = 0
  await Promise.all(Array.from({ length: Math.min(concorrencia, Math.max(n, 1)) }, async () => {
    while (proxima < n) {
      const i = proxima++
      resultados.push(await fn(i))
    }
  }))
  return resultados.flat()
}

let cacheChamados: { dados: Chamado[]; ts: number } | null = null
let cacheEquipamentos: { dados: Equipamento[]; ts: number } | null = null
const cacheTools = new Map<string, unknown>()

async function todosChamados(): Promise<Chamado[]> {
  if (cacheChamados && Date.now() - cacheChamados.ts < TTL_BASE_MS) return cacheChamados.dados
  const primeira = await listarChamados({ page: 1, limit: 100 })
  const paginas = Math.min(Math.ceil(Number(primeira.meta?.total ?? primeira.data.length) / 100), 40) - 1
  const resto = paginas > 0 ? await emLotes(paginas, 5, async (i) => (await listarChamados({ page: i + 2, limit: 100 })).data || []) : []
  cacheChamados = { dados: [...primeira.data, ...resto], ts: Date.now() }
  return cacheChamados.dados
}

async function todosEquipamentos(): Promise<Equipamento[]> {
  if (cacheEquipamentos && Date.now() - cacheEquipamentos.ts < TTL_BASE_MS) return cacheEquipamentos.dados
  const primeira = await listarEquipamentosGlobal({ limite: 500, offset: 0 })
  const paginas = Math.min(Math.ceil(Number(primeira.total ?? primeira.data.length) / 500), 60) - 1
  const resto = paginas > 0 ? await emLotes(paginas, 5, async (i) => (await listarEquipamentosGlobal({ limite: 500, offset: (i + 1) * 500 })).data || []) : []
  cacheEquipamentos = { dados: [...primeira.data, ...resto], ts: Date.now() }
  return cacheEquipamentos.dados
}

export function limparCachesIa() {
  cacheTools.clear()
  cacheChamados = null
  cacheEquipamentos = null
}

async function executarLeitura(nome: string, a: Args): Promise<unknown> {
  if (nome === 'listar_chamados') {
    const r = await listarChamados({
      status: texto(a.status) as StatusChamado | '', unidade: texto(a.unidade) || undefined, responsavel: texto(a.responsavel) || undefined,
      categoria: texto(a.categoria) || undefined, categoriaChave: texto(a.categoriaChave) || undefined, urgencia: texto(a.urgencia) || undefined,
      page: Number(a.pagina) || 1, limit: Math.min(Number(a.limite) || 50, 100),
    } as FiltrosChamado)
    return { total: r.meta?.total ?? r.data.length, dados: r.data.map((c) => ({ protocolo: c.protocolo, tipo: c.tipo, status: c.status, unidade: c.unidade, urgencia: c.urgencia, responsavel: c.responsavel, abertura: c.timestamp, descricao: c.descricao?.slice(0, 200) })) }
  }
  if (nome === 'listar_equipamentos') {
    const r = await listarEquipamentosGlobal({
      status: texto(a.status) || undefined, unidade: texto(a.unidade) || undefined, busca: texto(a.busca) || undefined, categoria: texto(a.categoria) || undefined,
      marca: texto(a.marca) || undefined, modelo: texto(a.modelo) || undefined, limite: Math.min(Number(a.limite) || 100, 500), offset: 0,
    })
    return { total: r.total, dados: r.data.map((e) => ({ id: e.id, categoria: e.categoria, marca: e.marca, modelo: e.modelo, status: e.status, unidade: e.unidade, patrimonio: e.patrimonio })) }
  }
  if (nome === 'consultar_tecnicos') {
    const primeira = await listarUsuarios({ page: 1, limit: 100 })
    const paginas = Math.min(Math.ceil(Number(primeira.meta?.total ?? primeira.data.length) / 100), 39)
    const resto = paginas > 1 ? await emLotes(paginas - 1, 4, async (i) => (await listarUsuarios({ page: i + 2, limit: 100 })).data || []) : []
    return { tecnicos: [...primeira.data, ...resto].filter((u) => u.nivel === 'TECNICO').map((u) => ({ nome: u.nome, escolas: u.filial })) }
  }
  if (nome === 'listar_escolas') {
    const escolas = await listarEscolas()
    return { total: escolas.length, escolas }
  }
  if (nome === 'listar_notificacoes') {
    const r = await listarNotificacoes()
    return { naoLidas: r?.naoLidas ?? 0, notificacoes: r?.data ?? [] }
  }
  if (nome === 'listar_emprestimos_ativos') {
    const r = await listarEmprestimosAtivos()
    return { total: r.length, emprestimos: r }
  }
  if (nome === 'obter_dvr') {
    const r = await obterDvr()
    return {
      total: r.total, online: r.online, offline: r.offline, desconhecido: r.desconhecido, percentualOnline: r.percentualOnline, caidosAgora: r.caidosAgora,
      porEscola: (r.porFaixa || []).map((e) => ({ escola: e.rotulo, total: e.total, online: e.online, offline: e.offline, desconhecido: e.desconhecido })),
    }
  }
  if (nome === 'buscar_link_internet') {
    const r = buscarLinkInternetPorEscola(texto(a.escola))
    if (!r) return { erro: 'Link nao encontrado para esta escola' }
    return { escola: r.escola, empresa: r.empresa, velocidadeMbps: r.velocidadeMbps, status: r.status, possuiSegundoLink: r.possuiSegundoLink, endereco: r.endereco, observacoes: r.observacoes }
  }
  if (nome === 'listar_links_internet') {
    const links = LINKS_INTERNET.map((r) => ({ escola: r.escola, empresa: r.empresa, velocidadeMbps: r.velocidadeMbps, status: r.status, possuiSegundoLink: r.possuiSegundoLink }))
    return { total: links.length, links }
  }
  if (nome === 'listar_painel_unidades') {
    const r = await listarPainelUnidades()
    return { total: r.length, unidades: r }
  }
  if (nome === 'resumo_chamados') {
    const porTipo: Record<string, number> = {}
    const porStatus: Record<string, number> = {}
    const porUnidade: Record<string, number> = {}
    const porTecnico: Record<string, number> = {}
    const filtroResp = a.responsavel ? normalizarNome(a.responsavel) : ''
    const filtroStatus = texto(a.status).toUpperCase()
    const filtroUnidade = texto(a.unidade).toLowerCase()
    let total = 0
    for (const c of await todosChamados()) {
      if (filtroResp && !normalizarNome(c.responsavel).includes(filtroResp)) continue
      if (filtroStatus && String(c.status || '').toUpperCase() !== filtroStatus) continue
      if (filtroUnidade && !String(c.unidade || '').toLowerCase().includes(filtroUnidade)) continue
      total++
      contar(porTipo, c.tipo || 'sem tipo')
      contar(porStatus, c.status || 'sem status')
      contar(porUnidade, c.unidade || 'sem unidade')
      const pessoa = normalizarNome(c.responsavel)
      if (pessoa) contar(porTecnico, pessoa)
    }
    return { total, porTipo: ordenar(porTipo), porStatus: ordenar(porStatus), porUnidade: ordenar(porUnidade), porTecnico: ordenar(porTecnico) }
  }
  if (nome === 'resumo_equipamentos') {
    const porStatus: Record<string, number> = {}
    const porCategoria: Record<string, number> = {}
    const porModelo: Record<string, number> = {}
    const porUnidade: Record<string, number> = {}
    const filtro = (k: string) => texto(a[k]).toLowerCase()
    const contem = (valor: unknown, k: string) => !filtro(k) || String(valor || '').toLowerCase().includes(filtro(k))
    let total = 0
    for (const e of await todosEquipamentos()) {
      if (!contem(e.status, 'status') || !contem(e.unidade, 'unidade') || !contem(e.categoria, 'categoria') || !contem(e.marca, 'marca') || !contem(e.modelo, 'modelo')) continue
      total++
      contar(porStatus, e.status || 'sem status')
      contar(porCategoria, e.categoria || 'sem categoria')
      contar(porModelo, [e.marca, e.modelo].filter(Boolean).join(' ') || 'sem modelo')
      contar(porUnidade, e.unidade || 'sem unidade')
    }
    return { total, porStatus: ordenar(porStatus), porCategoria: ordenar(porCategoria), porModelo: ordenar(porModelo), porUnidade: ordenar(porUnidade) }
  }
  return { erro: 'tool desconhecida' }
}

export async function executarToolIa(nome: string, args: Args): Promise<unknown> {
  const chave = `${nome}:${JSON.stringify(args ?? {})}`
  const escrita = WRITE_TOOLS.has(nome)
  if (!escrita && cacheTools.has(chave)) return cacheTools.get(chave)
  const acao = await executarAcao(nome, args)
  const saida = acao !== null ? acao : await executarLeitura(nome, args)
  if (!escrita) cacheTools.set(chave, saida)
  return saida
}

let resumoBase: { texto: string; status: string; ts: number } | null = null
let resumoEmVoo: Promise<{ texto: string; status: string }> | null = null

export function obterResumoIa(forcar = false): Promise<{ texto: string; status: string }> {
  if (resumoBase && !forcar) return Promise.resolve(resumoBase)
  if (resumoEmVoo && !forcar) return resumoEmVoo
  resumoEmVoo = (async () => {
    try {
      const [resumoCh, unidades, rEq] = await Promise.all([
        chamadosApi.get('/ia/resumo'),
        listarUnidadesResumo(),
        listarEquipamentosGlobal({ limite: 1, offset: 0 }),
      ])
      const d = (resumoCh.data || {}) as Record<string, unknown>
      const totalCh = Number(d.totalCh ?? 0)
      const disponiveis = Object.fromEntries((unidades || []).filter((u) => u && u.disponiveis > 0).map((u) => [u.nome, u.disponiveis]))
      const topDisp = Object.entries(disponiveis).sort((x, y) => y[1] - x[1]).slice(0, 10)
      const totalEq = Number(rEq?.total ?? 0)
      const textoResumo = [
        `TOTAL chamados: ${totalCh}`,
        `Chamados por status (geral): ${JSON.stringify(ordenar((d.statusChamados as Record<string, number>) || {}))}`,
        `Chamados abertos por escola: ${JSON.stringify(ordenar((d.abertosPorEscola as Record<string, number>) || {}))}`,
        `Chamados resolvidos por tecnico: ${JSON.stringify(ordenar((d.resolvidosPorTecnico as Record<string, number>) || {}))}`,
        `Tecnicos e escolas cadastradas (filial): ${JSON.stringify(d.tecnicoEscolas || {})}`,
        `EQUIPAMENTOS total: ${totalEq}`,
        `Equipamentos por status (geral): ${JSON.stringify(rEq?.stats?.porStatus || {})}`,
        `Top 10 unidades por equipamentos disponiveis: ${JSON.stringify(topDisp)}`,
      ].join('\n')
      resumoBase = { texto: textoResumo, status: `Base carregada: ${totalCh} chamados, ${totalEq} equipamentos.`, ts: Date.now() }
      return resumoBase
    } catch (e) {
      return { texto: '', status: `Erro ao carregar base de dados: ${(e as Error)?.message || e}` }
    } finally {
      resumoEmVoo = null
    }
  })()
  return resumoEmVoo
}

export async function listarModelosIa(): Promise<string[]> {
  const { data } = await chamadosApi.get<{ modelos?: string[] }>('/ia/modelos')
  return Array.isArray(data?.modelos) ? data.modelos.filter((m) => typeof m === 'string') : []
}

const PROMPT_SISTEMA =
  'Voce e um assistente do Portal URE Leste 3. Responda em portugues, de forma concisa e objetiva. ' +
  'Use as tools para TODO detalhe que nao esteja no resumo - elas consultam a base inteira dos dois backends. ' +
  'Para contar tipos/categorias/status use resumo_chamados e resumo_equipamentos; para ver registros use ' +
  'listar_chamados e listar_equipamentos. NUNCA diga que nao tem acesso a um dado antes de chamar a tool ' +
  'correspondente. Ao perguntar sobre uma pessoa/tecnico, use o nome exato e chame resumo_chamados/listar_chamados ' +
  'com responsavel; nao infira a partir de perguntas anteriores. ' +
  'Use os filtros disponiveis nas tools (status, unidade, categoria, marca, modelo, busca, responsavel) ' +
  'em vez de baixar tudo. ' +
  'Voce tambem pode EXECUTAR ACOES (agendar tecnico, encaminhar/atualizar/concluir/conferir chamados, ' +
  'gerenciar usuarios, equipamentos, regras de encaminhamento, notificacoes). Toda acao de escrita exige ' +
  'confirmacao explicita: primeiro apresente um resumo claro do que sera feito e peca "Confirma?"; ' +
  'so chame a tool com confirmar=true depois de um "sim" explicito. Se a tool retornar ' +
  'confirmacao_necessaria, faca isso. Nunca execute acao destrutiva sem confirmacao. ' +
  'Resumo:\n'

export async function conversarIa(
  mensagens: MensagemChat[],
  modelo: string,
  resumo: string,
  aoUsarFerramenta: (nome: string) => void,
): Promise<MensagemChat> {
  cacheTools.clear()
  const historico: MensagemBackend[] = [
    { role: 'system', content: PROMPT_SISTEMA + resumo },
    ...mensagens.slice(-6).map((m) => ({ role: m.role, content: m.content, ...(m.reasoning_content ? { reasoning_content: m.reasoning_content } : {}) })),
  ]
  for (let passo = 0; passo <= MAX_PASSOS_TOOLS; passo++) {
    const forcar = passo >= MAX_PASSOS_TOOLS
    const { data } = await chamadosApi.post<RespostaChat>(
      '/ia/chat',
      { messages: historico, temperature: 0.2, max_tokens: 4000, modelo, ...(forcar ? { tool_choice: 'none' } : { tools: TOOLS_IA, tool_choice: 'auto' }) },
      { timeout: 120000 },
    )
    const choice = data?.choices?.[0]
    const message = choice?.message
    if (!message) throw new Error('Resposta sem message')
    if (!forcar && choice?.finish_reason === 'tool_calls' && message.tool_calls?.length) {
      historico.push(message)
      for (const tc of message.tool_calls) {
        let args: Args = {}
        try { args = JSON.parse(tc.function.arguments || '{}') as Args } catch { args = {} }
        aoUsarFerramenta(tc.function.name)
        historico.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(await executarToolIa(tc.function.name, args)) })
      }
      continue
    }
    const conteudo = message.content || ''
    if (!conteudo.trim()) throw new Error('Resposta vazia')
    const raciocinio = (message.reasoning_content || message.reasoning || '').trim()
    return { role: 'assistant', content: conteudo, ...(raciocinio ? { reasoning_content: raciocinio } : {}) }
  }
  throw new Error('Modelo excedeu o limite de consultas')
}

export function mensagemErroIa(erro: unknown): string {
  let detalhe = ''
  if (axios.isAxiosError(erro)) {
    const data = erro.response?.data as { message?: string; error?: string; details?: unknown } | string | undefined
    detalhe = typeof data === 'string' ? data : data ? data.message || data.error || (data.details ? JSON.stringify(data.details) : '') || JSON.stringify(data) : ''
    if (!detalhe) detalhe = `${erro.response?.status ?? ''} ${erro.message}`
  } else {
    detalhe = erro instanceof Error ? erro.message : String(erro)
  }
  if (detalhe.includes('429')) return 'Limite de requisições da IA atingido. Aguarde alguns segundos e envie novamente.'
  if (detalhe.includes('413')) return 'A pergunta gerou muitos dados. Tente ser mais específico.'
  if (detalhe.includes('404')) return 'Modelo da IA indisponível. Escolha outro modelo em "Selecionar modelo".'
  if (detalhe.includes('limite de consultas')) return 'A pergunta gerou muitas consultas. Tente ser mais específico.'
  return 'Não foi possível obter resposta. Tente novamente.'
}

export type NivelResumo = 'critico' | 'atencao' | 'positivo' | 'info'

export interface ItemResumoDiario {
  nivel: NivelResumo
  titulo: string
  detalhe: string
  rota?: string
}

export interface ResumoDiario {
  manchete: string
  itens: ItemResumoDiario[]
  geradoEm: string
  modelo: string
}

const ROTAS_RESUMO = ['/chamados', '/equipamentos', '/monitor-dvrs', '/unidades', '/manutencao', '/relatorios', '/agenda', '/links-internet']
const NIVEIS_RESUMO: NivelResumo[] = ['critico', 'atencao', 'positivo', 'info']
const HORA_MS = 3600000

const PROMPT_RESUMO_DIARIO =
  'Voce e o analista de operacoes do Portal URE Leste 3 (suporte tecnico de TI das escolas estaduais). ' +
  'Escreva o resumo diario para o administrador a partir dos SINAIS em JSON. Use somente os numeros fornecidos, nunca invente. ' +
  'Priorize o que exige acao hoje: chamados urgentes ou parados, escolas sem DVR, equipamentos quebrados, conferencias pendentes. ' +
  'Inclua um destaque positivo quando houver. Frases curtas, portugues do Brasil, sem markdown. ' +
  'Cite escolas e quantidades; nunca liste protocolos. Cada numero deve vir do campo de mesmo significado: ' +
  'nao confunda chamados criados nas ultimas 24h com chamados em aberto agora. ' +
  'O campo chamadosPorStatusAcumuladoDesdeOInicio e historico: nunca o apresente como numero do dia. ' +
  'Nao faca contas nem estimativas: use apenas numeros que aparecem nos SINAIS. ' +
  'Os concluidos nas ultimas 24h podem ser chamados de qualquer data; nao os relacione aos criados no periodo. ' +
  'Escreva numeros com separador de milhar (ex.: 2.516). ' +
  'Responda SOMENTE com um JSON valido, sem texto antes ou depois, no formato: ' +
  '{"manchete":"uma frase que resume o dia","itens":[{"nivel":"critico|atencao|positivo|info","titulo":"ate 60 caracteres","detalhe":"ate 180 caracteres","rota":"uma de: ' +
  ROTAS_RESUMO.join(', ') +
  '"}]}. Entre 3 e 6 itens, do mais grave para o menos grave.'

async function coletarSinaisDia() {
  const agora = Date.now()
  const horas = (iso?: string | null) => (iso ? Math.round((agora - new Date(iso).getTime()) / HORA_MS) : null)
  const [geral, equipamentos, recentes, abertos, dvr, notificacoes] = await Promise.allSettled([
    chamadosApi.get<{ statusChamados?: Record<string, number> }>('/ia/resumo'),
    listarEquipamentosGlobal({ limite: 1, offset: 0 }),
    listarChamados({ limit: 100 }),
    listarChamados({ status: 'ABERTO', limit: 100 }),
    obterDvr(),
    listarNotificacoes(),
  ])
  const sinais: Record<string, unknown> = { agora: new Date(agora).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' }) }
  if (geral.status === 'fulfilled') sinais.chamadosPorStatusAcumuladoDesdeOInicio = geral.value.data?.statusChamados || {}
  if (equipamentos.status === 'fulfilled') {
    sinais.equipamentosHoje = { total: equipamentos.value.total, porStatus: equipamentos.value.stats?.porStatus || {} }
  }

  if (recentes.status === 'fulfilled') {
    const ultimas24h = (recentes.value.data ?? []).filter((c) => (horas(c.timestamp) ?? 999) <= 24)
    const porUnidade: Record<string, number> = {}
    for (const c of ultimas24h) porUnidade[c.unidade] = (porUnidade[c.unidade] ?? 0) + 1
    sinais.chamadosCriadosNasUltimas24h = {
      quantidade: ultimas24h.length,
      quantidadeUrgentes: ultimas24h.filter((c) => c.urgencia === 'Alta').length,
      porEscola: Object.fromEntries(Object.entries(ordenar(porUnidade)).slice(0, 10)),
      concluidosNasUltimas24h: (recentes.value.data ?? []).filter((c) => (horas(c.concluidoEm) ?? 999) <= 24).length,
    }
  }

  if (abertos.status === 'fulfilled') {
    const lista = abertos.value.data ?? []
    const resumir = (c: Chamado) => ({ escola: c.unidade, tipo: c.tipo, diasAberto: Math.floor((horas(c.timestamp) ?? 0) / 24) })
    const urgentes = lista.filter((c) => c.urgencia === 'Alta')
    const porEscola: Record<string, number> = {}
    for (const c of lista) porEscola[c.unidade] = (porEscola[c.unidade] ?? 0) + 1
    sinais.chamadosEmAbertoAgora = {
      quantidadeTotal: abertos.value.meta?.total ?? lista.length,
      quantidadeUrgentes: urgentes.length,
      exemplosUrgentes: urgentes.slice(0, 5).map(resumir),
      quantidadeSemAtualizacaoHaMaisDe3Dias: lista.filter((c) => (horas(c.ultimaAtualizacao || c.timestamp) ?? 0) > 72).length,
      maisAntigos: [...lista].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()).slice(0, 3).map(resumir),
      escolasComMaisAbertos: Object.fromEntries(Object.entries(ordenar(porEscola)).slice(0, 5)),
    }
  }

  if (dvr.status === 'fulfilled') {
    const d = dvr.value
    sinais.cameras = {
      totalDvrs: d.total,
      dvrsOnline: d.online,
      dvrsOffline: d.offline,
      percentualOnline: d.percentualOnline,
      escolasComTodosOsDvrsDesligados: (d.porFaixa ?? []).filter((e) => e.total > 0 && e.online === 0).map((e) => e.rotulo).slice(0, 10),
    }
  }

  if (notificacoes.status === 'fulfilled') {
    sinais.notificacoesNaoLidas = {
      total: notificacoes.value.naoLidas,
      ultimas: (notificacoes.value.data ?? []).filter((n) => !n.lida).slice(0, 5).map((n) => n.titulo || n.mensagem),
    }
  }
  return sinais
}

const numerosDe = (t: string) => (t.replace(/(\d)\.(?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.'))

function lerJsonResumo(bruto: string, sinais: Record<string, unknown>): { manchete: string; itens: ItemResumoDiario[] } {
  const conhecidos = new Set(numerosDe(JSON.stringify(sinais)).flatMap((n) => [n, String(Math.round(Number(n)))]))
  const confere = (t: string) => numerosDe(t).every((n) => conhecidos.has(n))
  const inicio = bruto.indexOf('{')
  const fim = bruto.lastIndexOf('}')
  if (inicio < 0 || fim <= inicio) throw new Error('A IA não devolveu o resumo no formato esperado')
  const dados = JSON.parse(bruto.slice(inicio, fim + 1)) as { manchete?: unknown; itens?: unknown }
  const itens = (Array.isArray(dados.itens) ? dados.itens : [])
    .map((i) => i as Record<string, unknown>)
    .filter((i) => texto(i.titulo) && confere(`${texto(i.titulo)} ${texto(i.detalhe)}`))
    .slice(0, 6)
    .map((i) => ({
      nivel: NIVEIS_RESUMO.includes(i.nivel as NivelResumo) ? (i.nivel as NivelResumo) : 'info',
      titulo: texto(i.titulo),
      detalhe: texto(i.detalhe),
      rota: ROTAS_RESUMO.includes(texto(i.rota)) ? texto(i.rota) : undefined,
    }))
  if (!itens.length) throw new Error('A IA não devolveu nenhum item no resumo')
  const manchete = texto(dados.manchete)
  return { manchete: manchete && confere(manchete) ? manchete : itens[0].titulo, itens }
}

export async function gerarResumoDiario(modelo = MODELO_PADRAO): Promise<ResumoDiario> {
  const sinais = await coletarSinaisDia()
  const { data } = await chamadosApi.post<RespostaChat>(
    '/ia/chat',
    {
      messages: [
        { role: 'system', content: PROMPT_RESUMO_DIARIO },
        { role: 'user', content: `SINAIS:\n${JSON.stringify(sinais)}` },
      ],
      temperature: 0.2,
      max_tokens: 2000,
      modelo,
      tool_choice: 'none',
    },
    { timeout: 120000 },
  )
  const conteudo = data?.choices?.[0]?.message?.content || ''
  return { ...lerJsonResumo(conteudo, sinais), geradoEm: new Date().toISOString(), modelo }
}
