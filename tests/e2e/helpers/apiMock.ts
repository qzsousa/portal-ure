import type { Page, Route } from '@playwright/test'

export const usuarioAdmin = {
  id: 'u-teste',
  nome: 'Admin Teste',
  email: 'admin.teste@educacao.sp.gov.br',
  nivel: 'ADMIN',
  filial: 'MATRIZ',
  rotasPermitidas: [],
  primeiroLogin: false,
  senhaProvisoria: false,
}

const agora = Date.now()
const iso = (minutosAtras: number) => new Date(agora - minutosAtras * 60_000).toISOString()

export const chamadosFixos = [
  { id: 'c1', protocolo: 'CH-TESTE-0001', timestamp: iso(30), ultimaAtualizacao: iso(5), unidade: 'E.E. BELIZE', solicitante: 'Maria Souza', funcao: 'Diretora', tipo: 'Equip. - Projetor', descricao: 'Projetor sem imagem na sala 3', urgencia: 'Alta', status: 'ANDAMENTO', responsavel: 'Admin Teste', responsavelId: 'u-teste', aceitoEm: iso(20), historico: '[30/11/2026 09:12] Chamado aberto\n[30/11/2026 09:40] Aceito por Admin Teste', atividades: [], mensagens: [] },
  { id: 'c2', protocolo: 'CH-TESTE-0002', timestamp: iso(90), ultimaAtualizacao: iso(60), unidade: 'E.E. DJANIRA', solicitante: 'João Lima', tipo: 'Rede - Queda total', descricao: 'Sem internet no bloco B', urgencia: 'Média', status: 'ABERTO', atividades: [], mensagens: [] },
  { id: 'c3', protocolo: 'CH-TESTE-0003', timestamp: iso(200), ultimaAtualizacao: iso(120), unidade: 'E.E. SUMIE IWATA', solicitante: 'Ana Reis', tipo: 'Sistema - PortalNet', descricao: 'Sistema: PortalNet | RG: 123 | Nome: Ana Reis', urgencia: 'Baixa', status: 'RESOLVIDO', atividades: [], mensagens: [] },
]

export const statsFixos = { total: 3, abertos: 1, andamento: 1, comunicado: 0, aguardandoConferencia: 0, resolvidos: 1 }

const matrizFixa = {
  kpis: { total: 3, abertos: 1, andamento: 1, comunicado: 0, aguardandoConferencia: 0, resolvidos: 1, altaPrioridade: 1 },
  chamados: chamadosFixos,
  avaliacoes: { total: 10, media: 4.6, porNota: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 7 } },
  graficos: { porStatus: {}, porUrgencia: {}, resolvidosPorTecnico: {} },
}

const resumoEquipamentos = {
  total: 1234,
  porStatus: { 'Disponível': 1000, 'Quebrado': 200, 'Manutenção': 34 },
  categorias: [{ nome: 'Notebook', quantidade: 700 }, { nome: 'Tablet', quantidade: 534 }],
  unidades: 12,
  atualizadoEm: new Date(agora).toISOString(),
}

export const equipamentosFixos = [
  { id: 'e1', unidade: 'E.E. BELIZE', categoria: 'Notebook', marca: 'Positivo', modelo: 'Duo C464C', patrimonio: 'PAT-001', numeroSerie: 'SN-0001', status: 'Disponível', observacoes: 'Fica na sala dos professores\n[extra:sala] Sala 12' },
  { id: 'e2', unidade: 'E.E. BELIZE', categoria: 'Notebook', marca: 'Positivo', modelo: 'Duo C464C', patrimonio: 'PAT-002', numeroSerie: 'SN-0002', status: 'Quebrado', descricaoQuebrado: 'Tela trincada' },
  { id: 'e3', unidade: 'E.E. DJANIRA', categoria: 'Tablet', marca: 'Multilaser', modelo: 'M10', patrimonio: 'PAT-003', numeroSerie: 'SN-0003', status: 'Manutenção' },
  { id: 'e4', unidade: 'E.E. DJANIRA', categoria: 'Tablet', marca: 'Multilaser', modelo: 'M10', patrimonio: 'PAT-004', numeroSerie: 'SN-0004', status: 'Disponível' },
]

type EquipamentoMock = (typeof equipamentosFixos)[number] & Record<string, unknown>

function contar(lista: EquipamentoMock[], campo: 'status' | 'unidade' | 'categoria') {
  const r: Record<string, number> = {}
  for (const e of lista) r[e[campo]] = (r[e[campo]] || 0) + 1
  return r
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
}

export interface ChamadaSce {
  caminho: string
  corpo: Record<string, unknown>
}

