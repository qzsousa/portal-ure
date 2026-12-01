import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('painel do setor (dirigente) mostra KPIs, gráficos e últimos chamados sem login', async ({ page }) => {
  await simularApi(page, { logado: false })
  await page.goto('/dirigente')
  await expect(page.getByRole('heading', { name: 'Painel do Setor' })).toBeVisible()
  await expect(page.getByText('33%')).toBeVisible()
  await expect(page.getByText('4,6/5')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Chamados por categoria' })).toBeVisible()
  await expect(page.getByText('CH-TESTE-0001')).toBeVisible()
})
