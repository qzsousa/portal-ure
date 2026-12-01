import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('rota inexistente mostra página não encontrada com atalho para o início', async ({ page }) => {
  await simularApi(page)
  await page.goto('/nao-existe')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  await page.getByRole('link', { name: 'Ir para o início' }).click()
  await page.waitForURL('**/painel')
})
