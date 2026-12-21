import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const mapa = [
  { escolaId: 'e1', escola: 'E.E. BELIZE', tecnicoEscola: 'Fabio', latitude: -23.55, longitude: -46.45, status: 'CONCLUIDO', tecnico: 'Fabio', chamadoProtocolo: '2026-0101', realizadoEm: '2026-12-10T12:00:00.000Z', origem: 'PORTAL', atualizadoPor: 'Fabio', updatedAt: '2026-12-10T12:00:00.000Z' },
  { escolaId: 'e2', escola: 'E.E. DJANIRA', tecnicoEscola: 'Gil', latitude: -23.53, longitude: -46.47, status: 'EM_ANDAMENTO', tecnico: 'Gil', chamadoProtocolo: null, realizadoEm: null, origem: 'PORTAL', atualizadoPor: 'Gil', updatedAt: null },
  { escolaId: 'e3', escola: 'E.E. SUMIE IWATA', tecnicoEscola: 'Fabio', latitude: -23.57, longitude: -46.43, status: 'NAO_INFORMADO', tecnico: null, chamadoProtocolo: null, realizadoEm: null, origem: null, atualizadoPor: null, updatedAt: null },
  { escolaId: 'e4', escola: 'E.E. SEM COORDENADA', tecnicoEscola: 'Gil', latitude: null, longitude: null, status: 'NAO_REALIZADO', tecnico: null, chamadoProtocolo: null, realizadoEm: null, origem: 'PLANILHA', atualizadoPor: null, updatedAt: null },
]

test('inventario dos tecnicos: totais, mapa com pinos por status e lancamento pelo formulario', async ({ page }) => {
  await simularApi(page, { nivel: 'TECNICO' })
  await page.route(/tile\.openstreetmap\.org/, (route) => route.fulfill({ status: 204 }))
  let corpo: Record<string, unknown> | null = null
  let escolaPatch = ''
  await page.route(/:10000\/api\/inventario\//, (route) => {
    const req = route.request()
    if (req.method() === 'PATCH') {
      corpo = req.postDataJSON()
      escolaPatch = new URL(req.url()).pathname.split('/').pop() || ''
      return route.fulfill({ json: { ok: true } })
    }
    return route.fulfill({ json: mapa })
  })

  await page.goto('/inventario-tecnicos')
  await expect(page.getByRole('heading', { name: 'Inventário', level: 1 })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(4)
  await expect(page.locator('.leaflet-interactive')).toHaveCount(3)
  await expect(page.getByText('1 escola(s) sem coordenada')).toBeVisible()
  await expect(page.locator('tbody tr', { hasText: 'E.E. SUMIE IWATA' })).toContainText('Não realizado')

  await page.getByRole('combobox', { name: 'Filtrar por status' }).selectOption('realizado')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('.leaflet-interactive')).toHaveCount(1)
  await page.getByRole('button', { name: 'Limpar' }).click()

  await page.locator('tbody tr', { hasText: 'E.E. SUMIE IWATA' }).getByRole('button', { name: 'Lançar' }).click()
  await expect(page.getByLabel('Escola', { exact: true })).toHaveValue('e3')
  await page.getByLabel('Nº do chamado').fill('2026-0202')
  await page.getByLabel('Data', { exact: true }).fill('2026-12-18')
  await page.getByLabel('Status', { exact: true }).selectOption('EM_ANDAMENTO')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Inventário registrado.')).toBeVisible()
  expect(escolaPatch).toBe('e3')
  expect(corpo).toEqual({ status: 'EM_ANDAMENTO', tecnico: expect.any(String), chamadoProtocolo: '2026-0202', realizadoEm: '2026-12-18' })
})
