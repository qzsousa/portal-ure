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
  visita('v0', 'E.E. DJANIRA', 'Técnico Antigo', { createdAt: '2026-10-01T10:00:00Z', dataVisita: '2026-10-01T12:00:00Z', obs: 'Visita antiga' }),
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

  test('técnico vê todos os levantamentos e edita só os próprios', async ({ page }) => {
    await prepararWifi(page, 'TECNICO')
    await page.goto('/wifi-tecnico')
    await expect(page.getByRole('row', { name: /DJANIRA/ })).toBeVisible()
    await page.getByRole('row', { name: /BELIZE/ }).click()
    const modal = page.getByRole('dialog', { name: 'E.E. BELIZE' })
    await expect(modal.getByRole('button', { name: 'Editar levantamento' })).toBeVisible()
    await expect(modal.getByRole('button', { name: 'Atualizar levantamento' })).toHaveCount(0)
    await expect(modal.getByRole('button', { name: 'Remover visita' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.getByLabel('Só os meus levantamentos').check()
    await expect(page.getByRole('row', { name: /DJANIRA/ })).toHaveCount(0)
  })

  test('detalhe mostra levantamentos anteriores e só o mais recente pode ser atualizado', async ({ page }) => {
    await prepararWifi(page, 'TECNICO')
    await page.goto('/wifi-admin')
    await page.getByRole('row', { name: /DJANIRA/ }).click()
    const modal = page.getByRole('dialog', { name: 'E.E. DJANIRA' })
    await expect(modal.getByText('Levantamentos desta escola (2)')).toBeVisible()
    await expect(modal.getByRole('button', { name: 'Editar levantamento' })).toHaveCount(0)
    await modal.getByRole('button', { name: /Técnico Antigo/ }).click()
    await expect(modal).toContainText('Visita antiga')
    await expect(modal.getByRole('button', { name: 'Atualizar levantamento' })).toHaveCount(0)
    await modal.getByRole('button', { name: /mais recente/ }).click()
    await expect(modal.getByRole('button', { name: 'Atualizar levantamento' })).toBeVisible()
  })

  test('atualizar levantamento de colega cria um novo e preserva o rascunho', async ({ page }) => {
    const gravacoes = await prepararWifi(page, 'TECNICO')
    await page.addInitScript(() => localStorage.setItem('infra_wifi_rascunho_v2', '{"visita":{"escola":"RASCUNHO"},"aps":[],"semAp":[]}'))
    await page.goto('/wifi-admin')
    await page.getByRole('row', { name: /DJANIRA/ }).click()
    await page.getByRole('button', { name: 'Atualizar levantamento' }).click()
    await expect(page.getByRole('heading', { name: 'Atualizar levantamento' })).toBeVisible()
    await expect(page.locator('input[list="dl-escolas"]')).toHaveValue('E.E. DJANIRA')
    await page.getByPlaceholder('Etiqueta ou patrimônio').fill('AP-99')
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Salvar levantamento' }).click()
    await expect(page).toHaveURL(/wifi-admin/)
    expect(gravacoes).toHaveLength(1)
    expect(gravacoes[0]).toMatchObject({
      metodo: 'POST', caminho: '/wifi',
      corpo: { visita: { escola: 'E.E. DJANIRA', tecnico: 'Admin Teste', obs: 'Rack sem chave' }, aps: [{ numero: 'AP-99', status: 'ON' }], semAp: [{ sala: 'Sala 9', infra: 'PARCIAL' }] },
    })
    expect(await page.evaluate(() => localStorage.getItem('infra_wifi_rascunho_v2'))).toContain('RASCUNHO')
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
