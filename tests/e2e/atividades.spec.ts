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
  await expect(bloco).not.toContainText('Ao vivo')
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
  await expect(itens.first().getByRole('link')).toHaveAttribute('href', '/chamados?chamado=c1')
  await itens.first().getByRole('link').click()
  await expect(page.getByRole('dialog', { name: /Chamado #CH-TESTE-0001/ })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto('/painel')
  const manutencao = page.getByRole('region', { name: 'Atividades recentes' }).getByRole('link', { name: /Fabio Silva registrou uma manutenção/ })
  await expect(manutencao).toHaveAttribute('href', '/equipamentos?equipamento=e2')
  await manutencao.click()
  await expect(page.getByRole('dialog', { name: 'Duo C464C — E.E. BELIZE' })).toBeVisible()
  await expect(page).toHaveURL(/\/equipamentos$/)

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

test('painel mostra os indicadores de novo ao voltar de outra tela', async ({ page }) => {
  await simularApi(page)
  await page.goto('/painel')
  const opacidade = () => page.getByText('No inventário').evaluate((el) => {
    let menor = 1
    for (let n: HTMLElement | null = el as HTMLElement; n; n = n.parentElement) menor = Math.min(menor, Number(getComputedStyle(n).opacity))
    return menor
  })
  await expect.poll(opacidade).toBe(1)
  await page.getByRole('button', { name: 'Abrir menu de navegação' }).last().click()
  await page.getByRole('complementary').getByRole('link', { name: /^Chamados/ }).click()
  await page.waitForURL('**/chamados')
  await page.getByRole('button', { name: 'Abrir menu de navegação' }).last().click()
  await page.getByRole('complementary').getByRole('link', { name: 'Painel', exact: true }).click()
  await page.waitForURL('**/painel')
  await expect.poll(opacidade, { timeout: 5000 }).toBe(1)
  await expect.poll(() => page.getByRole('region', { name: 'Atividades recentes' }).evaluate((el) => getComputedStyle(el.parentElement!).opacity)).toBe('1')
})

test('auditoria no formato real: detalhes em texto, sem id e e-mail funcional vira nome', async ({ page }) => {
  await simularApi(page)
  await page.route(/:3000\/api\/auditoria/, (route) => route.fulfill({ json: { success: true, error: null, data: [
    { data: minutosAtras(3), usuario: 'e922146a@educacao.sp.gov.br', acao: 'createEquipamento', detalhes: JSON.stringify({ id: 'e3', unidade: 'E.E. DJANIRA' }) },
    { data: minutosAtras(4), usuario: 'e003256a@educacao.sp.gov.br', acao: 'updateEquipamento', detalhes: JSON.stringify({ id: 'e1', campos: ['status'] }) },
  ] } }))
  await page.route(/:10000\/api\/usuarios\?/, (route) => {
    const busca = new URL(route.request().url()).searchParams.get('search')
    const data = busca === 'e922146a@educacao.sp.gov.br' ? [{ id: 'u9', email: busca, nome: 'Carol Mendes Souza', nivel: 'TECNICO' }] : []
    return route.fulfill({ json: { data, meta: { total: data.length, page: 1, limit: 20, totalPages: 1 } } })
  })
  await page.goto('/painel')
  const bloco = page.getByRole('region', { name: 'Atividades recentes' })
  await bloco.getByRole('radio', { name: 'Equipamentos' }).click()
  const cadastro = bloco.getByRole('link', { name: /Carol Souza cadastrou um equipamento/ })
  await expect(cadastro).toContainText('E.E. DJANIRA')
  await expect(cadastro).toHaveAttribute('href', '/equipamentos?equipamento=e3')
  await expect(bloco.getByRole('link', { name: /E003256a alterou um equipamento/ })).toHaveAttribute('href', '/equipamentos?equipamento=e1')
  await cadastro.click()
  await expect(page.getByRole('dialog', { name: 'M10 — E.E. DJANIRA' })).toBeVisible()
})
