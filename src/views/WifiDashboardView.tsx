import { useAuthStore } from '@/stores/auth'
import WifiDashboardAdminView from './WifiDashboardAdminView'
import WifiDashboardTecnicoView from './WifiDashboardTecnicoView'

export default function WifiDashboardView() {
  const auth = useAuthStore()
  return auth.user?.nivel === 'ADMIN' ? <WifiDashboardAdminView /> : <WifiDashboardTecnicoView />
}
