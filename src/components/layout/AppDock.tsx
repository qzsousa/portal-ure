import { useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { BarChart3, Bot, CalendarDays, Headset, LayoutDashboard, Monitor, Plus, School } from 'lucide-react'
import { Dock, fundoOuro, useTelaPequena, type ItemDock } from '@/components/motion/LiquidGlass'
import { useAuthStore } from '@/stores/auth'
import type { RotaUsuario } from '@/types'

interface Atalho extends ItemDock {
  rota?: RotaUsuario
  niveis?: string[]
  semEscopoTipos?: boolean
}

const ATALHOS: Atalho[] = [
  { rotulo: 'Painel', para: '/painel', icone: LayoutDashboard, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)', rota: 'dashboard' },
  { rotulo: 'Chamados', para: '/chamados', icone: Headset, fundo: 'linear-gradient(145deg,#60A5FA,#123A7A)', rota: 'chamados' },
  { rotulo: 'Equipamentos', para: '/equipamentos', icone: Monitor, fundo: 'linear-gradient(145deg,#34D399,#0F766E)', rota: 'equipamentos', semEscopoTipos: true },
  { rotulo: 'Unidades', para: '/unidades', icone: School, fundo: 'linear-gradient(145deg,#818CF8,#312E81)', rota: 'escolas', niveis: ['ADMIN', 'TECNICO'], semEscopoTipos: true },
  { rotulo: 'Agenda', para: '/agenda', icone: CalendarDays, fundo: 'linear-gradient(145deg,#22D3EE,#0E7490)', rota: 'escolas', niveis: ['ADMIN', 'TECNICO'], semEscopoTipos: true },
  { rotulo: 'Relatórios', para: '/relatorios', icone: BarChart3, fundo: 'linear-gradient(145deg,#F5B921,#B07A06)', rota: 'chamados', semEscopoTipos: true, corIcone: '#081A33' },
  { rotulo: 'Chat IA', para: '/chat', icone: Bot, fundo: 'linear-gradient(145deg,#C084FC,#6B21A8)', rota: 'dashboard', niveis: ['ADMIN'] },
  { rotulo: 'Abrir chamado', para: '/chamado/novo', icone: Plus, fundo: fundoOuro, novaAba: true, corIcone: '#081A33' },
]

export default function AppDock() {
  const auth = useAuthStore()
  const { pathname } = useLocation()
  const pequena = useTelaPequena()
  const reduzirMovimento = useReducedMotion()
  const { scrollY } = useScroll()
  const [escondido, setEscondido] = useState(false)
  const ultimoY = useRef(0)

  useMotionValueEvent(scrollY, 'change', (y) => {
    const delta = y - ultimoY.current
    ultimoY.current = y
    if (Math.abs(delta) < 6) return
    setEscondido(delta > 0 && y > 160)
  })

  const itens = useMemo(() => {
    const nivel = auth.user?.nivel || ''
    const visiveis = ATALHOS.filter((a) => {
      if (a.rota && !auth.podeAcessarRota(a.rota)) return false
      if (a.semEscopoTipos && auth.temEscopoTipos) return false
      if (a.niveis && !a.niveis.includes(nivel)) return false
      return true
    }).map((a) => ({ ...a, ativo: !a.novaAba && (pathname === a.para || pathname.startsWith(`${a.para}/`)) }))
    if (!pequena || visiveis.length <= 6) return visiveis
    const abrir = visiveis.find((a) => a.novaAba)
    const internos = visiveis.filter((a) => !a.novaAba).slice(0, abrir ? 5 : 6)
    return abrir ? [...internos, abrir] : internos
  }, [auth.user, auth.temEscopoTipos, auth.rotasPermitidas, pathname, pequena])

  if (itens.length === 0) return null

  return (
    <motion.nav
      aria-label="Atalhos rápidos"
      initial={reduzirMovimento ? false : { y: 120, opacity: 0 }}
      animate={{ y: escondido ? 120 : 0, opacity: escondido ? 0 : 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 lg:bottom-4 lg:pl-[var(--sidebar-offset)]"
    >
      <div className="pointer-events-auto">
        <Dock itens={itens} tema="app" className="" />
      </div>
    </motion.nav>
  )
}
