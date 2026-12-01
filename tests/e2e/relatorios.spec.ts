import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

test('relatório de chamados em aberto baixa CSV com protocolo na primeira coluna', async ({ page }) => {
  await simularApi(page)
  await page.route(/:3000\/api\/relatorio-tecnicos/, (route) => route.fulfill({ json: { success: true, data: [{ email: 'f@x', nome: 'Fabio', total: 12, ultima: '28/11/2026' }], error: null } }))
  await page.goto('/relatorios')
  await expect(page.getByRole('cell', { name: 'Fabio' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Gerar Chamados em Aberto' }).click()
  const arquivo = await download
  const caminho = await arquivo.path()
  const fs = await import('node:fs/promises')
  const linhas = (await fs.readFile(caminho!, 'utf-8')).replace(/^﻿/, '').split('\r\n')
  expect(linhas[0]).toBe('protocolo;data;unidade;tipo;descricao;urgencia;status;responsavel')
  expect(linhas).toHaveLength(3)
  expect(linhas[1].startsWith('CH-TESTE-0001;')).toBe(true)
  expect(linhas[1].split(';')[2]).toBe('E.E. BELIZE')
})
