import { test, expect, type Page } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

async function prepararIa(page: Page) {
  await simularApi(page)
  const pedidos: Array<Record<string, unknown>> = []
  await page.route(/:10000\/api\/ia\//, (route) => {
    const url = route.request().url()
    if (url.endsWith('/ia/resumo')) return route.fulfill({ json: { totalCh: 3, statusChamados: { ABERTO: 1 }, abertosPorEscola: {}, resolvidosPorTecnico: {}, tecnicoEscolas: {} } })
    if (url.endsWith('/ia/modelos')) return route.fulfill({ json: { modelos: ['glm-5.3-flash', 'glm-4', 'Beam-1.0-501B-A23B', 'llama-3'] } })
    const corpo = route.request().postDataJSON() as { messages: Array<{ role: string; content?: string }> }
    pedidos.push(corpo)
    const jaUsouTool = corpo.messages.some((m) => m.role === 'tool')
    if (!jaUsouTool) {
      return route.fulfill({ json: { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: '', tool_calls: [{ id: 'tc1', type: 'function', function: { name: 'resumo_chamados', arguments: '{"status":"ABERTO"}' } }] } }] } })
    }
    const resultado = JSON.parse(corpo.messages.find((m) => m.role === 'tool')!.content!) as { total: number }
    return route.fulfill({ json: { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: `Há **${resultado.total}** chamado(s) em aberto.` } }] } })
  })
  return pedidos
}

test.describe('chat IA', () => {
  test('pergunta, executa a ferramenta e mostra a resposta; conversa fica salva', async ({ page }) => {
    const pedidos = await prepararIa(page)
    await page.goto('/chat')
    await expect(page.getByText('Base carregada: 3 chamados, 4 equipamentos.')).toBeVisible()
    await page.fill('.composer-field input', 'quantos chamados tem em aberto')
    await page.press('.composer-field input', 'Enter')
    await expect(page.locator('.msg.user .bubble')).toHaveText('quantos chamados tem em aberto')
    await expect(page.locator('.msg.assistant .bubble')).toHaveText('Há 1 chamado(s) em aberto.')
    await expect(page.locator('.msg.assistant .bubble strong')).toHaveText('1')
    expect(pedidos).toHaveLength(2)
    expect(String((pedidos[0].messages as Array<{ content: string }>)[0].content)).toContain('TOTAL chamados: 3')

    await page.reload()
    await expect(page.getByRole('navigation', { name: 'Conversas salvas' })).toContainText('quantos chamados tem em abert')
    await expect(page.locator('.msg.assistant .bubble')).toHaveText('Há 1 chamado(s) em aberto.')
  })

  test('troca o modelo pelo painel', async ({ page }) => {
    await prepararIa(page)
    await page.goto('/chat')
    await page.getByRole('button', { name: /Modelos NIM/ }).click()
    await page.fill('.model-search', 'glm')
    await expect(page.locator('.model-item')).toHaveCount(2)
    await page.locator('.model-item', { hasText: 'glm-5.3-flash' }).click()
    await expect(page.locator('.model-atual')).toHaveText('glm-5.3-flash')
  })

  test('widget flutuante abre o chat em outras telas', async ({ page }) => {
    await prepararIa(page)
    await page.goto('/painel')
    await page.getByRole('button', { name: 'Abrir chat CaféIA' }).click()
    const painel = page.getByRole('dialog', { name: 'CaféIA' })
    await expect(painel.locator('.composer-field input')).toBeVisible()
  })
})
