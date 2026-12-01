import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('elogios e sugestões valida e envia sugestão', async ({ page }) => {
  await simularApi(page, { logado: false })
  const enviados: unknown[] = []
  await page.route(/:10000\/api\/feedback$/, (route) => {
    enviados.push(route.request().postDataJSON())
    return route.fulfill({ status: 201, json: {} })
  })
  await page.goto('/elogios')
  await page.getByRole('radio', { name: /Sugestão/ }).click()
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(page.getByRole('alert')).toHaveText('Escreva sua mensagem (mínimo de 3 caracteres).')
  await page.locator('#es-unidade').selectOption('E.E. BELIZE')
  await page.locator('#es-mensagem').fill('Mais horários de atendimento')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(page.getByRole('heading', { name: 'Sugestão enviada!' })).toBeVisible()
  expect(enviados).toEqual([{ tipo: 'SUGESTAO', mensagem: 'Mais horários de atendimento', unidade: 'E.E. BELIZE' }])
})
