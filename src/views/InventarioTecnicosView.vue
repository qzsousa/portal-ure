<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CheckCircle2, CircleDashed, ClipboardList, House, MapPin, Search, Wrench } from '@lucide/vue'
import { useRoute } from 'vue-router'
import StatCard from '@/components/ui/StatCard.vue'
import {
  lancarInventario,
  listarInventarioMapa,
  type InventarioMapa,
  type InventarioStatus,
} from '@/api/escolas'
import { listarUsuarios } from '@/api/usuarios'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { casarNomeEscola } from '@/utils/escola'

type Grupo = 'realizado' | 'atendimento' | 'nao'

const GRUPO: Record<InventarioStatus, Grupo> = {
  CONCLUIDO: 'realizado',
  EM_ANDAMENTO: 'atendimento',
  NAO_REALIZADO: 'nao',
  NAO_INFORMADO: 'nao',
}

const ROTULO_GRUPO: Record<Grupo, string> = {
  realizado: 'Realizado',
  atendimento: 'Em atendimento',
  nao: 'Não realizado',
}

const COR_GRUPO: Record<Grupo, string> = {
  realizado: '#16a34a',
  atendimento: '#2563eb',
  nao: '#dc2626',
}

const OPCOES_STATUS: { valor: InventarioStatus; rotulo: string }[] = [
  { valor: 'NAO_REALIZADO', rotulo: 'Não realizado' },
  { valor: 'EM_ANDAMENTO', rotulo: 'Em atendimento' },
  { valor: 'CONCLUIDO', rotulo: 'Realizado' },
]

const auth = useAuthStore()
const route = useRoute()
const ui = useUiStore()

const estado = reactive({
  loading: true,
  erro: '',
  items: [] as InventarioMapa[],
})

const busca = ref('')
const filtroGrupo = ref<'' | Grupo>('')

