import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const minutosAtras = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

test('atividades recentes juntam chamados e equipamentos em ordem e filtram por origem', async ({ page }) => {
  await simularApi(page)
  let auditoria = [
    { id: 1, data: minutosAtras(10), usuario: 'fabio.silva@educacao.sp.gov.br', acao: 'registrarManutencao', detalhes: { id: 'e2', status: 'Em reparo' } },
    { id: 2, data: minutosAtras(15), usuario: 'admin@educacao.sp.gov.br', acao: 'login', detalhes: {} },
    { id: 3, data: minutosAtras(60 * 24 * 10), usuario: 'antigo@educacao.sp.gov.br', acao: 'createEquipamento', detalhes: { unidade: 'E.E. VELHA' } },
  ]
  await page.route(/:3000\/api\/auditoria/, (route) => route.fulfill({ json: { success: true, data: auditoria, error: null } }))
  await page.clock.install()
  await page.goto('/painel')

  const bloco = page.getByRole('region', { name: 'Atividades recentes' })
  const itens = bloco.getByRole('listitem')
  await expect(itens.first()).toContainText('Fabio Silva registrou uma manutenção')
  await expect(bloco).toContainText('Admin Teste assumiu um chamado')
  await expect(bloco).toContainText('Chamado urgente na E.E. BELIZE')
  await expect(bloco).toContainText('Novo chamado na E.E. DJANIRA')
  await expect(bloco).not.toContainText('login')
  await expect(bloco).not.toContainText('E.E. VELHA')
  await expect(itens).toHaveCount(5)

  await bloco.getByRole('radio', { name: 'Equipamentos' }).click()
  await expect(itens).toHaveCount(1)
  await bloco.getByRole('radio', { name: 'Chamados' }).click()
  await expect(itens).toHaveCount(4)
  await itens.first().getByRole('link').click()
  await page.waitForURL('**/chamados')

  await page.goto('/painel')
  await expect(page.getByRole('region', { name: 'Atividades recentes' }).getByRole('listitem')).toHaveCount(5)
  auditoria = [{ id: 9, data: minutosAtras(0), usuario: 'gil@educacao.sp.gov.br', acao: 'registrarEmprestimo', detalhes: { ids: ['e1', 'e4'] } }, ...auditoria]
  await page.clock.fastForward('05:00')
  await expect(page.getByRole('region', { name: 'Atividades recentes' }).getByRole('listitem').first()).toContainText('Gil registrou um empréstimo', { timeout: 10000 })
  await expect(page.getByRole('region', { name: 'Atividades recentes' })).toContainText('2 itens')
})

test('gestor de escola vê só os chamados, sem o filtro de equipamentos', async ({ page }) => {
  await simularApi(page, { nivel: 'GESTOR' })
  await page.goto('/painel')
  const bloco = page.getByRole('region', { name: 'Atividades recentes' })
  await expect(bloco).toContainText('Chamado urgente na E.E. BELIZE')
  await expect(bloco.getByRole('radio', { name: 'Equipamentos' })).toHaveCount(0)
})
