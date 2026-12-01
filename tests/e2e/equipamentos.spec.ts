import { test, expect, type Page } from '@playwright/test'
import { equipamentosFixos, simularApi } from './helpers/apiMock'

function linha(page: Page, numeroSerie: string) {
  return page.locator('tbody tr', { hasText: numeroSerie })
}

function campo(page: Page, rotulo: RegExp) {
  return page.getByRole('dialog').locator('.field', { has: page.locator('label', { hasText: rotulo }) })
}

test.describe('equipamentos', () => {
  test('lista, mostra os cartões e filtra pelo chip de status', async ({ page }) => {
    await simularApi(page)
    await page.goto('/equipamentos')
    await expect(page.locator('tbody tr')).toHaveCount(equipamentosFixos.length)
    await expect(linha(page, 'SN-0002')).toHaveClass(/linha-status-quebrado/)

    await page.getByRole('button', { name: 'Quebrado (1)' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(linha(page, 'SN-0002')).toBeVisible()
    await expect(page).toHaveURL(/status=Quebrado/)
    await expect(page.getByRole('button', { name: 'Disponível (2)' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Disponíveis/ })).toContainText('2')

    await page.getByRole('button', { name: 'Todos', exact: true }).click()
    await expect(page.locator('tbody tr')).toHaveCount(equipamentosFixos.length)
  })

  test('editar envia só o campo alterado, fecha o modal e atualiza a lista', async ({ page }) => {
    const { gravacoesSce } = await simularApi(page)
    await page.goto('/equipamentos')
    await linha(page, 'SN-0001').getByRole('button', { name: /^Editar/ }).click()
    const modal = page.getByRole('dialog', { name: /Editar/ })
    await expect(modal).toBeVisible()

    await campo(page, /^Patrimônio$/).locator('input').first().fill('PAT-999')
    await modal.getByRole('button', { name: 'Salvar alterações' }).click()

    await expect(modal).toBeHidden()
    await expect(linha(page, 'SN-0001')).toContainText('PAT-999')
    expect(gravacoesSce).toContainEqual({ caminho: '/update-equipamento', corpo: { id: 'e1', patrimonio: 'PAT-999' } })
  })

  test('técnico vê a lista atualizada depois de salvar, sem esperar o cache', async ({ page }) => {
    await simularApi(page, { nivel: 'TECNICO' })
    await page.goto('/equipamentos')
    await expect(linha(page, 'SN-0004')).toContainText('PAT-004')
    await linha(page, 'SN-0004').getByRole('button', { name: /^Editar/ }).click()
    const modal = page.getByRole('dialog', { name: /Editar/ })
    await campo(page, /^Patrimônio$/).locator('input').first().fill('PAT-444')
    await modal.getByRole('button', { name: 'Salvar alterações' }).click()

    await expect(modal).toBeHidden()
    await expect(linha(page, 'SN-0004')).toContainText('PAT-444')
  })

  test('perguntas extras voltam preenchidas na edição', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('equipamento-modal-campos', JSON.stringify([
        { chave: 'extra:sala', rotulo: 'Sala', ajuda: '', tipo: 'texto', obrigatorio: false, ativo: true, ordem: 17, perfis: [], personalizada: true },
      ]))
    })
    await simularApi(page)
    await page.goto('/equipamentos')
    await linha(page, 'SN-0001').getByRole('button', { name: /^Editar/ }).click()

    await expect(campo(page, /^Sala/).locator('input')).toHaveValue('Sala 12')
    await expect(campo(page, /^Observações$/).locator('textarea')).toHaveValue('Fica na sala dos professores')
  })

  test('registrar manutenção grava e fecha o modal', async ({ page }) => {
    const { gravacoesSce } = await simularApi(page)
    await page.goto('/equipamentos')
    await linha(page, 'SN-0003').getByRole('button', { name: /^Manutenção de/ }).click()
    const modal = page.getByRole('dialog', { name: /Manutenção —/ })
    await expect(modal).toBeVisible()

    await modal.getByRole('button', { name: 'Registrar manutenção' }).click()
    await expect(modal.getByRole('alert')).toHaveText('Descreva o que foi feito.')

    await modal.locator('textarea').fill('Troca da bateria')
    await modal.getByRole('button', { name: 'Registrar manutenção' }).click()

    await expect(modal).toBeHidden()
    expect(gravacoesSce).toContainEqual({ caminho: '/registrar-manutencao', corpo: { equipamentoId: 'e3', descricao: 'Troca da bateria', status: 'Pendente' } })
  })

  test('cancelar fecha o modal de cadastro e permite abrir de novo', async ({ page }) => {
    await simularApi(page)
    await page.goto('/equipamentos')
    const abrir = page.getByRole('button', { name: 'Adicionar equipamento' })
    const modal = page.getByRole('dialog', { name: 'Adicionar equipamento' })
    for (let i = 0; i < 2; i++) {
      await abrir.click()
      await expect(modal).toBeVisible()
      await modal.getByRole('button', { name: 'Cancelar' }).click()
      await expect(modal).toBeHidden()
    }
    await abrir.click()
    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()
  })
})
