import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const visita = (id: string, escola: string, tecnico: string, extra: Record<string, unknown> = {}) => ({
  id, createdAt: '2026-11-20T10:00:00Z', dataVisita: '2026-11-20', tecnico, escola, cie: null, salasTotal: 20, rackCond: 'Adequado',
  totalAps: 3, apsOn: 2, apsOff: 1, apsDown: 0, salasSemAp: 4, semApComInfra: 1, semApParcial: 1, semApSemInfra: 2, latitude: null, longitude: null, obs: 'Rack sem chave',
  aps: [{ id: 'a1', numero: 'AP-01', local: 'Sala 1', bloco: null, status: 'ON', obs: null }],
  salasSem: [{ id: 's1', sala: 'Sala 9', tipo: 'Sala de aula', bloco: null, infra: 'PARCIAL', falta: ['Cabo de rede'], obs: null }],
  ...extra,
})

const visitas = [
  visita('v1', 'E.E. BELIZE', 'Admin Teste'),
  visita('v2', 'E.E. DJANIRA', 'Outro Técnico', { totalAps: 5, salasSemAp: 0 }),
]

async function prepararWifi(page: Page, nivel = 'ADMIN') {
  await simularApi(page, { nivel })
  const gravacoes: Array<{ metodo: string; caminho: string; corpo: unknown }> = []
  await page.route(/:10000\/api\/(wifi|escolas$)/, (route) => {
    const req = route.request()
    const caminho = new URL(req.url()).pathname.replace(/^\/api/, '')
    if (caminho === '/escolas') return route.fulfill({ json: [] })
    if (req.method() === 'GET') {
      if (caminho === '/wifi') return route.fulfill({ json: visitas })
      if (caminho === '/wifi/ultimas') return route.fulfill({ json: [] })
      return route.fulfill({ json: visitas.find((v) => caminho.endsWith(v.id)) })
    }
    gravacoes.push({ metodo: req.method(), caminho, corpo: req.postDataJSON() })
    return route.fulfill({ json: { ok: true, id: 'nova', escola: 'E.E. SUMIE IWATA' } })
  })
  return gravacoes
}

test.describe('wi-fi', () => {
  test('painel do administrador mostra progresso, pendentes e detalhe', async ({ page }) => {
    await prepararWifi(page)
    await page.goto('/wifi-admin')
    await expect(page.getByText('2 / 72')).toBeVisible()
    await expect(page.getByText('Escolas ainda não visitadas:')).toBeVisible()
    await expect(page.getByText('E.E. SUMIE IWATA', { exact: true })).toBeVisible()
    await page.getByRole('row', { name: /E\.E\. BELIZE/ }).click()
    const modal = page.getByRole('dialog', { name: 'E.E. BELIZE' })
    await expect(modal).toContainText('AP-01')
    await expect(modal).toContainText('Falta: Cabo de rede')
    await modal.getByRole('button', { name: 'Editar levantamento' }).click()
    await expect(page).toHaveURL(/\/wifi\?id=v1/)
    await expect(page.getByRole('heading', { name: 'Editar levantamento' })).toBeVisible()
    await expect(page.locator('input[list="dl-escolas"]')).toHaveValue('E.E. BELIZE')
  })

  test('técnico vê só os próprios levantamentos', async ({ page }) => {
    await prepararWifi(page, 'TECNICO')
    await page.goto('/wifi-tecnico')
    await expect(page.getByRole('heading', { name: 'Meus levantamentos' })).toBeVisible()
    await expect(page.getByText('E.E. BELIZE')).toBeVisible()
    await expect(page.getByText('E.E. DJANIRA')).toHaveCount(0)
  })

  test('levantamento valida, adiciona salas em lote e salva', async ({ page }) => {
    const gravacoes = await prepararWifi(page, 'TECNICO')
    await page.goto('/wifi')
    await page.getByRole('button', { name: 'Adicionar AP' }).click()
    await page.getByRole('button', { name: 'Salvar levantamento' }).click()
    await expect(page.getByText('Informe o número do AP')).toBeVisible()
    await expect(page.getByText('Campo obrigatório').first()).toBeVisible()

    await page.locator('input[list="dl-escolas"]').fill('E.E. SUMIE IWATA')
    await page.locator('input[type="number"]').fill('18')
    await page.getByPlaceholder('Etiqueta ou patrimônio').fill('AP-77')
    await page.getByPlaceholder('Ex.: Sala 5, corredor térreo').fill('Biblioteca')
    await page.getByRole('radiogroup', { name: 'Status do AP 1' }).getByRole('radio', { name: /OFF/ }).click()
    await page.getByText('Adicionar várias salas de uma vez').click()
    await page.getByPlaceholder('Sala 1').fill('Sala 3\nSala 4')
    await page.getByRole('button', { name: 'Adicionar essas salas' }).click()
    await expect(page.getByText('Sala 2', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Salvar levantamento' }).click()

    await expect.poll(() => gravacoes.length).toBe(1)
    const corpo = gravacoes[0].corpo as { visita: Record<string, string>; aps: unknown[]; semAp: Array<Record<string, unknown>> }
    expect(gravacoes[0].metodo).toBe('POST')
    expect(corpo.visita).toMatchObject({ escola: 'E.E. SUMIE IWATA', tecnico: 'Admin Teste', salasTotal: '18' })
    expect(corpo.aps).toEqual([{ numero: 'AP-77', local: 'Biblioteca', bloco: '', status: 'OFF', obs: '' }])
    expect(corpo.semAp.map((s) => [s.sala, s.infra])).toEqual([['Sala 3', 'NAO'], ['Sala 4', 'NAO']])
    await expect(page.locator('input[list="dl-escolas"]')).toHaveValue('')
  })
})
