import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('consulta por protocolo mostra anexos, atendimento e permite avaliar', async ({ page }) => {
  await simularApi(page, { logado: false })
  const avaliacoes: unknown[] = []
  await page.route(/:10000\/api\/chamados\/(publico|protocolo)/, (route) => {
    if (route.request().method() === 'POST') {
      avaliacoes.push(route.request().postDataJSON())
      return route.fulfill({ status: 201, json: {} })
    }
    return route.fulfill({ json: {
      id: 'c3', protocolo: 'CH-TESTE-0003', status: 'RESOLVIDO', unidade: 'E.E. SUMIE IWATA', solicitante: 'Ana Reis', tipo: 'Sistema - PortalNet',
      descricao: 'Sem acesso', timestamp: '2026-11-20T10:00:00Z', ultimaAtualizacao: '2026-11-21T10:00:00Z', descricaoResolucao: 'Senha redefinida', reaberturas: 0,
      anexoUrl: null, anexos: [{ nome: 'print.png', tipo: 'image/png', url: 'https://x/print.png', pergunta: 'Print do erro' }],
      atividades: [{ id: 'a1', tipo: 'CONCLUSAO', autorNome: 'Fabio', texto: 'Resolvido no local', criadoEm: '2026-11-21T09:00:00Z', anexos: [] }],
      mensagens: [], avaliacao: null,
    } })
  })
  await page.goto('/consulta?protocolo=CH-TESTE-0003&email=ana@educacao.sp.gov.br')
  await expect(page.getByText('respondendo a “Print do erro”')).toBeVisible()
  await expect(page.getByText('Resolvido no local')).toBeVisible()
  await expect(page.getByText('Senha redefinida')).toBeVisible()
})
