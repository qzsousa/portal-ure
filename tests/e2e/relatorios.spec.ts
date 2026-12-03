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

test('técnico não vê o Painel no menu nem a tabela de técnicos, que o SCE nega para ele', async ({ page }) => {
  await simularApi(page, { nivel: 'TECNICO' })
  let pediuTecnicos = false
  await page.route(/:3000\/api\/relatorio-tecnicos/, (route) => { pediuTecnicos = true; return route.fulfill({ status: 403, json: { success: false, error: 'Acesso negado' } }) })
  await page.goto('/relatorios')
  await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Técnicos × equipamentos arrumados' })).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(pediuTecnicos).toBe(false)
  await expect(page.locator('aside nav a[href="/painel"]')).toHaveCount(0)
  await expect(page.locator('aside nav a[href="/chamados"]')).toHaveCount(1)
  await expect(page.locator('nav[aria-label="Atalhos rápidos"] a[href="/painel"]')).toHaveCount(0)
})