export async function simularApi(page: Page, opcoes: { logado?: boolean; loginFalha?: boolean; nivel?: string } = {}) {
  const { logado = true, loginFalha = false, nivel = 'ADMIN' } = opcoes
  const usuario = { ...usuarioAdmin, nivel }
  const equipamentos: EquipamentoMock[] = equipamentosFixos.map((e) => ({ ...e }))
  const gravacoesSce: ChamadaSce[] = []

  await page.route(/:10000\/api\//, (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.replace(/^\/api/, '')
    const metodo = route.request().method()

    if (p === '/auth/refresh') return logado ? json(route, { accessToken: 'tk', user: usuario, primeiroLogin: false }) : json(route, { message: 'sem sessão' }, 401)
    if (p === '/auth/me') return json(route, usuario)
    // Técnico só passa do ponto com ele batido (#75): por padrão, já batido.
    if (p === '/ponto/hoje') return json(route, { status: 'BATIDO', visitas: [], dentroDaJanela: true, horaAtual: '08:00', semAgenda: false })
    if (p === '/auth/verificar-email') return json(route, { primeiroAcesso: false })
    if (p === '/auth/login' && metodo === 'POST') {
      return loginFalha
        ? json(route, { message: 'E-mail ou senha inválidos.' }, 401)
        : json(route, { accessToken: 'tk', user: usuario, primeiroLogin: false })
    }
    if (p === '/dashboard/matriz') return json(route, matrizFixa)
    if (p === '/dashboard/stats') return json(route, statsFixos)
    if (p === '/escolas/nomes') return json(route, chamadosFixos.map((c) => c.unidade))
    if (p === '/formulario/publico') return json(route, { data: [] })
    if (p === '/chamados/filtros/tecnicos') return json(route, { data: ['Admin Teste'] })
    if (p.startsWith('/chamados/encaminhar/tecnicos')) return json(route, { data: [{ id: 't1', nome: 'Fabio', abertos: 2 }] })
    if (p === '/chamados') {
      const status = url.searchParams.get('status')
      const lista = status ? chamadosFixos.filter((c) => c.status === status) : chamadosFixos
      return json(route, { data: lista, meta: { total: lista.length, page: 1, limit: 10 } })
    }
    const detalhe = p.match(/^\/chamados\/([^/]+)$/)
    if (detalhe) return json(route, chamadosFixos.find((c) => c.id === detalhe[1]) ?? chamadosFixos[0])
    if (p === '/feedback/stats') return json(route, { avaliacoes: matrizFixa.avaliacoes, feedback: { elogios: 3, sugestoes: 1 } })
    if (p === '/ia/resumo') return json(route, { totalCh: chamadosFixos.length, statusChamados: { ABERTO: 1 }, abertosPorEscola: {}, resolvidosPorTecnico: {}, tecnicoEscolas: {} })
    if (p === '/ia/chat') {
      const resumo = { manchete: 'Dia tranquilo no portal', itens: [{ nivel: 'info', titulo: `${chamadosFixos.length} chamados no portal`, detalhe: 'Nenhum urgente parado.', rota: '/chamados' }] }
      return json(route, { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(resumo) } }] })
    }
    if (p === '/notificacoes') return json(route, { data: [{ id: 'n1', tipo: 'X', titulo: 'Chamado encaminhado', mensagem: 'E.E. Belize', lida: false, criadoEm: iso(1) }], naoLidas: 1 })
    return json(route, { data: [] })
  })

  await page.route(/:3000\/api\//, (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.replace(/^\/api/, '')
    const ok = (data: unknown) => json(route, { success: true, data, error: null })
    if (route.request().method() === 'POST') {
      const corpo = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
      gravacoesSce.push({ caminho: p, corpo })
      if (p === '/update-equipamento') {
        const alvo = equipamentos.find((e) => e.id === corpo.id)
        if (alvo) Object.assign(alvo, corpo)
      }
      return ok(null)
    }
    if (p === '/publico/resumo-equipamentos') return ok(resumoEquipamentos)
    if (p === '/equipamentos-da-filial') return ok(equipamentos)
    if (p === '/equipamentos-global') {
      const q = url.searchParams
      const filtrados = equipamentos.filter((e) => ['id', 'status', 'unidade', 'categoria', 'marca', 'modelo'].every((k) => !q.get(k) || e[k as keyof EquipamentoMock] === q.get(k)))
      const offset = Number(q.get('offset') || 0)
      const limite = Number(q.get('limite') || 10)
      return ok({
        data: filtrados.slice(offset, offset + limite),
        total: filtrados.length,
        stats: { porStatus: contar(filtrados, 'status'), porUnidade: contar(filtrados, 'unidade'), porCategoria: contar(filtrados, 'categoria'), porModelo: [] },
      })
    }
    if (p === '/unidades-resumo') return ok([...new Set(equipamentos.map((e) => e.unidade))].map((nome) => ({ nome, total: 0, disponiveis: 0, manutencao: 0, quebrados: 0, extraviados: 0 })))
    if (p === '/catalogo-equipamentos') return ok(equipamentos.map((e) => ({ categoria: e.categoria, marca: e.marca, modelo: e.modelo })))
    return ok([])
  })

  return { gravacoesSce }
}
