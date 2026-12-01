import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('agenda mostra o mês, atribui e remove técnico de um dia', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-10T12:00:00'))
  await simularApi(page)
  const gravacoes: Array<{ metodo: string; corpo: unknown }> = []
  const lista = [{ id: 'g1', escola: 'E.E. BELIZE', data: '2026-12-03T00:00:00.000Z', tecnicoId: 't1', tecnicoNome: 'Fabio Lima', tecnicoCor: '#22C55E', observacao: null }]
  await page.route(/:10000\/api\/agenda/, (route) => {
    const req = route.request()
    if (req.method() === 'GET') return route.fulfill({ json: lista })
    gravacoes.push({ metodo: req.method(), corpo: req.postDataJSON() })
    if (req.method() === 'POST') {
      const corpo = req.postDataJSON() as Record<string, string>
      return route.fulfill({ json: { id: 'g2', escola: corpo.escola, data: `${corpo.data}T00:00:00.000Z`, tecnicoId: corpo.tecnicoId, tecnicoNome: corpo.tecnicoNome, tecnicoCor: null, observacao: corpo.observacao ?? null } })
    }
    return route.fulfill({ status: 204, body: '' })
  })
  await page.goto('/agenda')
  await expect(page.getByRole('heading', { name: 'Dezembro de 2026' })).toBeVisible()
  const dia3 = page.getByRole('button', { name: /3 de dezembro de 2026 — E\.E\. BELIZE com Fabio Lima/ })
  await expect(dia3).toBeVisible()

  await page.getByRole('button', { name: /^15 de dezembro de 2026/ }).click()
  const modal = page.getByRole('dialog', { name: 'Atendimento — 15/12/2026' })
  await modal.locator('#agenda-escola').selectOption('E.E. DJANIRA')
  await modal.locator('#agenda-tecnico').selectOption('t1')
  await modal.getByRole('button', { name: 'Adicionar' }).click()
  await expect(modal).toContainText('Técnicos já inseridos neste dia')
  expect(gravacoes[0]).toEqual({ metodo: 'POST', corpo: { escola: 'E.E. DJANIRA', data: '2026-12-15', tecnicoId: 't1', tecnicoNome: 'Fabio', solicitarPonto: true } })
  await modal.getByRole('button', { name: 'Remover Fabio de E.E. DJANIRA' }).click()
  await expect(modal).not.toContainText('Técnicos já inseridos neste dia')

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(page.getByRole('heading', { name: 'Janeiro de 2027' })).toBeVisible()
})
