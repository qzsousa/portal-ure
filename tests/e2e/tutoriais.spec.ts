import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const categoria = { id: 'k1', nome: 'E-mail', descricao: null, cor: '#0ea5e9', totalTutoriais: 1 }
const tutorial = {
  id: 't1', titulo: 'Resetar senha do e-mail', subtitulo: 'Passo a passo', conteudo: 'Passo 1\nPasso 2', categoriaId: 'k1',
  categoria: { id: 'k1', nome: 'E-mail', cor: '#0ea5e9' }, criadoPor: 'Admin Teste', visualizacoes: 7, createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T10:00:00Z',
  anexos: [{ id: 'a1', nome: 'guia.pdf', tipo: 'application/pdf', url: 'https://exemplo/guia.pdf' }],
}

async function prepararTutoriais(page: Page) {
  await simularApi(page)
  const gravacoes: Array<{ metodo: string; caminho: string; corpo: unknown }> = []
  await page.route(/:10000\/api\/tutoriais/, (route) => {
    const req = route.request()
    const caminho = new URL(req.url()).pathname.replace(/^\/api/, '')
    if (req.method() === 'GET') {
      if (caminho === '/tutoriais') return route.fulfill({ json: { data: [tutorial], meta: { total: 1, page: 1, limit: 12 } } })
      if (caminho === '/tutoriais/categorias') return route.fulfill({ json: { data: [categoria] } })
      if (caminho.endsWith('/curtidas')) return route.fulfill({ json: { curtido: false, total: 2 } })
      if (caminho.endsWith('/comentarios')) return route.fulfill({ json: { data: [{ id: 'c1', autorNome: 'Maria', texto: 'Ajudou!', parentId: null, createdAt: '2026-11-02T10:00:00Z', updatedAt: '', curtidasCount: 0, curtidoPorMim: false, respostas: [] }] } })
      if (caminho.startsWith('/tutoriais/publico/')) return route.fulfill({ json: tutorial })
      return route.fulfill({ json: tutorial })
    }
    gravacoes.push({ metodo: req.method(), caminho, corpo: req.postDataJSON() })
    if (caminho.endsWith('/curtir')) return route.fulfill({ json: { curtido: true, total: 3 } })
    if (caminho.endsWith('/comentarios')) {
      const corpo = req.postDataJSON() as { texto: string; parentId: string | null }
      return route.fulfill({ json: { id: 'c2', autorNome: 'Admin Teste', texto: corpo.texto, parentId: corpo.parentId, createdAt: '2026-12-01T10:00:00Z', updatedAt: '', curtidasCount: 0, curtidoPorMim: false, respostas: [] } })
    }
    return route.fulfill({ json: tutorial })
  })
  return gravacoes
}

test.describe('tutoriais', () => {
  test('lista, abre o detalhe, curte e responde comentário', async ({ page }) => {
    const gravacoes = await prepararTutoriais(page)
    await page.goto('/tutoriais')
    await expect(page.getByRole('button', { name: 'E-mail (1)' })).toBeVisible()
    await page.getByRole('link', { name: /Resetar senha do e-mail/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Resetar senha do e-mail' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'guia.pdf' })).toBeVisible()
    await page.getByRole('button', { name: 'Curtir tutorial (2)' }).click()
    await expect(page.getByRole('button', { name: 'Curtir tutorial (3)' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Responder' }).click()
    await page.getByRole('textbox', { name: 'Resposta a Maria' }).fill('Que bom!')
    await page.getByRole('button', { name: 'Responder' }).last().click()
    await expect(page.getByText('Que bom!')).toBeVisible()
    expect(gravacoes.find((g) => g.caminho === '/tutoriais/t1/comentarios')?.corpo).toEqual({ texto: 'Que bom!', parentId: 'c1' })
  })

  test('cria tutorial com validação', async ({ page }) => {
    const gravacoes = await prepararTutoriais(page)
    await page.goto('/tutoriais')
    await page.getByRole('button', { name: 'Novo tutorial' }).click()
    const modal = page.getByRole('dialog', { name: 'Novo tutorial' })
    await modal.getByRole('button', { name: 'Publicar tutorial' }).click()
    await expect(modal.getByRole('alert')).toHaveText('Informe o título do tutorial.')
    await modal.locator('#tut-titulo').fill('Configurar impressora')
    await modal.locator('#tut-categoria').selectOption('k1')
    await modal.locator('#tut-conteudo').fill('Abra o painel\nAdicione a impressora')
    await modal.getByRole('button', { name: 'Publicar tutorial' }).click()
    await expect(modal).toBeHidden()
    expect(gravacoes.find((g) => g.metodo === 'POST' && g.caminho === '/tutoriais')?.corpo).toEqual({ titulo: 'Configurar impressora', conteudo: 'Abra o painel\nAdicione a impressora', categoriaId: 'k1' })
  })

  test('página pública abre sem login', async ({ page }) => {
    await prepararTutoriais(page)
    await page.goto('/tutorial/t1')
    await expect(page.getByRole('heading', { level: 1, name: 'Resetar senha do e-mail' })).toBeVisible()
    await expect(page.getByText('7 visualizações')).toBeVisible()
  })
})
