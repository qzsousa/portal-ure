import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useLoadingStore } from '@/stores/loading'
import { usePontoStore } from '@/stores/ponto'
import type { Nivel, RotaUsuario } from '@/types'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: 'Entrar' },
  },
  {
    path: '/trocar-senha',
    name: 'trocar-senha',
    component: () => import('@/views/TrocarSenhaView.vue'),
    meta: { title: 'Trocar senha' },
  },

  // ---- Páginas públicas (sem autenticação, sem shell) ----
  {
    path: '/chamado/novo',
    name: 'chamado-novo',
    component: () => import('@/views/publico/NovoChamadoView.vue'),
    meta: { public: true, title: 'Novo chamado' },
  },
  {
    path: '/consulta',
    name: 'consulta',
    component: () => import('@/views/publico/ConsultaProtocoloView.vue'),
    meta: { public: true, title: 'Consultar chamado' },
  },
  {
    path: '/elogios',
    name: 'elogios',
    component: () => import('@/views/publico/ElogiosSugestoesView.vue'),
    meta: { public: true, title: 'Elogios e sugestões' },
  },
  {
    path: '/tutorial/:id',
    name: 'tutorial-publico',
    component: () => import('@/views/publico/TutorialPublicoView.vue'),
    meta: { public: true, title: 'Tutorial' },
  },
  {
    path: '/matriz',
    name: 'dash-matriz',
    component: () => import('@/views/publico/DashboardPublicoView.vue'),
    meta: { public: true, title: 'Painel geral' },
  },
  {
    // Rota antiga "/dirigente" mantida: links antigos e prints do sistema
    // anterior apontam para ela. O NOME visível é "Painel do Setor".
    path: '/dirigente',
    name: 'dirigente',
    component: () => import('@/views/publico/DashboardDirigenteView.vue'),
    meta: { public: true, title: 'Painel do Setor' },
  },
  {
    path: '/manutencao-sistema',
    name: 'manutencao-sistema',
    component: () => import('@/views/ManutencaoSistemaView.vue'),
    meta: { public: true, title: 'Manutenção' },
  },

  // ---- Área autenticada (shell com sidebar/topbar) ----
  {
    path: '/',
    component: () => import('@/components/layout/AppShell.vue'),
    children: [
      { path: '', redirect: () => ({ name: useAuthStore().rotaInicial }) },
      {
        path: 'chat',
        name: 'chat',
        component: () => import('@/views/ChatIaView.vue'),
        meta: { title: 'Chat IA', breadcrumb: 'Chat IA', roles: ['ADMIN'] as Nivel[], rota: 'dashboard' },
      },
      {
        path: 'painel',
        name: 'painel',
        component: () => import('@/views/PainelView.vue'),
        meta: { title: 'Painel', breadcrumb: 'Painel', rota: 'dashboard' },
      },
      {
        path: 'ponto',
        name: 'ponto',
        component: () => import('@/views/PontoView.vue'),
        meta: { title: 'Ponto', breadcrumb: 'Ponto' },
      },
      {
        path: 'equipamentos',
        name: 'equipamentos',
        component: () => import('@/views/EquipamentosView.vue'),
        meta: { title: 'Equipamentos', breadcrumb: 'Equipamentos', rota: 'equipamentos' },
      },
      {
        path: 'manutencao',
        name: 'manutencao',
        component: () => import('@/views/ManutencaoView.vue'),
        meta: { title: 'Manutenção', breadcrumb: 'Manutenção', rota: 'equipamentos' },
      },
      {
        path: 'chamados',
        name: 'chamados',
        component: () => import('@/views/ChamadosView.vue'),
        meta: { title: 'Chamados', breadcrumb: 'Chamados', rota: 'chamados' },
      },
      {
        path: 'tutoriais',
        name: 'tutoriais',
        component: () => import('@/views/TutoriaisView.vue'),
        meta: { title: 'Tutoriais', breadcrumb: 'Tutoriais', rota: 'tutoriais' },
      },
      {
        path: 'tutoriais/:id',
        name: 'tutorial-detalhe',
        component: () => import('@/views/TutorialDetalheView.vue'),
        meta: { title: 'Tutorial', breadcrumb: 'Tutorial', rota: 'tutoriais' },
      },
      {
        path: 'feedback',
        name: 'feedback',
        component: () => import('@/views/FeedbackView.vue'),
        meta: {
          title: 'Elogios e avaliações',
          breadcrumb: 'Elogios e avaliações',
          // Só o ADMIN responde a caixa. O Técnico atende chamado e vai à
          // escola — o backend exige o mesmo nível, então liberar aqui sem
          // liberar lá só daria tela que abre e volta 403.
          roles: ['ADMIN'] as Nivel[],
          rota: 'feedback',
        },
      },
      {
        path: 'unidades',
        name: 'unidades',
        component: () => import('@/views/UnidadesView.vue'),
        meta: { title: 'Unidades Escolares', breadcrumb: 'Unidades Escolares', roles: ['ADMIN', 'TECNICO'] as Nivel[], rota: 'escolas' },
      },
      {
        // Inventário feito pelos técnicos nas escolas: formulário + mapa por status.
        path: 'inventario-tecnicos',
        name: 'inventario-tecnicos',
        component: () => import('@/views/InventarioTecnicosView.vue'),
        meta: { title: 'Inventário', breadcrumb: 'Inventário', roles: ['ADMIN', 'TECNICO'] as Nivel[], rota: 'inventario' },
      },
      {
        // Agenda de atendimento por escola — a matriz escala quem atende cada dia.
        // Mesma restrição de rota de Unidades ( domínio 'escolas'): as duas contam
        // a mesma lista do backend.
        path: 'agenda',
        name: 'agenda',
        component: () => import('@/views/AgendaView.vue'),
        meta: { title: 'Agenda', breadcrumb: 'Agenda', roles: ['ADMIN', 'TECNICO'] as Nivel[], rota: 'escolas' },
      },
      {
        path: 'cameras-dvr',
        name: 'cameras-dvr',
        component: () => import('@/views/MonitorDvrsView.vue'),
        // O monitor confere o nível sozinho (`NIVEIS_PERMITIDOS` no monitor).
        meta: { title: 'Câmeras DVR', breadcrumb: 'Câmeras DVR', roles: ['ADMIN'] as Nivel[], rota: 'equipamentos' },
      },
      {
        path: 'relatorios',
        name: 'relatorios',
        component: () => import('@/views/RelatoriosView.vue'),
        meta: { title: 'Relatórios', breadcrumb: 'Relatórios', rota: 'chamados' },
      },
      {
        path: 'usuarios',
        name: 'usuarios',
        component: () => import('@/views/UsuariosView.vue'),
        meta: {
          title: 'Usuários',
          breadcrumb: 'Usuários',
          roles: ['ADMIN', 'GESTOR'] as Nivel[],
          rota: 'usuarios',
        },
      },
      {
        path: 'wifi',
        name: 'wifi-levantamento',
        component: () => import('@/views/WifiLevantamentoView.vue'),
        meta: {
          title: 'Levantamento Access Points',
          breadcrumb: 'Levantamento Access Points',
          roles: ['ADMIN', 'TECNICO'] as Nivel[],
          rota: 'wifi',
        },
      },
      {
        path: 'wifi-dashboard',
        name: 'wifi-dashboard',
        component: () => import('@/views/WifiDashboardView.vue'),
        meta: {
          title: 'Painel - Access Points',
          breadcrumb: 'Painel - Access Points',
           roles: ['ADMIN', 'TECNICO'] as Nivel[],
           rota: 'wifi',
         },
       },
       {
         path: 'links-internet',
        name: 'links-internet',
        component: () => import('@/views/LinksInternetView.vue'),
        meta: {
          title: 'Links de Internet',
          breadcrumb: 'Links de Internet',
          roles: ['ADMIN'] as Nivel[],
        },
      },
      {
        path: 'configuracoes',
        name: 'configuracoes',
        component: () => import('@/views/ConfiguracoesView.vue'),
        meta: {
          title: 'Configurações',
          breadcrumb: 'Configurações',
          roles: ['ADMIN'] as Nivel[],
          rota: 'formulario',
        },
      },
    ],
  },

  { path: '/:pathMatch(.*)*', redirect: { name: 'painel' } },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.afterEach(() => {
  useLoadingStore().setNavegando(false)
})