function hoje(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

const form = reactive({
  escolaId: '',
  tecnico: '',
  chamadoProtocolo: '',
  realizadoEm: hoje(),
  status: 'CONCLUIDO' as InventarioStatus,
})
const salvando = ref(false)

const grupoDe = (i: InventarioMapa): Grupo => GRUPO[i.status] ?? 'nao'

const totais = computed(() => {
  const t = { realizado: 0, atendimento: 0, nao: 0 }
  for (const i of estado.items) t[grupoDe(i)]++
  return t
})

const filtradas = computed(() => {
  const q = busca.value.trim().toLowerCase()
  return estado.items.filter((i) => {
    if (filtroGrupo.value && grupoDe(i) !== filtroGrupo.value) return false
    if (!q) return true
    return [i.escola, i.tecnico, i.tecnicoEscola, i.chamadoProtocolo].some((v) => (v || '').toLowerCase().includes(q))
  })
})

const tecnicosAtivos = ref<string[]>([])

const tecnicosSugeridos = computed(() => {
  const nomes = new Set<string>()
  for (const n of tecnicosAtivos.value) if (n.trim()) nomes.add(n.trim())
  for (const i of estado.items) if (i.tecnico?.trim()) nomes.add(i.tecnico.trim())
  const lista = [...nomes]
  const chave = (n: string) => n.toLocaleLowerCase('pt-BR')
  return lista
    .filter((n) => {
      if (/\s/.test(n)) return true
      const curto = chave(n)
      return !lista.some((outro) => outro !== n && /\s/.test(outro) && chave(outro).split(/\s+/)[0]!.startsWith(curto))
    })
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
})

const editandoItem = computed(() => estado.items.find((i) => i.escolaId === form.escolaId))
const editando = computed(() => !!editandoItem.value && temLancamento(editandoItem.value))

function temLancamento(i: InventarioMapa): boolean {
  return i.status === 'CONCLUIDO' || i.status === 'EM_ANDAMENTO' || !!i.tecnico
}

const semCoordenada = computed(() => estado.items.filter((i) => i.latitude == null || i.longitude == null).length)

function fmtData(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function linkGoogleMaps(i: InventarioMapa): string {
  return `https://www.google.com/maps/search/?api=1&query=${i.latitude},${i.longitude}`
}

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function selecionarEscola(i: InventarioMapa) {
  form.escolaId = i.escolaId
  form.tecnico = i.tecnico || auth.user?.nome || ''
  form.chamadoProtocolo = i.chamadoProtocolo || ''
  form.realizadoEm = i.realizadoEm ? i.realizadoEm.slice(0, 10) : hoje()
  form.status = temLancamento(i) && i.status !== 'NAO_INFORMADO' ? i.status : 'CONCLUIDO'
  document.getElementById('form-inventario')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function salvar() {
  if (!form.escolaId) {
    ui.error('Escolha a escola.')
    return
  }
  if (!form.tecnico.trim()) {
    ui.error('Informe o técnico que realizou o inventário.')
    return
  }
  salvando.value = true
  try {
    await lancarInventario(form.escolaId, {
      status: form.status,
      tecnico: form.tecnico.trim(),
      chamadoProtocolo: form.chamadoProtocolo.trim() || null,
      realizadoEm: form.realizadoEm || null,
    })
    ui.success(editando.value ? 'Inventário atualizado.' : 'Inventário registrado.')
    limparForm()
    await carregar()
  } catch (e) {
    ui.error(apiError(e, 'Não foi possível registrar o inventário.'))
  } finally {
    salvando.value = false
  }
}

function limparForm() {
  form.escolaId = ''
  form.tecnico = auth.user?.nome || ''
  form.chamadoProtocolo = ''
  form.realizadoEm = hoje()
  form.status = 'CONCLUIDO'
}

// ---------- Mapa ----------
const SEDE = {
  nome: 'URE Leste 3',
  endereco: 'Rua Isabel Urbina, 200',
  posicao: [-23.5469881, -46.4376295] as L.LatLngTuple,
}

const ICONE_CASA =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>'

const mapaEl = ref<HTMLDivElement | null>(null)
let mapa: L.Map | null = null
let camada: L.LayerGroup | null = null

function desenharMarcadores() {
  if (!mapa || !camada) return
  camada.clearLayers()
  const pontos: L.LatLngExpression[] = []
  for (const i of filtradas.value) {
    if (i.latitude == null || i.longitude == null) continue
    const g = grupoDe(i)
    const m = L.circleMarker([i.latitude, i.longitude], {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: COR_GRUPO[g],
      fillOpacity: 0.95,
    })
    m.bindTooltip(escapar(i.escola))
    m.bindPopup(
      `<strong>${escapar(i.escola)}</strong><br>` +
        `${ROTULO_GRUPO[g]}<br>` +
        (i.tecnico ? `Técnico: ${escapar(i.tecnico)}<br>` : '') +
        (i.chamadoProtocolo ? `Chamado: ${escapar(i.chamadoProtocolo)}<br>` : '') +
        (i.realizadoEm ? `Data: ${fmtData(i.realizadoEm)}<br>` : '') +
        `<a href="${linkGoogleMaps(i)}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a>`,
    )
    m.addTo(camada)
    pontos.push([i.latitude, i.longitude])
  }
  if (pontos.length) mapa.fitBounds(L.latLngBounds(pontos), { padding: [24, 24], maxZoom: 15 })
}

function iniciarMapa() {
  if (!mapaEl.value || mapa) return
  mapa = L.map(mapaEl.value, { scrollWheelZoom: false }).setView([-23.54, -46.45], 12)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    referrerPolicy: 'strict-origin-when-cross-origin',
  }).addTo(mapa)
  camada = L.layerGroup().addTo(mapa)
  L.marker(SEDE.posicao, {
    icon: L.divIcon({ className: 'marcador-sede', html: ICONE_CASA, iconSize: [32, 32], iconAnchor: [16, 16] }),
    title: SEDE.nome,
    alt: SEDE.nome,
    zIndexOffset: 1000,
  })
    .bindPopup(
      `<strong>${SEDE.nome}</strong><br>${SEDE.endereco}<br>` +
        `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${SEDE.endereco}, São Paulo`)}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a>`,
    )
    .addTo(mapa)
}

watch(filtradas, () => desenharMarcadores())

async function carregar() {
  estado.loading = true
  estado.erro = ''
  try {
    estado.items = await listarInventarioMapa()
  } catch {
    estado.items = []
    estado.erro = 'Não foi possível carregar o inventário das escolas. Tente novamente mais tarde.'
  } finally {
    estado.loading = false
  }
  await nextTick()
  desenharMarcadores()
  selecionarDaUrl()
}

/** Vindo de Unidades Escolares (?escola=...), já abre o formulário com a escola. */
function selecionarDaUrl() {
  if (!auth.isAdmin) return
  const alvo = route.query.escola
  if (typeof alvo !== 'string' || !alvo) return
  const nome = casarNomeEscola(alvo, estado.items.map((i) => i.escola))
  const item = nome ? estado.items.find((i) => i.escola === nome) : undefined
  if (item) selecionarEscola(item)
}

onMounted(() => {
  form.tecnico = auth.user?.nome || ''
  iniciarMapa()
  void carregar()
  if (auth.isAdmin) {
    listarUsuarios({ nivel: 'TECNICO', status: 'ATIVO', page: 1, limit: 100 })
      .then((r) => (tecnicosAtivos.value = r.data.map((u) => u.nome)))
      .catch(() => {})
  }
})

onBeforeUnmount(() => {
  mapa?.remove()
  mapa = null
  camada = null
})
</script>

<template>
  <div class="inventario-page">
    <div class="stats-grid">
      <StatCard label="Realizado" :value="estado.loading ? '…' : String(totais.realizado)" tone="green">
        <CheckCircle2 :size="22" />
      </StatCard>
      <StatCard label="Em atendimento" :value="estado.loading ? '…' : String(totais.atendimento)" tone="blue">
        <Wrench :size="22" />
      </StatCard>
      <StatCard label="Não realizado" :value="estado.loading ? '…' : String(totais.nao)" tone="red">
        <CircleDashed :size="22" />
      </StatCard>
    </div>

    <form v-if="auth.isAdmin" id="form-inventario" class="card form-card" @submit.prevent="salvar">
      <h2><ClipboardList :size="18" /> {{ editando ? 'Editar inventário' : 'Registrar inventário' }}</h2>
      <div class="form-grid">
        <label class="campo campo-largo">
          <span>Escola</span>
          <select v-model="form.escolaId" class="select-input" required>
            <option value="" disabled>Selecione a escola</option>
            <option v-for="i in estado.items" :key="i.escolaId" :value="i.escolaId">{{ i.escola }}</option>
          </select>
        </label>
        <label class="campo">
          <span>Técnico que realizou</span>
          <input v-model="form.tecnico" class="input" list="tecnicos-inventario" maxlength="120" required />
          <datalist id="tecnicos-inventario">
            <option v-for="t in tecnicosSugeridos" :key="t" :value="t" />
          </datalist>
        </label>
        <label class="campo">
          <span>Nº do chamado</span>
          <input v-model="form.chamadoProtocolo" class="input" maxlength="40" placeholder="Opcional" />
        </label>
        <label class="campo">
          <span>Data</span>
          <input v-model="form.realizadoEm" class="input" type="date" />
        </label>
        <label class="campo">
          <span>Status</span>
          <select v-model="form.status" class="select-input">
            <option v-for="o in OPCOES_STATUS" :key="o.valor" :value="o.valor">{{ o.rotulo }}</option>
          </select>
        </label>
      </div>
      <div class="form-acoes">
        <button v-if="form.escolaId" class="btn btn-outline" type="button" :disabled="salvando" @click="limparForm">
          Cancelar
        </button>
        <button class="btn btn-primary" type="submit" :disabled="salvando || estado.loading">
          {{ salvando ? 'Salvando…' : 'Salvar' }}
        </button>
      </div>
    </form>

    <div class="card mapa-card">
      <div class="mapa-cabecalho">
        <h2><MapPin :size="18" /> Mapa do inventário</h2>
        <div class="legenda">
          <span><i :style="{ background: COR_GRUPO.realizado }" /> Realizado</span>
          <span><i :style="{ background: COR_GRUPO.atendimento }" /> Em atendimento</span>
          <span><i :style="{ background: COR_GRUPO.nao }" /> Não realizado</span>
          <span><House :size="14" /> URE Leste 3</span>
        </div>
      </div>
      <div ref="mapaEl" class="mapa" role="region" aria-label="Mapa das escolas por status do inventário" />
      <p v-if="!estado.loading && semCoordenada > 0" class="nota">
        {{ semCoordenada }} escola(s) sem coordenada cadastrada não aparecem no mapa.
      </p>
    </div>

    <div class="toolbar card">
      <div class="search-box">
        <Search :size="16" />
        <input v-model="busca" placeholder="Buscar escola, técnico ou chamado..." />
      </div>
      <select v-model="filtroGrupo" class="select-input filtro">
        <option value="">Status: todos</option>
        <option value="realizado">Realizado</option>
        <option value="atendimento">Em atendimento</option>
        <option value="nao">Não realizado</option>
      </select>
    </div>

    <p v-if="estado.erro" class="erro card">{{ estado.erro }}</p>

    <div class="card table-card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Escola</th>
              <th>Status</th>
              <th>Técnico</th>
              <th>Chamado</th>
              <th>Data</th>
              <th v-if="auth.isAdmin" />
            </tr>
          </thead>
          <tbody>
            <tr v-if="estado.loading">
              <td :colspan="auth.isAdmin ? 6 : 5" class="td-center">Carregando...</td>
            </tr>
            <tr v-else-if="filtradas.length === 0">
              <td :colspan="auth.isAdmin ? 6 : 5" class="td-center">Nenhuma escola encontrada.</td>
            </tr>
            <tr v-for="i in filtradas" :key="i.escolaId">
              <td><strong>{{ i.escola }}</strong></td>
              <td>
                <span class="badge" :class="`badge-${grupoDe(i)}`">
                  <span class="dot" />{{ ROTULO_GRUPO[grupoDe(i)] }}
                </span>
              </td>
              <td>{{ i.tecnico || '—' }}</td>
              <td class="nowrap">{{ i.chamadoProtocolo || '—' }}</td>
              <td class="nowrap">{{ fmtData(i.realizadoEm) }}</td>
              <td v-if="auth.isAdmin" class="td-acao">
                <button class="btn btn-outline btn-lancar" type="button" @click="selecionarEscola(i)">
                  {{ temLancamento(i) ? 'Editar' : 'Lançar' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.inventario-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
  gap: 14px;
}

h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}

.form-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  scroll-margin-top: 80px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: 12px;
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, var(--text-muted));
}

.campo-largo {
  grid-column: span 2;
}

@media (max-width: 560px) {
  .campo-largo {
    grid-column: auto;
  }
}

.form-acoes {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.mapa-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mapa-cabecalho {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.legenda {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--text-muted);
}

.legenda span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legenda i {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  display: inline-block;
}

.mapa {
  height: 440px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  z-index: 0;
}

@media (max-width: 560px) {
  .mapa {
    height: 320px;
  }
}

.mapa :deep(.marcador-sede) {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #0b1f3a;
  color: #fbbf24;
  box-shadow: 0 2px 6px rgb(0 0 0 / 35%);
}

.nota {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-muted);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  flex-wrap: wrap;
}

.search-box {
  flex: 1;
  min-width: 220px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  padding: 0 12px;
  color: var(--text-muted);
}

.search-box input {
  flex: 1;
  border: none;
  outline: none;
  padding: 10px 0;
  background: transparent;
  color: var(--text-primary);
}

.filtro {
  max-width: 200px;
}

.table-card {
  overflow: visible;
}

.nowrap {
  white-space: nowrap;
}

.td-center {
  text-align: center;
  color: var(--text-muted);
  padding: 28px !important;
}

.td-acao {
  text-align: right;
}

.btn-lancar {
  padding: 6px 12px;
  font-size: 12.5px;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.badge .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.badge-realizado {
  color: #15803d;
  background: #dcfce7;
}

.badge-atendimento {
  color: #1d4ed8;
  background: #dbeafe;
}

.badge-nao {
  color: #b91c1c;
  background: #fee2e2;
}

.erro {
  padding: 14px 18px;
  color: var(--red);
  font-weight: 500;
}
</style>
