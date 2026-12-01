import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('elogios e avaliações mostra KPIs, filtra avaliações por nota e feedbacks por tipo', async ({ page }) => {
  await simularApi(page)
  const filtros: string[] = []
  await page.route(/:10000\/api\/feedback(\/avaliacoes)?(\?|$)/, (route) => {
    const url = new URL(route.request().url())
    filtros.push(url.pathname + url.search)
    if (url.pathname.endsWith('/avaliacoes')) {
      const nota = url.searchParams.get('nota')
      const todas = [
        { id: 'a1', nota: 5, comentario: 'Atendimento excelente', criadoEm: '2026-11-20T10:00:00Z', protocolo: 'CH-1', unidade: 'E.E. BELIZE', solicitante: 'Maria', tipo: 'Rede', tecnico: 'Fabio' },
        { id: 'a2', nota: 2, comentario: 'Demorou', criadoEm: '2026-11-21T10:00:00Z', protocolo: 'CH-2', unidade: 'E.E. DJANIRA', solicitante: 'João', tipo: 'Sistemas', tecnico: null },
      ]
      const data = nota ? todas.filter((a) => String(a.nota) === nota) : todas
      return route.fulfill({ json: { data, meta: { total: data.length, page: 1, limit: 10 } } })
    }
    const tipo = url.searchParams.get('tipo')
    const todos = [
      { id: 'f1', tipo: 'ELOGIO', nome: 'Ana', unidade: 'E.E. BELIZE', mensagem: 'Parabéns à equipe', criadoEm: '2026-11-10T10:00:00Z' },
      { id: 'f2', tipo: 'SUGESTAO', nome: null, unidade: null, mensagem: 'Mais horários', criadoEm: '2026-11-11T10:00:00Z' },
    ]
    const data = tipo ? todos.filter((f) => f.tipo === tipo) : todos
    return route.fulfill({ json: { data, meta: { total: data.length, page: 1, limit: 10 } } })
  })
  await page.goto('/feedback')
  await expect(page.getByText('4.6/5')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Atendimento excelente' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Filtrar por nota' }).selectOption('2')
  await expect(page.getByRole('cell', { name: 'Atendimento excelente' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Demorou' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Filtrar por tipo' }).selectOption('SUGESTAO')
  await expect(page.getByRole('cell', { name: 'Parabéns à equipe' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'Mais horários' })).toBeVisible()
  expect(filtros.some((f) => f.includes('somenteComentarios=true'))).toBe(true)
})
