import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('links de internet filtra, adiciona e persiste no navegador', async ({ page }) => {
  await simularApi(page)
  await page.goto('/links-internet')
  const contador = page.getByText(/^Exibindo \d+ de \d+ unidades$/)
  const total = Number((await contador.textContent())!.match(/de (\d+)/)![1])
  expect(total).toBeGreaterThan(10)

  await page.getByRole('combobox', { name: 'Segundo link' }).selectOption('nao')
  await expect(contador).not.toHaveText(`Exibindo ${total} de ${total} unidades`)
  await page.getByRole('button', { name: 'Limpar' }).click()

  await page.getByRole('button', { name: 'Adicionar link' }).click()
  const modal = page.getByRole('dialog', { name: 'Adicionar link' })
  await modal.locator('#li-escola').fill('E.E. TESTE PLAYWRIGHT')
  await modal.locator('#li-empresa').fill('FIBRA X')
  await modal.locator('#li-vel').fill('300')
  await modal.getByRole('button', { name: 'Salvar' }).click()
  await expect(contador).toHaveText(`Exibindo ${total + 1} de ${total + 1} unidades`)

  await page.reload()
  await page.getByRole('textbox', { name: 'Buscar link' }).fill('playwright')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('FIBRA X')
})
