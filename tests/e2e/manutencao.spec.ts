import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const itens = [
  { id: 'm1', unidade: 'E.E. BELIZE', categoria: 'Notebook', marca: 'Positivo', modelo: 'Duo', patrimonio: 'P1', status: 'Manutenção', statusManutencao: 'Pendente', descricaoQuebrado: 'Não liga', dataUltimaAtualizacao: '2026-11-28T10:00:00Z' },
  { id: 'm2', unidade: 'E.E. DJANIRA', categoria: 'Tablet', marca: 'Multilaser', modelo: 'M10', patrimonio: 'P2', status: 'Manutenção', statusManutencao: 'Em andamento', dataUltimaAtualizacao: '2026-11-27T10:00:00Z' },
  { id: 'm3', unidade: 'E.E. DJANIRA', categoria: 'Tablet', marca: 'Multilaser', modelo: 'M10', patrimonio: 'P3', status: 'Disponível', statusManutencao: 'Concluído', dataUltimaAtualizacao: '2026-11-26T10:00:00Z' },
  { id: 'm4', unidade: 'E.E. BELIZE', categoria: 'Projetor', marca: 'Epson', modelo: 'X1', patrimonio: 'P4', status: 'Disponível', dataUltimaAtualizacao: '2026-11-26T10:00:00Z' },
]

test('manutenção lista, filtra pelo cartão e mostra o histórico', async ({ page }) => {
  await simularApi(page)
  await page.route(/:3000\/api\/(equipamentos-da-filial|historico)/, (route) => {
    const url = route.request().url()
    const data = url.includes('historico') ? [{ campo: 'statusManutencao', valor_antigo: 'Pendente', valor_novo: 'Em andamento', autor: 'Fabio', data: '2026-11-27T10:00:00Z' }] : itens
    return route.fulfill({ json: { success: true, data, error: null } })
  })
  await page.goto('/manutencao')
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await expect(page.locator('tbody tr', { hasText: 'Não liga' })).toHaveClass(/linha-man-pendente/)
  await page.getByRole('button', { name: /Pendente/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Ver detalhes de Duo' }).click()
  const modal = page.getByRole('dialog', { name: 'Duo — E.E. BELIZE' })
  await expect(modal).toContainText('Fabio')
})
