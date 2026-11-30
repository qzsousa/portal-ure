import axios from 'axios'
import { chamadosApi } from '@/api/http'
import { listarChamados } from '@/api/chamados'
import { listarEquipamentosGlobal } from '@/api/sce'
import { ACOES_TOOLS, executarAcao } from '@/ia/acoes'
import type { Chamado, Equipamento, StatusChamado } from '@/types'
import { WRITE_TOOLS } from '@/ia/acoes'

export type PapelMensagem = 'user' | 'assistant'

export interface MensagemChat {
  role: PapelMensagem
  content: string
}

export interface ToolIa {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

interface ToolCall {
  id: string
  function: {
    name: string
    arguments?: string
  }
}

interface MensagemBackend {
  role: string
  content?: string
  tool_call_id?: string
  tool_calls?: ToolCall[]
}

interface RespostaChat {
  choices?: Array<{
    finish_reason?: string
    message?: MensagemBackend
  }>
}

export async function listarModelosIa(signal?: AbortSignal): Promise<string[]> {
  const { data } = await chamadosApi.get<{ modelos?: string[] }>('/ia/modelos', { signal })
  return Array.isArray(data?.modelos) ? data.modelos.filter((modelo) => typeof modelo === 'string') : []
}

const TOOLS_LEITURA: ToolIa[] = [
  {
    type: 'function',
    function: {
      name: 'listar_chamados',
      description: 'Lista chamados reais com filtros opcionais por status, unidade e responsável.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string' }, unidade: { type: 'string' }, responsavel: { type: 'string' }, limite: { type: 'number' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'listar_equipamentos',
      description: 'Lista equipamentos reais com filtros por status, unidade, busca, categoria, marca e modelo.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string' }, unidade: { type: 'string' }, busca: { type: 'string' },
          categoria: { type: 'string' }, marca: { type: 'string' }, modelo: { type: 'string' }, limite: { type: 'number' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resumo_chamados',
      description: 'Conta toda a base de chamados por status, tipo, unidade e responsável. Use para contagens e rankings.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'resumo_equipamentos',
      description: 'Conta toda a base de equipamentos por status, categoria e unidade. Use para contagens e rankings.',
      parameters: { type: 'object', properties: {} },
    },
  },
]

export const TOOLS_IA: ToolIa[] = [...TOOLS_LEITURA, ...ACOES_TOOLS] as ToolIa[]

let cacheChamados: { dados: Chamado[]; criadoEm: number } | null = null
let cacheEquipamentos: { dados: Equipamento[]; criadoEm: number } | null = null

async function buscarPaginas<T>(total: number, buscar: (pagina: number) => Promise<T[]>) {
  const resultado: T[][] = Array.from({ length: total }, () => [])
  let proxima = 1
  await Promise.all(Array.from({ length: Math.min(5, total) }, async () => {
    while (proxima <= total) {
      const pagina = proxima++
      resultado[pagina - 1] = await buscar(pagina)
    }
  }))
  return resultado.flat()
}

async function todosChamados() {
  if (cacheChamados && Date.now() - cacheChamados.criadoEm < 300000) return cacheChamados.dados
  const primeira = await listarChamados({ page: 1, limit: 100 })
  const totalPaginas = Math.min(primeira.meta?.totalPages ?? 1, 40)
  const restantes = await buscarPaginas(Math.max(0, totalPaginas - 1), async (indice) =>
    (await listarChamados({ page: indice + 2, limit: 100 })).data)
  const dados = [primeira.data, ...restantes].flat()
  cacheChamados = { dados, criadoEm: Date.now() }
  return dados
}

async function todosEquipamentos() {
  if (cacheEquipamentos && Date.now() - cacheEquipamentos.criadoEm < 300000) return cacheEquipamentos.dados
  const limite = 500
  const primeira = await listarEquipamentosGlobal({ limite })
  const totalPaginas = Math.min(Math.ceil(primeira.total / limite), 60)
  const restantes = await buscarPaginas(Math.max(0, totalPaginas - 1), async (indice) =>
    (await listarEquipamentosGlobal({ limite, offset: (indice + 1) * limite })).data)
  const dados = [primeira.data, ...restantes].flat()
  cacheEquipamentos = { dados, criadoEm: Date.now() }
  return dados
}

function agrupar<T>(itens: T[], valor: (item: T) => string) {
  const grupos: Record<string, number> = {}
  for (const item of itens) {
    const chave = valor(item) || 'Não informado'
    grupos[chave] = (grupos[chave] ?? 0) + 1
  }
  return Object.fromEntries(Object.entries(grupos).sort((a, b) => b[1] - a[1]))
}

async function executarLeitura(nome: string, args: Record<string, unknown>) {
  if (nome === 'listar_chamados') {
    const resposta = await listarChamados({
      status: String(args.status || '') as StatusChamado | '',
      unidade: String(args.unidade || '') || undefined,
      responsavel: String(args.responsavel || '') || undefined,
      limit: Math.min(Math.max(Number(args.limite) || 30, 1), 100),
    })
    return { total: resposta.meta.total, chamados: resposta.data }
  }
  if (nome === 'listar_equipamentos') {
    const resposta = await listarEquipamentosGlobal({
      status: String(args.status || '') || undefined,
      unidade: String(args.unidade || '') || undefined,
      busca: String(args.busca || '') || undefined,
      categoria: String(args.categoria || '') || undefined,
      marca: String(args.marca || '') || undefined,
      modelo: String(args.modelo || '') || undefined,
      limite: Math.min(Math.max(Number(args.limite) || 50, 1), 500),
    })
    return { total: resposta.total, equipamentos: resposta.data }
  }
  if (nome === 'resumo_chamados') {
    const dados = await todosChamados()
    return {
      total: dados.length,
      porStatus: agrupar(dados, (item) => item.status),
      porTipo: agrupar(dados, (item) => item.tipo),
      porUnidade: agrupar(dados, (item) => item.unidade),
      porResponsavel: agrupar(dados, (item) => item.responsavel || 'Não atribuído'),
    }
  }
  if (nome === 'resumo_equipamentos') {
    const dados = await todosEquipamentos()
    return {
      total: dados.length,
      porStatus: agrupar(dados, (item) => item.status),
      porCategoria: agrupar(dados, (item) => item.categoria),
      porUnidade: agrupar(dados, (item) => item.unidade),
    }
  }
  return null
}

export async function executarToolIa(nome: string, args: Record<string, unknown>) {
  return await executarLeitura(nome, args) ?? await executarAcao(nome, args)
}

export async function conversarIa(
  mensagens: MensagemChat[],
  modelo: string,
  tools: ToolIa[],
  executarTool: (nome: string, args: Record<string, unknown>) => Promise<unknown>,
  signal: AbortSignal,
): Promise<string> {
  const historico: MensagemBackend[] = [
    {
      role: 'system',
      content:
        'Você é o assistente do Portal URE Leste 3. Responda em português, de forma clara, concisa e objetiva. ' +
        'Use as ferramentas para consultar dados atuais de chamados, equipamentos, usuários e escolas; nunca invente dados. ' +
        'Para contagens e rankings, prefira as ferramentas de resumo. Use markdown simples e blocos de código apenas quando úteis. ' +
        'Ações de escrita exigem confirmação explícita: apresente um resumo e peça "Confirma?" antes de chamar a ferramenta com confirmar=true. ' +
        'Nunca execute uma ação destrutiva sem essa confirmação.',
    },
    ...mensagens.slice(-12),
  ]

  const cache = new Map<string, unknown>()
  for (let passo = 0; passo <= 12; passo += 1) {
    if (signal.aborted) throw new DOMException('Requisição cancelada', 'AbortError')
    const forcarResposta = passo === 12
    const { data } = await chamadosApi.post<RespostaChat>(
      '/ia/chat',
      {
        messages: historico,
        temperature: 0.2,
        max_tokens: 4000,
        modelo,
        ...(forcarResposta
          ? { tool_choice: 'none' }
          : { tools, tool_choice: 'auto' }),
      },
      { timeout: 120000, signal },
    )

    const choice = data?.choices?.[0]
    const message = choice?.message
    if (!message) throw new Error('O serviço de IA retornou uma resposta inválida.')

    if (!forcarResposta && choice.finish_reason === 'tool_calls' && message.tool_calls?.length) {
      historico.push(message)
      for (const chamada of message.tool_calls) {
        if (signal.aborted) throw new DOMException('Requisição cancelada', 'AbortError')
        let args: Record<string, unknown> = {}
        try {
          const parsed: unknown = JSON.parse(chamada.function.arguments || '{}')
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            args = parsed as Record<string, unknown>
          }
        } catch {
          args = {}
        }
        const chave = `${chamada.function.name}:${JSON.stringify(args)}`
        let resultado: unknown
        if (!WRITE_TOOLS.has(chamada.function.name) && cache.has(chave)) {
          resultado = cache.get(chave)
        } else {
          resultado = await executarTool(chamada.function.name, args)
          if (!WRITE_TOOLS.has(chamada.function.name)) cache.set(chave, resultado)
        }
        historico.push({
          role: 'tool',
          tool_call_id: chamada.id,
          content: JSON.stringify(resultado ?? { erro: 'A ferramenta não retornou dados.' }),
        })
      }
      continue
    }

    const conteudo = message.content?.trim()
    if (!conteudo) throw new Error('O serviço de IA retornou uma resposta vazia.')
    return conteudo
  }

  throw new Error('A pergunta gerou muitas consultas. Tente ser mais específico.')
}

export function mensagemErroIa(erro: unknown): string {
  if (axios.isAxiosError(erro)) {
    const status = erro.response?.status
    const data = erro.response?.data as { message?: string; error?: string } | string | undefined
    const detalhe = typeof data === 'string' ? data : data?.message || data?.error
    if (status === 429) return 'O limite de requisições da IA foi atingido. Aguarde alguns segundos e tente novamente.'
    if (status === 413) return 'A pergunta gerou muitos dados. Tente ser mais específico.'
    if (status === 404) return 'O modelo selecionado está indisponível. Escolha outro modelo.'
    return detalhe || erro.message || 'Não foi possível obter uma resposta.'
  }
  return erro instanceof Error ? erro.message : 'Não foi possível obter uma resposta.'
}
