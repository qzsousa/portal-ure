import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from './stores/auth'
import { useContextoIA } from './composables/useContextoIA'
import ToastContainer from './components/ui/ToastContainer'
import ChatWidget from './components/chat/ChatWidget'
import AppShell from './components/layout/AppShell'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import type { Nivel, RotaUsuario } from './types'

const LoginView = lazy(() => import('./views/LoginView'))
const LandingView = lazy(() => import('./views/publico/LandingView'))
const DesignSystemView = lazy(() => import('./views/publico/DesignSystemView'))
const TrocarSenhaView = lazy(() => import('./views/TrocarSenhaView'))
const NovoChamadoView = lazy(() => import('./views/publico/NovoChamadoView'))
const ConsultaProtocoloView = lazy(() => import('./views/publico/ConsultaProtocoloView'))
const DashboardPublicoView = lazy(() => import('./views/publico/DashboardPublicoView'))
const DashboardDirigenteView = lazy(() => import('./views/publico/DashboardDirigenteView'))
const TutorialPublicoView = lazy(() => import('./views/publico/TutorialPublicoView'))
const ElogiosSugestoesView = lazy(() => import('./views/publico/ElogiosSugestoesView'))
const ManutencaoSistemaView = lazy(() => import('./views/ManutencaoSistemaView'))
const PainelView = lazy(() => import('./views/PainelView'))
const ChamadosView = lazy(() => import('./views/ChamadosView'))
const EquipamentosView = lazy(() => import('./views/EquipamentosView'))
const ConfiguracoesView = lazy(() => import('./views/ConfiguracoesView'))
const UsuariosView = lazy(() => import('./views/UsuariosView'))
const UnidadesView = lazy(() => import('./views/UnidadesView'))
const TutoriaisView = lazy(() => import('./views/TutoriaisView'))
const TutorialDetalheView = lazy(() => import('./views/TutorialDetalheView'))
const RelatoriosView = lazy(() => import('./views/RelatoriosView'))
const AgendaView = lazy(() => import('./views/AgendaView'))
const InventarioTecnicosView = lazy(() => import('./views/InventarioTecnicosView'))
const PontoView = lazy(() => import('./views/PontoView'))
const ChatIaView = lazy(() => import('./views/ChatIaView'))
const FeedbackView = lazy(() => import('./views/FeedbackView'))
const LinksInternetView = lazy(() => import('./views/LinksInternetView'))
const ManutencaoView = lazy(() => import('./views/ManutencaoView'))
const MonitorDvrsView = lazy(() => import('./views/MonitorDvrsView'))
const WifiDashboardAdminView = lazy(() => import('./views/WifiDashboardAdminView'))
const WifiDashboardTecnicoView = lazy(() => import('./views/WifiDashboardTecnicoView'))
const WifiLevantamentoView = lazy(() => import('./views/WifiLevantamentoView'))
const StubView = lazy(() => import('./views/StubView'))

interface GuardProps {
  children: React.ReactNode
  roles?: Nivel[]
  rota?: RotaUsuario
}

function rotaInicial(rota: string) {
  return rota === 'chamados' ? '/chamados' : '/painel'
}

function Guard({ children, roles, rota }: GuardProps) {
  const auth = useAuthStore()
  const location = useLocation()

  if (!auth.isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3">
          <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-blue/20 border-t-blue" />
          <span className="text-xs font-semibold text-ink-muted">Preparando seu ambiente...</span>
        </div>
      </div>
    )
  }

  if (!auth.isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />
  if (auth.mustChangePassword && location.pathname !== '/trocar-senha') return <Navigate to="/trocar-senha" replace />
  if (auth.user?.nivel === 'TECNICO' && location.pathname === '/painel') return <Navigate to="/ponto" replace />

  if (roles && auth.user && !roles.includes(auth.user.nivel)) {
    return <Navigate to={rotaInicial(auth.rotaInicial)} replace />
  }

  if (rota && !auth.podeAcessarRota(rota)) {
    return <Navigate to={rotaInicial(auth.rotaInicial)} replace />
  }

  return <>{children}</>
}

function Fallback() {
  return (
    <div className="space-y-5 p-1">
      <div className="skeleton h-16 w-72 max-w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, indice) => <div key={indice} className="skeleton h-32 w-full" />)}
      </div>
      <div className="skeleton h-80 w-full" />
    </div>
  )
}

