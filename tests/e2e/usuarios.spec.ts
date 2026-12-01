import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const usuarios = [
  { id: 'u1', nome: 'Ana Gestora', email: 'ana@educacao.sp.gov.br', nivel: 'GESTOR', filial: 'E.E. BELIZE', status: 'ATIVO', primeiroLogin: false, escopoTipos: [], rotasPermitidas: [] },
  { id: 'u2', nome: 'Bruno Técnico', email: 'bruno@educacao.sp.gov.br', nivel: 'TECNICO', filial: 'E.E. BELIZE, E.E. DJANIRA', status: 'ATIVO', primeiroLogin: true, escopoTipos: ['rede::Sem internet'], rotasPermitidas: [] },
  { id: 'u3', nome: 'Carla Visual', email: 'carla@educacao.sp.gov.br', nivel: 'VISUALIZADOR', filial: 'E.E. BELIZE', status: 'INATIVO', primeiroLogin: true, escopoTipos: [], rotasPermitidas: [] },
]

const formulario = [
  { id: 'rede', chave: 'rede', nome: 'Rede', descricao: null, cor: null, ordem: 1, ativa: true, perguntas: [
    { id: 'r1', categoriaId: 'rede', rotulo: 'Problema', ajuda: null, tipo: 'OPCOES', obrigatoria: true, ordem: 1, ativa: true, condicoes: [], dependeDePerguntaId: null, dependeDeOpcao: null, opcoes: [{ rotulo: 'Sem internet' }, { rotulo: 'Lenta' }] },
  ] },
]

async function prepararUsuarios(page: Page, nivel = 'ADMIN') {
  await simularApi(page, { nivel })
  const gravacoes: Array<{ metodo: string; caminho: string; corpo: unknown }> = []
  await page.route(/:10000\/api\/(usuarios|auth\/admin|formulario\/publico)/, (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const caminho = url.pathname.replace(/^\/api/, '')
    if (caminho === '/formulario/publico') return route.fulfill({ json: { data: formulario } })
    if (req.method() === 'GET' && caminho === '/usuarios') {
      const nivelFiltro = url.searchParams.get('nivel')
      const statusFiltro = url.searchParams.get('status')
      const lista = usuarios.filter((u) => (!nivelFiltro || u.nivel === nivelFiltro) && (!statusFiltro || u.status === statusFiltro))
      return route.fulfill({ json: { data: lista, meta: { total: lista.length, page: 1, limit: 10 } } })
    }
    gravacoes.push({ metodo: req.method(), caminho, corpo: req.postDataJSON() })
    if (caminho === '/usuarios' && req.method() === 'POST') return route.fulfill({ json: { ...(req.postDataJSON() as object), id: 'novo', codigoPrimeiroAcesso: 'ABC-123' } })
    if (caminho.endsWith('gerar-senha-provisoria')) return route.fulfill({ json: { senha: 'Prov-9876' } })
    if (caminho.endsWith('gerar-codigo-primeiro-acesso')) return route.fulfill({ json: { codigo: 'XYZ-777' } })
    return route.fulfill({ json: {} })
  })
  return gravacoes
}

test.describe('usuários', () => {
  test('lista, filtra por perfil e mostra unidades do técnico', async ({ page }) => {
    await prepararUsuarios(page)
    await page.goto('/usuarios')
    await expect(page.locator('tbody tr')).toHaveCount(3)
    const tecnico = page.locator('tbody tr', { hasText: 'Bruno Técnico' })
    await expect(tecnico).toContainText('E.E. DJANIRA')
    await expect(tecnico).toContainText('1 tipo')
    await page.getByRole('combobox', { name: 'Perfil' }).selectOption('GESTOR')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await page.getByRole('button', { name: 'Limpar' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('cria técnico com duas unidades, escopo e telas, e mostra o código', async ({ page }) => {
    const gravacoes = await prepararUsuarios(page)
    await page.goto('/usuarios')
    await page.getByRole('button', { name: 'Novo usuário' }).click()
    const modal = page.getByRole('dialog', { name: 'Novo usuário' })
    await modal.locator('#u-nome').fill('Diego Novo')
    await modal.locator('#u-email').fill('Diego@Educacao.sp.gov.br')
    await modal.locator('#u-perfil').selectOption('TECNICO')
    const criar = modal.getByRole('button', { name: 'Criar usuário' })
    await expect(criar).toBeDisabled()
    await modal.getByRole('combobox', { name: 'Unidade 1' }).selectOption('E.E. BELIZE')
    await modal.getByRole('button', { name: 'Adicionar mais uma unidade' }).click()
    await modal.getByRole('combobox', { name: 'Unidade 2' }).selectOption('E.E. DJANIRA')
    await modal.getByLabel('Lenta').check()
    await expect(modal).toContainText('Restrito a 1 tipo.')
    await modal.getByLabel('Chamados', { exact: true }).check()
    await criar.click()

    const credencial = page.getByRole('dialog', { name: 'Código de primeiro acesso' })
    await expect(credencial).toContainText('ABC-123')
    expect(gravacoes).toContainEqual({ metodo: 'POST', caminho: '/usuarios', corpo: {
      email: 'diego@educacao.sp.gov.br', nome: 'Diego Novo', nivel: 'TECNICO', filial: 'E.E. BELIZE, E.E. DJANIRA', escopoTipos: ['rede::Lenta'], rotasPermitidas: ['chamados'],
    } })
  })

  test('senha provisória só para quem já tem senha', async ({ page }) => {
    await prepararUsuarios(page)
    await page.goto('/usuarios')
    await expect(page.getByRole('button', { name: 'Gerar senha provisória para Bruno Técnico' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Gerar senha provisória para Ana Gestora' }).click()
    await expect(page.getByRole('dialog', { name: 'Senha provisória' })).toContainText('Prov-9876')
  })

  test('gestor vê a cota e só edita visualizador', async ({ page }) => {
    await prepararUsuarios(page, 'GESTOR')
    await page.goto('/usuarios')
    await expect(page.getByRole('status')).toContainText('Em uso: 1 de 2')
    await expect(page.getByRole('button', { name: 'Editar Ana Gestora' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Editar Carla Visual' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Unidade' })).toHaveCount(0)
  })
})
