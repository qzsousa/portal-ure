import { test, expect } from '@playwright/test'
import { chamadosFixos, simularApi, usuarioAdmin } from './helpers/apiMock'

test.describe('landing e design system', () => {
  test('landing mostra os números vindos da API', async ({ page }) => {
    await simularApi(page, { logado: false })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Gestão de chamados')
    await expect(page.locator('#demonstracao')).toContainText('1.234', { timeout: 15000 })
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()
  })

  test('design system abre e o dock responde ao mouse', async ({ page }) => {
    await page.goto('/design-system')
    const dock = page.locator('div.vidro[style*="touch-action"]')
    await dock.scrollIntoViewIfNeeded()
    await page.waitForTimeout(1500)
    const caixa = await dock.boundingBox()
    expect(caixa).not.toBeNull()
    await page.mouse.move(caixa!.x + caixa!.width / 2, caixa!.y + caixa!.height - 20, { steps: 8 })
    await page.waitForTimeout(600)
    const tamanhos = await dock.locator(':scope > div').evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect()
      const icone = e.lastElementChild!.getBoundingClientRect()
      return { caixa: Math.round(r.width), icone: Math.round(icone.width) }
    }))
    expect(Math.max(...tamanhos.map((t) => t.caixa))).toBeGreaterThan(60)
    for (const t of tamanhos) expect(Math.abs(t.caixa - t.icone)).toBeLessThanOrEqual(1)
  })
})