router.onError(() => {
  useLoadingStore().setNavegando(false)
})

router.beforeEach(async (to) => {
  useLoadingStore().setNavegando(true)
  const auth = useAuthStore()
  if (!auth.isInitialized) {
    await auth.initialize()
  }

  const isPublic = to.meta.public === true

  if (!isPublic && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (isPublic && auth.isAuthenticated && to.name === 'login') {
    return { name: auth.rotaInicial }
  }

  if (auth.isAuthenticated && auth.mustChangePassword && to.name !== 'trocar-senha') {
    return { name: 'trocar-senha' }
  }

  if (auth.isAuthenticated && auth.user?.nivel === 'TECNICO' && to.name === 'painel') {
    return { name: 'ponto' }
  }

  // Técnico só acessa o resto do sistema depois de bater o ponto do dia (#75).
  // Libera com o ponto BATIDO ou em FÉRIAS; NAO_BATIDO, PENDENTE (aguardando
  // autorização) e REPROVADO ficam presos na tela de ponto.
  if (
    !isPublic &&
    auth.isAuthenticated &&
    auth.user?.nivel === 'TECNICO' &&
    to.name !== 'ponto' &&
    to.name !== 'trocar-senha'
  ) {
    const ponto = usePontoStore()
    // Enquanto não estiver liberado, consulta de novo a cada tentativa: a
    // autorização do admin (PENDENTE -> BATIDO) vale sem recarregar a página.
    if (!ponto.atualizado() || !ponto.liberado) {
      try {
        await ponto.carregar()
      } catch {
        // Falha ao consultar o ponto não tranca o técnico fora do sistema.
      }
    }
    if (ponto.atualizado() && !ponto.liberado) {
      return { name: 'ponto' }
    }
  }

  const roles = to.meta.roles as Nivel[] | undefined
  if (roles && auth.user && !roles.includes(auth.user.nivel)) {
    return { name: auth.rotaInicial }
  }

  // Restrição de rota: o usuário só abre as telas da lista que o backend
  // devolve em `rotasPermitidas`. Sem isto o menu esconde o item mas a tela
  // abre pela URL, e o 403 do servidor chega depois — tela quebrada em vez de
  // recusa. A segurança é o 403 do backend; isto é a experiência.
  const rota = to.meta.rota as RotaUsuario | undefined
  if (rota && !auth.podeAcessarRota(rota)) {
    return { name: auth.rotaInicial }
  }

  document.title = to.meta.title ? `${to.meta.title} · PORTAL URE LESTE 3` : 'PORTAL URE LESTE 3'

  return true
})
