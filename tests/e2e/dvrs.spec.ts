import { test, expect } from '@playwright/test'
import { simularApi } from './helpers/apiMock'

const host = (ip: string, hostname: string, tipo: 'ADM' | 'PED', faixa: string, escola: string, status: 'online' | 'offline') => ({
  ip, hostname, tipo, faixa, escola, escolaId: faixa, portas: [80], status, metodo: status === 'online' ? 'icmp' : null, latenciaMs: status === 'online' ? 12 : null,
  ttl: null, verificadoEm: Date.now(), onlineDesde: status === 'online' ? Date.now() - 3_600_000 : null, offlineDesde: status === 'offline' ? Date.now() - 7_200_000 : null,
  alternancias: 0, historico: status === 'online' ? '1111' : '1100',
})

const snapshot = {
  total: 3, online: 1, offline: 2, desconhecido: 0, caidosAgora: 1, percentualOnline: 33, latenciaMediaMs: 12, latenciaMaximaMs: 12,
  porFaixa: [
    { id: 'f1', rotulo: 'E.E. BELIZE', escolaId: 'f1', total: 2, online: 1, offline: 1, desconhecido: 0, adm: { online: 1, offline: 0 }, ped: { online: 0, offline: 1 } },
    { id: 'f2', rotulo: 'E.E. DJANIRA', escolaId: 'f2', total: 1, online: 0, offline: 1, desconhecido: 0, adm: { online: 0, offline: 1 }, ped: { online: 0, offline: 0 } },
  ],
  emAndamento: false, ultimaVarreduraEm: Date.now() - 60_000, proximaVarreduraEm: null, duracaoVarreduraMs: 4200, intervaloSegundos: 300, totalVarreduras: 9, concorrencia: 16, timeoutPingMs: 1500,
  hosts: [
    host('10.0.0.1', 'DVR-ADM-01', 'ADM', 'f1', 'E.E. BELIZE', 'online'),
    host('10.0.1.1', 'DVR-PED-01', 'PED', 'f1', 'E.E. BELIZE', 'offline'),
    host('10.0.2.1', 'DVR-ADM-02', 'ADM', 'f2', 'E.E. DJANIRA', 'offline'),
  ],
}

test('câmeras DVR mostra alerta, filtra e abre o detalhe da unidade', async ({ page }) => {
  await simularApi(page)
  await page.route(/:10000\/api\/dvr$/, (route) => route.fulfill({ json: snapshot }))
  await page.goto('/monitor-dvrs')
  await expect(page.getByText('1 unidades com todos os DVRs desligados')).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await expect(page.locator('tbody tr').first()).toContainText('Desligada')
  await page.getByRole('combobox', { name: 'Situação' }).selectOption('online')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'BELIZE: 1 de 2 ligadas' }).click()
  const modal = page.getByRole('dialog', { name: 'BELIZE — DVRs' })
  await expect(modal).toContainText('DVR-PED-01')
  await expect(modal).toContainText('desligada há 2h')
})
