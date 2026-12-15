import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('menu do celular não deixa a tela borrada ao navegar', async ({ page }) => {
  await simularApi(page, { nivel: 'TECNICO' })
  await page.goto('/ponto')
  await page.getByRole('button', { name: /menu/i }).first().tap()
  const fundo = page.locator('.sidebar-overlay')
  await expect(fundo).toHaveCSS('opacity', '1')
  await page.locator('.sidebar').getByRole('link', { name: /^Chamados/ }).first().tap()
  await page.waitForURL('**/chamados')
  await expect(fundo).toBeHidden()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chamados')
})

test('detalhe do chamado segue travando a rolagem depois de fechar o modal de equipamentos', async ({ page }) => {
  await simularApi(page)
  await page.goto('/chamados')
  const rolagem = () => page.evaluate(() => document.body.style.overflow)
  await page.getByRole('button', { name: /^Ver detalhes do chamado / }).first().tap()
  await page.getByRole('button', { name: 'Registrar o que foi feito', exact: true }).last().tap()
  await page.getByRole('button', { name: /Selecionar equipamentos/ }).first().tap()
  await expect(page.getByRole('dialog', { name: 'Selecionar equipamentos reparados' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Selecionar equipamentos reparados' })).toBeHidden()
  expect(await rolagem()).toBe('hidden')
  await page.keyboard.press('Escape')
  await expect.poll(rolagem).toBe('')
})
