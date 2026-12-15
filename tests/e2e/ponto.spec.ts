import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const hoje = {
  status: 'NAO_BATIDO', dentroDaJanela: true, horaAtual: '08:10', semAgenda: false,
  visitas: [{ agendaId: 'g1', escola: 'E.E. BELIZE', principal: true, latitude: -23.5, longitude: -46.5, ponto: null }],
}

async function prepararPonto(page: Page, nivel: string) {
  await simularApi(page, { nivel })
  const gravacoes: Array<{ metodo: string; caminho: string; corpo: unknown }> = []
  await page.route(/:10000\/api\/(ponto|usuarios\/[^/]+\/ferias)/, (route) => {
    const req = route.request()
    const caminho = new URL(req.url()).pathname.replace(/^\/api/, '')
    if (req.method() !== 'GET') {
      gravacoes.push({ metodo: req.method(), caminho, corpo: req.postDataJSON() })
      return route.fulfill({ json: { status: 'NO_HORARIO', registro: {} } })
    }
    if (caminho === '/ponto/hoje') return route.fulfill({ json: hoje })
    if (caminho === '/ponto/resumo-hoje') return route.fulfill({ json: [{ usuario: { id: 'u9', nome: 'Hebert Souza' }, status: 'NAO_BATIDO', visitas: [{ escola: 'E.E. DJANIRA', status: 'TARDIO_PENDENTE', distanciaMetros: 820, dentroDoRaio: false }] }] })
    const status = new URL(req.url()).searchParams.get('status')
    if (status === 'TARDIO_PENDENTE') return route.fulfill({ json: [{ id: 'p1', usuarioId: 'u9', usuario: { id: 'u9', nome: 'Hebert Souza', nivel: 'TECNICO', filial: 'A' }, escola: 'E.E. DJANIRA', data: '2026-12-01', batidoEm: '2026-12-01T11:50:00Z', distanciaMetros: 820, dentroDoRaio: false, status: 'TARDIO_PENDENTE' }] })
    return route.fulfill({ json: [] })
  })
  return gravacoes
}

test.describe('ponto', () => {
  test('técnico vai do painel para o ponto, obtém localização e bate o ponto', async ({ page, context }) => {
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation({ latitude: -23.501, longitude: -46.5 })
    const gravacoes = await prepararPonto(page, 'TECNICO')
    await page.goto('/painel')
    await page.waitForURL('**/ponto')
    await expect(page.getByText('Janela de ponto:')).toBeVisible()
    await page.getByRole('button', { name: 'Obter minha localização' }).click()
    await expect(page.getByText('Dentro do raio de 500m')).toBeVisible()
    await page.getByRole('button', { name: /Bater ponto — E\.E\. BELIZE/ }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Ponto registrado com sucesso.' })).toBeVisible()
    expect(gravacoes[0]).toMatchObject({ metodo: 'POST', caminho: '/ponto', corpo: { agendaId: 'g1', escola: 'E.E. BELIZE', latitude: -23.501, longitude: -46.5 } })
  })

  test('admin vê o resumo, aprova atraso e marca férias', async ({ page }) => {
    const gravacoes = await prepararPonto(page, 'ADMIN')
    await page.goto('/ponto')
    await expect(page.getByText('Hebert Souza').first()).toBeVisible()
    await expect(page.getByText('fora do raio')).toBeVisible()
    await page.getByRole('button', { name: 'Aprovar' }).click()
    await expect.poll(() => gravacoes.map((g) => g.caminho)).toContain('/ponto/p1/aprovar')
    await page.getByRole('button', { name: 'Férias de Hebert Souza' }).click()
    const modal = page.getByRole('dialog', { name: 'Marcar férias' })
    await modal.locator('#ferias-inicio').fill('2026-12-20')
    await modal.locator('#ferias-fim').fill('2027-01-05')
    await modal.getByRole('button', { name: 'Salvar' }).click()
    await expect(modal).toBeHidden()
    expect(gravacoes.find((g) => g.caminho === '/usuarios/u9/ferias')?.corpo).toEqual({ inicio: '2026-12-20', fim: '2027-01-05' })
  })

  test('técnico sem ponto batido fica preso no ponto até bater (#75)', async ({ page }) => {
    await simularApi(page, { nivel: 'TECNICO' })
    let status = 'NAO_BATIDO'
    await page.route(/:10000\/api\/ponto\/hoje/, (route) => route.fulfill({ json: { ...hoje, status } }))

    await page.goto('/chamados')
    await page.waitForURL('**/ponto')

    // A autorização/batida vale sem recarregar: a próxima navegação consulta de novo.
    status = 'BATIDO'
    await page.evaluate(() => {
      window.history.pushState({}, '', '/chamados')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.waitForURL('**/chamados')
    await expect(page).toHaveURL(/\/chamados$/)
  })

  test('técnico de férias não é bloqueado', async ({ page }) => {
    await simularApi(page, { nivel: 'TECNICO' })
    await page.route(/:10000\/api\/ponto\/hoje/, (route) => route.fulfill({ json: { ...hoje, status: 'FERIAS' } }))
    await page.goto('/chamados')
    await expect(page.getByRole('heading', { name: 'Chamados' }).first()).toBeVisible()
    await expect(page).toHaveURL(/\/chamados$/)
  })

  test('falha na API do ponto não tranca o técnico fora', async ({ page }) => {
    await simularApi(page, { nivel: 'TECNICO' })
    await page.route(/:10000\/api\/ponto\/hoje/, (route) => route.fulfill({ status: 500, json: { message: 'erro' } }))
    await page.goto('/chamados')
    await expect(page.getByRole('heading', { name: 'Chamados' }).first()).toBeVisible()
    await expect(page).toHaveURL(/\/chamados$/)
  })
})