export default function App() {
  const auth = useAuthStore()
  const location = useLocation()
  const { carregar } = useContextoIA()

  useEffect(() => {
    void auth.initialize()
    if (localStorage.getItem('portal_token') || document.cookie.includes('refresh')) void carregar()
  }, [])

  useEffect(() => {
    const pagina = location.pathname.split('/').filter(Boolean)[0] ?? 'inicio'
    const nomes: Record<string, string> = {
      inicio: 'Início', painel: 'Painel', chat: 'Chat IA', chamados: 'Chamados', equipamentos: 'Equipamentos',
      configuracoes: 'Configurações', usuarios: 'Usuários', unidades: 'Unidades escolares',
      tutoriais: 'Tutoriais', relatorios: 'Relatórios', agenda: 'Agenda', ponto: 'Ponto', 'inventario-tecnicos': 'Inventário',
      feedback: 'Elogios e avaliações', 'links-internet': 'Links de internet', manutencao: 'Manutenção',
      'monitor-dvrs': 'Câmeras DVR', wifi: 'Levantamento de APs', 'wifi-admin': 'Painel de APs',
      'wifi-tecnico': 'Painel de APs', login: 'Entrar', 'design-system': 'Design System',
    }
    document.title = `${nomes[pagina] ?? 'Portal'} · Portal URE Leste 3`
  }, [location.pathname])

  return (
    <>
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route path="/" element={<LandingView />} />
          <Route path="/design-system" element={<DesignSystemView />} />
          <Route path="/login" element={<LoginView />} />
          <Route path="/trocar-senha" element={<Guard><TrocarSenhaView /></Guard>} />
          <Route path="/chamado/novo" element={<NovoChamadoView />} />
          <Route path="/consulta" element={<ConsultaProtocoloView />} />
          <Route path="/elogios" element={<ElogiosSugestoesView />} />
          <Route path="/tutorial/:id" element={<TutorialPublicoView />} />
          <Route path="/matriz" element={<DashboardPublicoView />} />
          <Route path="/dirigente" element={<DashboardDirigenteView />} />
          <Route path="/manutencao-sistema" element={<ManutencaoSistemaView />} />

          <Route element={<Guard><ErrorBoundary><AppShell /></ErrorBoundary></Guard>}>
            <Route path="/painel" element={<PainelView />} />
            <Route path="/chat" element={<Guard roles={['ADMIN']} rota="dashboard"><ChatIaView /></Guard>} />
            <Route path="/chamados" element={<Guard rota="chamados"><ChamadosView /></Guard>} />
            <Route path="/equipamentos" element={<Guard rota="equipamentos"><EquipamentosView /></Guard>} />
            <Route path="/configuracoes" element={<Guard roles={['ADMIN']} rota="formulario"><ConfiguracoesView /></Guard>} />
            <Route path="/usuarios" element={<Guard roles={['ADMIN', 'GESTOR']} rota="usuarios"><UsuariosView /></Guard>} />
            <Route path="/unidades" element={<Guard roles={['ADMIN', 'TECNICO']} rota="escolas"><UnidadesView /></Guard>} />
            <Route path="/tutoriais" element={<Guard rota="tutoriais"><TutoriaisView /></Guard>} />
            <Route path="/tutorial-detalhe/:id" element={<TutorialDetalheView />} />
            <Route path="/tutoriais/:id" element={<TutorialDetalheView />} />
            <Route path="/relatorios" element={<Guard rota="chamados"><RelatoriosView /></Guard>} />
            <Route path="/inventario-tecnicos" element={<Guard roles={['ADMIN', 'TECNICO']} rota="inventario"><InventarioTecnicosView /></Guard>} />
            <Route path="/agenda" element={<Guard roles={['ADMIN', 'TECNICO']} rota="escolas"><AgendaView /></Guard>} />
            <Route path="/ponto" element={<PontoView />} />
            <Route path="/feedback" element={<Guard roles={['ADMIN']} rota="feedback"><FeedbackView /></Guard>} />
            <Route path="/links-internet" element={<Guard roles={['ADMIN']}><LinksInternetView /></Guard>} />
            <Route path="/manutencao" element={<Guard rota="equipamentos"><ManutencaoView /></Guard>} />
            <Route path="/monitor-dvrs" element={<Guard roles={['ADMIN']} rota="equipamentos"><MonitorDvrsView /></Guard>} />
            <Route path="/cameras-dvr" element={<Navigate to="/monitor-dvrs" replace />} />
            <Route path="/wifi" element={<Guard roles={['ADMIN', 'TECNICO']} rota="wifi"><WifiLevantamentoView /></Guard>} />
            <Route path="/wifi-admin" element={<Guard roles={['ADMIN', 'TECNICO']} rota="wifi"><WifiDashboardAdminView /></Guard>} />
            <Route path="/wifi-dashboard" element={<Navigate to="/wifi-admin" replace />} />
            <Route path="/wifi-tecnico" element={<Guard roles={['TECNICO']} rota="wifi"><WifiDashboardTecnicoView /></Guard>} />
            <Route path="*" element={<StubView />} />
          </Route>
        </Routes>
      </Suspense>
      <ToastContainer />
      {auth.isAuthenticated && auth.user?.nivel !== 'TECNICO' && <ChatWidget />}
    </>
  )
}