test.describe('login', () => {
  test('entra pelas duas etapas e vai para o painel', async ({ page }) => {
    await simularApi(page, { logado: false })
    await page.goto('/login')
    await page.fill('#email', 'admin.teste@educacao.sp.gov.br')
    await page.click('button.login-submit')
    await page.fill('#senha', 'qualquer')
    await page.click('button.login-submit')
    await page.waitForURL('**/painel')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Admin')
  })

  test('mostra erro quando a senha é recusada', async ({ page }) => {
    await simularApi(page, { logado: false, loginFalha: true })
    await page.goto('/login')
    await page.fill('#email', 'admin.teste@educacao.sp.gov.br')
    await page.click('button.login-submit')
    await page.fill('#senha', 'errada')
    await page.click('button.login-submit')
    await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos.')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('app autenticado', () => {
  test.beforeEach(async ({ page }) => {
    await simularApi(page)
  })

  test('chamados lista, abre o detalhe e seleciona em lote', async ({ page }) => {
    await page.goto('/chamados')
    await expect(page.locator('tbody tr')).toHaveCount(chamadosFixos.length)
    await page.locator('tbody tr').first().click()
    const detalhe = page.getByRole('dialog', { name: /Chamado #CH-TESTE-0001/ })
    await expect(detalhe).toBeVisible()
    await expect(detalhe.getByRole('heading', { level: 2 })).toHaveText('E.E. BELIZE')
    await expect(detalhe).toContainText('Chamado em suas mãos')
    await page.keyboard.press('Escape')
    await expect(detalhe).toBeHidden()

    await page.locator('tbody input[type=checkbox]').nth(1).check()
    await expect(page.getByText('chamado(s) selecionado(s)')).toBeVisible()
  })

  test('barra lateral fica escondida e aparece pela borda, alça ou atalho', async ({ page }) => {
    await page.goto('/painel')
    const lateral = page.getByRole('complementary', { name: 'Navegação principal' })
    await expect(page.getByRole('button', { name: 'Abrir menu de navegação' }).last()).toBeVisible()
    await expect(lateral).not.toBeInViewport()

    await page.keyboard.press('Control+k')
    await expect(page.getByRole('textbox', { name: 'Buscar no menu' })).toBeFocused()
    await page.keyboard.type('equi')
    await expect(lateral.locator('nav a')).toHaveText(['Equipamentos'])
    await page.getByRole('button', { name: 'Limpar busca' }).click()

    await page.getByRole('radio', { name: 'Escuro' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('radio', { name: 'Claro' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await page.keyboard.press('Escape')
    await expect(lateral).not.toBeInViewport()

    await page.mouse.move(2, 400)
    await expect(lateral).toBeInViewport()
    await page.mouse.move(900, 400)
    await expect(lateral).not.toBeInViewport()

    await page.getByRole('button', { name: 'Abrir menu de navegação' }).last().click()
    await expect(lateral).toBeInViewport()
    await lateral.getByRole('link', { name: /^Chamados/ }).click()
    await page.waitForURL('**/chamados')
    await expect(lateral).not.toBeInViewport()
  })

  test('dock de atalhos aparece só perto da borda de baixo', async ({ page }) => {
    await page.goto('/chamados')
    const dock = page.getByRole('navigation', { name: 'Atalhos rápidos' })
    const vista = page.viewportSize()!
    await expect(page.getByRole('button', { name: 'Mostrar atalhos rápidos' })).toBeVisible()
    await page.mouse.move(vista.width / 2, vista.height / 2)
    await expect(dock.getByRole('link', { name: 'Chamados' })).not.toBeInViewport()
    await page.mouse.move(vista.width / 2, vista.height - 4)
    await expect(dock.getByRole('link', { name: 'Chamados' })).toBeInViewport()
    await expect(dock.getByRole('link', { name: 'Chamados' })).toHaveAttribute('aria-current', 'page')
    await dock.getByRole('link', { name: 'Painel' }).click()
    await page.waitForURL('**/painel')
    await page.mouse.move(vista.width / 2, vista.height / 2)
    await expect(dock.getByRole('link', { name: 'Painel' })).not.toBeInViewport()
    await page.getByRole('button', { name: 'Mostrar atalhos rápidos' }).click()
    await expect(dock.getByRole('link', { name: 'Painel' })).toBeInViewport()
  })

  test('notificações no alto mostram a última ao passar o mouse e todas ao clicar', async ({ page }) => {
    const lista = [
      { id: 'n2', tipo: 'X', titulo: 'Equipamento devolvido', mensagem: 'Notebook PC114 voltou ao estoque', lida: true, criadoEm: new Date(Date.now() - 3 * 3600000).toISOString() },
      { id: 'n1', tipo: 'X', titulo: 'Chamado encaminhado', mensagem: 'E.E. Belize precisa de visita', lida: false, criadoEm: new Date(Date.now() - 5 * 60000).toISOString(), link: '/chamados' },
    ]
    await page.route(/:10000\/api\/notificacoes(\?|$)/, (route) => route.fulfill({ json: { data: lista, naoLidas: 1 } }))
    let marcada = ''
    await page.route(/:10000\/api\/notificacoes\/n1/, (route) => { marcada = route.request().method(); return route.fulfill({ json: { success: true } }) })
    await page.goto('/painel')
    const sino = page.getByRole('button', { name: 'Notificações: 1 não lidas' })
    await expect(sino).toBeVisible()
    await expect(page.getByTestId('previa-notificacao')).toHaveCount(0)

    await sino.hover()
    const previa = page.getByTestId('previa-notificacao')
    await expect(previa).toContainText('Nova notificação')
    await expect(previa).toContainText('Chamado encaminhado')
    await expect(previa).toContainText('há 5 min')
    await page.mouse.move(600, 500)
    await expect(previa).toHaveCount(0)

    await sino.click()
    const painel = page.getByRole('dialog', { name: 'Notificações' })
    await expect(painel).toContainText('1 aguardando leitura')
    await expect(painel.getByRole('button')).toHaveCount(3)
    await painel.getByRole('button', { name: /Chamado encaminhado/ }).click()
    await page.waitForURL('**/chamados')
    await expect(painel).toBeHidden()
    expect(marcada).not.toBe('')
  })

  test('não existe mais a barra superior', async ({ page }) => {
    await page.goto('/painel')
    await expect(page.locator('header.glass-strong')).toHaveCount(0)
  })
})

test('painel do gestor mostra a unidade, o atalho de chamado e equipamentos e chamados lado a lado', async ({ page }) => {
  await simularApi(page, { nivel: 'GESTOR' })
  await page.goto('/painel')

  await expect(page.getByText('Painel da unidade')).toBeVisible()
  await expect(page.getByText('Central de operações')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Abrir novo chamado/ })).toHaveAttribute('href', '/chamado/novo')

  const equipamentos = page.locator('section', { has: page.getByRole('heading', { name: 'Equipamentos da unidade' }) })
  await expect(equipamentos.getByRole('listitem').first()).toContainText('Quebrado')
  await expect(equipamentos.getByRole('listitem')).toHaveCount(4)
  await expect(equipamentos.getByRole('link').nth(1)).toHaveAttribute('href', '/equipamentos?equipamento=e2')

  await expect(page.getByRole('heading', { name: 'Últimos chamados' })).toBeVisible()
  await expect(page.getByText('Extraviados')).toBeVisible()
  await expect(page.getByRole('link', { name: /Chat IA/ })).toHaveCount(0)
})

test('painel do visualizador tem a mesma visão da unidade', async ({ page }) => {
  await simularApi(page, { nivel: 'VISUALIZADOR' })
  await page.goto('/painel')

  await expect(page.getByText('Painel da unidade')).toBeVisible()
  await expect(page.getByRole('link', { name: /Abrir novo chamado/ })).toHaveAttribute('href', '/chamado/novo')
  const equipamentos = page.locator('section', { has: page.getByRole('heading', { name: 'Equipamentos da unidade' }) })
  await expect(equipamentos.getByRole('listitem').first()).toContainText('Quebrado')
  await expect(page.getByRole('heading', { name: 'Últimos chamados' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Meus equipamentos/ })).toBeVisible()
})

test('painel da escola esconde o que as rotas permitidas não liberam', async ({ page }) => {
  await simularApi(page, { nivel: 'VISUALIZADOR' })
  const usuario = { ...usuarioAdmin, nivel: 'VISUALIZADOR', rotasPermitidas: ['dashboard', 'chamados'] }
  await page.route(/:10000\/api\/auth\/(refresh|me)$/, (route) => route.fulfill({ json: route.request().url().endsWith('/me') ? usuario : { accessToken: 'tk', user: usuario, primeiroLogin: false } }))
  await page.goto('/painel')

  await expect(page.getByText('Painel da unidade')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Últimos chamados' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Equipamentos da unidade' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Meus equipamentos/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Guias e manuais/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Meus chamados/ })).toBeVisible()
})
