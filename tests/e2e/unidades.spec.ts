import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const painel = [
  { nome: 'E.E. BELIZE', grupo: 'E.E. BELIZE', irma: null, tecnico: 'Fabio', inventarioStatus: 'CONCLUIDO', usuariosAtivos: 2, chamadosTotal: 10, chamadosAbertos: 3 },
  { nome: 'E.E. DJANIRA', grupo: 'E.E. DJANIRA', irma: null, tecnico: 'Gil', inventarioStatus: 'EM_ANDAMENTO', usuariosAtivos: 1, chamadosTotal: 4, chamadosAbertos: 0 },
  { nome: 'E.E. SUMIE IWATA', grupo: 'E.E. SUMIE IWATA', irma: null, tecnico: 'Fabio', inventarioStatus: 'NAO_REALIZADO', usuariosAtivos: 0, chamadosTotal: 0, chamadosAbertos: 0 },
]
const resumo = [
  { nome: 'E.E. BELIZE', total: 2, disponiveis: 1, manutencao: 0, quebrados: 1, extraviados: 0 },
  { nome: 'E.E. DJANIRA', total: 2, disponiveis: 1, manutencao: 1, quebrados: 0, extraviados: 0 },
  { nome: 'ESCOLA FANTASMA', total: 5, disponiveis: 5, manutencao: 0, quebrados: 0, extraviados: 0 },
]

test('unidades lista, filtra, ordena e abre o detalhe com equipamentos do prédio', async ({ page }) => {
  await simularApi(page)
  await page.route(/:10000\/api\/escolas\/painel/, (route) => route.fulfill({ json: painel }))
  await page.route(/:3000\/api\/unidades-resumo/, (route) => route.fulfill({ json: { success: true, data: resumo, error: null } }))
  await page.goto('/unidades')
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await expect(page.getByText('5 equipamento(s) no SCE sem unidade correspondente')).toBeVisible()
  await expect(page.locator('tbody tr', { hasText: 'E.E. BELIZE' })).toContainText('284324')

  await page.getByRole('combobox', { name: 'Equipamentos' }).selectOption('sem')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Limpar' }).click()
  await page.getByRole('button', { name: /Manut\./ }).click()
  await expect(page.locator('tbody tr').first()).toContainText('E.E. DJANIRA')

  await page.getByRole('row', { name: 'Ver detalhes de E.E. BELIZE' }).click()
  const modal = page.getByRole('dialog', { name: 'E.E. BELIZE' })
  await expect(modal).toContainText('prédio exclusivo')
  await modal.getByRole('button', { name: /Quebrados/ }).click()
  await expect(modal.getByRole('region', { name: 'Equipamentos — Quebrado' })).toContainText('SN-0002')
})
