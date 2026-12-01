import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

async function prepararConfig(page: Page) {
  await simularApi(page)
  const gravacoes: Array<{ metodo: string; caminho: string; corpo: unknown }> = []
  await page.route(/:10000\/api\/encaminhamentos/, (route) => {
    const req = route.request()
    const caminho = new URL(req.url()).pathname.replace(/^\/api/, '')
    if (req.method() === 'GET') {
      return route.fulfill({ json: {
        data: [{ id: 'g1', categoriaChave: 'rede', modo: 'TECNICO', tecnicoId: 't1', tecnicoNome: 'Fabio', ativa: true }],
        categorias: [{ chave: 'rede', nome: 'Rede', cor: '#0ea5e9', ordem: 1 }, { chave: 'equipamento', nome: 'Equipamentos', cor: null, ordem: 2 }],
        tecnicos: [{ id: 't1', nome: 'Fabio', email: 'f@x', filial: 'A' }, { id: 't2', nome: 'Gil', email: 'g@x', filial: 'B' }],
      } })
    }
    gravacoes.push({ metodo: req.method(), caminho, corpo: req.postDataJSON() })
    return route.fulfill({ json: {} })
  })
  await page.route(/:3000\/api\/(listas-cadastro|auditoria)/, (route) => {
    const url = route.request().url()
    const data = url.includes('auditoria')
      ? [{ id: 1, data: new Date().toISOString(), usuario: 'admin', acao: 'REMOVER', detalhes: { id: 'e9' } }]
      : [{ id: 1, categoria: 'Notebook', marca: 'Positivo', modelo: 'Duo' }, { id: 2, categoria: 'Tablet', marca: 'Multilaser', modelo: 'M10' }]
    return route.fulfill({ json: { success: true, data, error: null } })
  })
  return gravacoes
}

test.describe('configurações', () => {
  test('abas: catálogo, status do parque e logs', async ({ page }) => {
    await prepararConfig(page)
    await page.goto('/configuracoes')
    await expect(page.locator('tbody tr')).toHaveCount(2)
    const nav = page.getByRole('navigation', { name: 'Seções de configurações' })
    await nav.getByRole('button', { name: 'Status do parque' }).click()
    await expect(page.getByRole('meter', { name: 'Disponível' })).toBeVisible()
    await nav.getByRole('button', { name: 'Logs do sistema' }).click()
    await expect(page.getByRole('cell', { name: 'REMOVER' })).toBeVisible()
  })

  test('encaminhamento troca o destino e desliga a regra', async ({ page }) => {
    const gravacoes = await prepararConfig(page)
    await page.goto('/configuracoes')
    await page.getByRole('navigation', { name: 'Seções de configurações' }).getByRole('button', { name: 'Encaminhamento' }).click()
    await expect(page.getByRole('combobox', { name: 'Destino de Rede' })).toHaveValue('TEC:t1')
    await page.getByRole('combobox', { name: 'Destino de Rede' }).selectOption('UNIDADE')
    await page.locator('tr', { hasText: 'Rede' }).getByRole('button', { name: 'Salvar' }).click()
    await page.getByRole('switch', { name: 'Encaminhamento automático de Rede' }).click()
    await expect.poll(() => gravacoes.length).toBe(2)
    expect(gravacoes[0]).toEqual({ metodo: 'PUT', caminho: '/encaminhamentos', corpo: { categoriaChave: 'rede', modo: 'UNIDADE', ativa: true } })
    expect(gravacoes[1]).toEqual({ metodo: 'PATCH', caminho: '/encaminhamentos/g1', corpo: { ativa: false } })
  })

  test('modal de equipamentos: renomeia campo, cria pergunta e aplica no cadastro', async ({ page }) => {
    await prepararConfig(page)
    await page.goto('/configuracoes')
    await page.getByRole('navigation', { name: 'Seções de configurações' }).getByRole('button', { name: 'Modal de equipamentos' }).click()
    await page.getByRole('textbox', { name: 'Rótulo de patrimonio' }).fill('Nº de patrimônio estadual')
    await page.getByRole('button', { name: 'Nova pergunta' }).click()
    await page.getByRole('textbox', { name: /^Rótulo de extra:/ }).fill('Sala onde fica')
    await page.getByRole('button', { name: 'Salvar', exact: true }).click()

    await page.goto('/equipamentos')
    await page.getByRole('button', { name: 'Adicionar equipamento' }).click()
    const modal = page.getByRole('dialog', { name: 'Adicionar equipamento' })
    await expect(modal.getByText('Nº de patrimônio estadual')).toBeVisible()
    await expect(modal.getByText('Perguntas adicionais')).toBeVisible()
    await expect(modal.getByText('Sala onde fica')).toBeVisible()
  })

  test('integrações testa os serviços', async ({ page }) => {
    await prepararConfig(page)
    await page.goto('/configuracoes')
    await page.getByRole('navigation', { name: 'Seções de configurações' }).getByRole('button', { name: 'Integrações' }).click()
    await page.getByRole('button', { name: 'Testar agora' }).click()
    await expect(page.getByText('API de chamados respondendo')).toBeVisible()
    await expect(page.getByText('Login único ativo (JWT aceito nos serviços)')).toBeVisible()
  })

  test('simulação de perfil mostra o aviso e pode ser encerrada', async ({ page }) => {
    await prepararConfig(page)
    await page.goto('/configuracoes')
    await page.getByRole('navigation', { name: 'Seções de configurações' }).getByRole('button', { name: 'Testes de acesso' }).click()
    await page.getByRole('button', { name: /Visualizador/ }).click()
    await page.waitForURL('**/painel')
    const aviso = page.getByRole('status').filter({ hasText: 'Simulando perfil' })
    await expect(aviso).toContainText('Visualizador')
    await aviso.getByRole('button', { name: 'Encerrar simulação' }).click()
    await expect(aviso).toHaveCount(0)
  })
})
