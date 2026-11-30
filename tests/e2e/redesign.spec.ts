import { test, expect } from '@playwright/test'
import { chamadosFixos, simularApi } from './helpers/apiMock'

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

  test('barra lateral busca, recolhe e troca o tema', async ({ page }) => {
    await page.goto('/painel')
    const lateral = page.getByRole('complementary', { name: 'Navegação principal' })
    await expect(lateral.getByRole('link', { name: 'Painel', exact: true })).toBeVisible()
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('textbox', { name: 'Buscar no menu' })).toBeFocused()
    await page.keyboard.type('equi')
    await expect(lateral.locator('nav a')).toHaveText(['Equipamentos'])
    await page.getByRole('button', { name: 'Limpar busca' }).click()

    await page.getByRole('radio', { name: 'Escuro' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('radio', { name: 'Claro' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)

    await page.getByRole('button', { name: 'Recolher menu' }).click()
    await expect(lateral).toHaveClass(/recolhida/)
    await page.getByRole('button', { name: 'Expandir menu' }).click()
    await expect(lateral).not.toHaveClass(/recolhida/)
  })

  test('dock de atalhos marca a página atual', async ({ page }) => {
    await page.goto('/chamados')
    const dock = page.getByRole('navigation', { name: 'Atalhos rápidos' })
    await expect(dock).toBeVisible()
    await expect(dock.getByRole('link', { name: 'Chamados' })).toHaveAttribute('aria-current', 'page')
    await dock.getByRole('link', { name: 'Painel' }).click()
    await page.waitForURL('**/painel')
  })

  test('não existe mais a barra superior', async ({ page }) => {
    await page.goto('/painel')
    await expect(page.locator('header.glass-strong')).toHaveCount(0)
  })
})
