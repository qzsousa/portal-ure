import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('painel geral público mostra KPIs e últimos chamados', async ({ page }) => {
  await simularApi(page, { logado: false })
  await page.goto('/matriz')
  await expect(page.getByRole('heading', { name: 'Painel geral de chamados' })).toBeVisible()
  await expect(page.getByText('Aguardando escola')).toBeVisible()
  await expect(page.getByText('CH-TESTE-0002')).toBeVisible()
})
