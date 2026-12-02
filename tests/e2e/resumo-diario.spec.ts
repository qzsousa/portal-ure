import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const resposta = (conteudo: string) => ({ json: { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: conteudo } }] } })

test('resumo do dia gera pela IA, descarta números inventados e guarda o resultado do dia', async ({ page }) => {
  await simularApi(page)
  const pedidos: Array<{ messages: Array<{ role: string; content: string }>; tool_choice?: string }> = []
  await page.route(/:10000\/api\/ia\/chat/, (route) => {
    pedidos.push(route.request().postDataJSON())
    const resumo = {
      manchete: 'Chamados urgentes pedem atenção hoje',
      itens: [
        { nivel: 'critico', titulo: 'Chamado urgente na E.E. BELIZE', detalhe: 'Sem atualização há dias.', rota: '/chamados' },
        { nivel: 'atencao', titulo: '999 escolas sem internet', detalhe: 'Número que não existe nos sinais.', rota: '/links-internet' },
        { nivel: 'positivo', titulo: 'Inventário em dia', detalhe: 'Nenhum equipamento extraviado.', rota: '/rota-falsa' },
      ],
    }
    return route.fulfill(resposta('```json\n' + JSON.stringify(resumo) + '\n```'))
  })
  await page.goto('/painel')
  const card = page.getByRole('region', { name: 'Chamados urgentes pedem atenção hoje' })
  await expect(card).toBeVisible()
  await expect(card.getByRole('link', { name: /Chamado urgente na E.E. BELIZE/ })).toHaveAttribute('href', '/chamados')
  await expect(card).toContainText('Inventário em dia')
  await expect(card.getByRole('link', { name: /Inventário em dia/ })).toHaveCount(0)
  await expect(card).not.toContainText('999 escolas')
  expect(pedidos).toHaveLength(1)
  expect(pedidos[0].tool_choice).toBe('none')
  expect(pedidos[0].messages[1].content).toContain('chamadosEmAbertoAgora')

  await page.reload()
  await expect(page.getByRole('region', { name: 'Chamados urgentes pedem atenção hoje' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(pedidos).toHaveLength(1)

  await page.getByRole('button', { name: 'Gerar de novo' }).click()
  await expect.poll(() => pedidos.length).toBe(2)
})

test('resumo do dia mostra erro e permite tentar de novo quando a IA falha', async ({ page }) => {
  await simularApi(page)
  let falhar = true
  await page.route(/:10000\/api\/ia\/chat/, (route) => (falhar ? route.fulfill({ status: 429, json: { message: '429 Too Many Requests' } }) : route.fulfill(resposta('{"manchete":"Tudo certo","itens":[{"nivel":"positivo","titulo":"Sem pendências","detalhe":"Nada urgente."}]}'))))
  await page.goto('/painel')
  const card = page.locator('section[aria-labelledby="resumo-dia-titulo"]')
  await expect(card.getByRole('alert')).toContainText('Limite de requisições da IA atingido')
  falhar = false
  await card.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(card.getByRole('heading', { name: 'Tudo certo' })).toBeVisible()
  await expect(card).toContainText('Sem pendências')
})

test('resumo do dia aparece só para o administrador', async ({ page }) => {
  await simularApi(page, { nivel: 'GESTOR' })
  await page.goto('/painel')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('section[aria-labelledby="resumo-dia-titulo"]')).toHaveCount(0)
})
