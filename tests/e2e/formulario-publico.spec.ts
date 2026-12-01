import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const pergunta = (p: Record<string, unknown>) => ({
  categoriaId: 'cat', ajuda: null, obrigatoria: true, ativa: true, condicoes: [], dependeDePerguntaId: null, dependeDeOpcao: null, opcoes: [], ...p,
})

const formulario = [
  {
    id: 'rede', chave: 'rede', nome: 'Rede e internet', descricao: 'Queda ou lentidão', cor: '#0ea5e9', ordem: 1, ativa: true,
    perguntas: [
      pergunta({ id: 'r1', rotulo: 'Qual o problema?', tipo: 'OPCOES', ordem: 1, opcoes: [
        { rotulo: 'Sem internet' },
        { rotulo: 'Wi-Fi da secretaria', alerta: { tipo: 'aviso', texto: 'Este caso é tratado pela Prodesp.', encerra: true } },
      ] }),
      pergunta({ id: 'r2', rotulo: 'Em qual sala?', tipo: 'TEXTO', ordem: 2, condicoes: [{ perguntaId: 'r1', opcao: 'Sem internet' }] }),
    ],
  },
  {
    id: 'sistemas', chave: 'sistemas', nome: 'Sistemas', descricao: null, cor: null, ordem: 2, ativa: true,
    perguntas: [pergunta({ id: 'seed-perg-sist-1', rotulo: 'Qual sistema?', tipo: 'OPCOES', ordem: 1, opcoes: [{ rotulo: 'PortalNet' }, { rotulo: 'SED' }] })],
  },
]

async function prepararFormulario(page: Page) {
  await simularApi(page, { logado: false })
  const enviados: Record<string, unknown>[] = []
  await page.route(/:10000\/api\/(formulario\/publico|chamados)$/, (route) => {
    const req = route.request()
    if (req.url().endsWith('/formulario/publico')) return route.fulfill({ json: { data: formulario } })
    if (req.method() === 'POST') {
      enviados.push(req.postDataJSON())
      return route.fulfill({ status: 201, json: { id: 'novo', protocolo: 'CH-20261201-0042' } })
    }
    return route.fallback()
  })
  return enviados
}

test.describe('formulário público de abertura', () => {
  test('percorre perguntas com condição e alerta, identifica e envia', async ({ page }) => {
    const enviados = await prepararFormulario(page)
    await page.goto('/chamado/novo')
    await expect(page.getByRole('heading', { name: 'Como podemos ajudar?' })).toBeVisible()
    await expect(page.locator('.leg-topo')).toContainText('SETEC — Unidade Regional de Ensino Leste 3')

    await page.getByRole('button', { name: /Rede e internet/ }).click()
    await page.getByRole('radio', { name: 'Wi-Fi da secretaria' }).click()
    await expect(page.locator('.alerta')).toContainText('Prodesp')
    await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCount(0)

    await page.getByRole('radio', { name: 'Sem internet' }).click()
    await expect(page.locator('.alerta')).toHaveCount(0)
    await page.getByRole('textbox', { name: 'Em qual sala?' }).fill('Sala 7')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('heading', { name: 'Identificação' })).toBeVisible()
    await expect(page.locator('.resumo-pills')).toContainText('Sem internet')
    await page.getByRole('button', { name: 'Enviar chamado' }).click()
    await expect(page.getByText('Informe o nome completo.')).toBeVisible()
    await expect(page.getByText('Selecione a urgência.')).toBeVisible()

    await page.fill('#f-nome', 'Maria Souza')
    await page.selectOption('#f-cargo', 'Diretor')
    await page.fill('#f-email', 'maria@educacao.sp.gov.br')
    await page.selectOption('#f-escola', 'E.E. BELIZE')
    await page.getByRole('radio', { name: /Alta/ }).click()
    await page.getByRole('button', { name: 'Enviar chamado' }).click()

    await expect(page.getByRole('heading', { name: 'Chamado registrado!' })).toBeVisible()
    await expect(page.locator('.protocolo-chip')).toHaveText('CH-20261201-0042')
    expect(enviados).toHaveLength(1)
    expect(enviados[0]).toMatchObject({
      unidade: 'E.E. BELIZE', solicitante: 'Maria Souza', funcao: 'Diretor', tipo: 'Rede e internet - Sem internet', categoriaChave: 'rede',
      descricao: '[Qual o problema?] Sem internet\n[Em qual sala?] Sala 7', urgencia: 'Alta', email: 'maria@educacao.sp.gov.br',
    })
    await expect(page.getByRole('link', { name: 'Acompanhar chamado' })).toHaveAttribute('href', /protocolo=CH-20261201-0042&email=maria/)
  })

  test('link direto abre a categoria com a resposta marcada', async ({ page }) => {
    await prepararFormulario(page)
    await page.goto('/chamado/novo?categoria=sistemas&respostaSeed=seed-perg-sist-1&resposta=PortalNet')
    await expect(page.getByRole('heading', { level: 1, name: 'Sistemas' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'PortalNet' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible()
  })

  test('acompanhar chamado exige protocolo e e-mail válido', async ({ page }) => {
    await prepararFormulario(page)
    await page.goto('/chamado/novo')
    const consultar = page.getByRole('button', { name: 'Consultar' })
    await expect(consultar).toBeDisabled()
    await page.fill('#busca-protocolo', 'CH-1')
    await page.fill('#busca-email', 'a@b')
    await consultar.click()
    await expect(page.locator('.busca-erro')).toHaveText('Informe um e-mail válido (ex.: nome@educacao.sp.gov.br).')
    await page.fill('#busca-email', 'a@b.com')
    await consultar.click()
    await expect(page).toHaveURL(/\/consulta\?protocolo=CH-1&email=a%40b\.com/)
  })
})
