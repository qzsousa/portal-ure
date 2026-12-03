import { useEffect, useMemo, useRef, useState } from 'react'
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
  exceto?: string[]
}

const ATALHOS: Atalho[] = [
  { rotulo: 'Painel', para: '/painel', icone: LayoutDashboard, fundo: 'linear-gradient(145deg,#3B82F6,#1E3A8A)', rota: 'dashboard', exceto: ['TECNICO'] },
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
  const [comMouse, setComMouse] = useState(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  const [revelado, setRevelado] = useState(false)
  const ultimoY = useRef(0)
  const navRef = useRef<HTMLElement>(null)

  useMotionValueEvent(scrollY, 'change', (y) => {
    const delta = y - ultimoY.current
    ultimoY.current = y
    if (Math.abs(delta) < 6) return
    setEscondido(delta > 0 && y > 160)
  })

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const atualizar = () => setComMouse(mq.matches)
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [])

  useEffect(() => {
    if (!comMouse) return
    const mover = (e: PointerEvent) => {
      const distancia = window.innerHeight - e.clientY
      if (distancia <= 28) setRevelado(true)
      else if (distancia > 130 && !navRef.current?.contains(document.activeElement)) setRevelado(false)
    }
    const sair = () => { if (!navRef.current?.contains(document.activeElement)) setRevelado(false) }
    window.addEventListener('pointermove', mover)
    document.documentElement.addEventListener('mouseleave', sair)
    return () => {
      window.removeEventListener('pointermove', mover)
      document.documentElement.removeEventListener('mouseleave', sair)
    }
  }, [comMouse])

  useEffect(() => { setRevelado(false) }, [pathname])

  const oculto = comMouse ? !revelado : escondido

  const itens = useMemo(() => {
    const nivel = auth.user?.nivel || ''
    const visiveis = ATALHOS.filter((a) => {
      if (a.rota && !auth.podeAcessarRota(a.rota)) return false
      if (a.semEscopoTipos && auth.temEscopoTipos) return false
      if (a.niveis && !a.niveis.includes(nivel)) return false
      if (a.exceto?.includes(nivel)) return false
      return true
    }).map((a) => ({ ...a, ativo: !a.novaAba && (pathname === a.para || pathname.startsWith(`${a.para}/`)) }))
    if (!pequena || visiveis.length <= 6) return visiveis
    const abrir = visiveis.find((a) => a.novaAba)
    const internos = visiveis.filter((a) => !a.novaAba).slice(0, abrir ? 5 : 6)
    return abrir ? [...internos, abrir] : internos
  }, [auth.user, auth.temEscopoTipos, auth.rotasPermitidas, pathname, pequena])

  if (itens.length === 0) return null

  return (
    <>
      {comMouse && (
        <motion.button
          type="button"
          onClick={() => setRevelado(true)}
          onMouseEnter={() => setRevelado(true)}
          animate={{ opacity: revelado ? 0 : 1, y: revelado ? 12 : 0 }}
          className="fixed bottom-0 left-1/2 z-40 -ml-14 flex h-5 w-28 items-start justify-center rounded-t-2xl pt-2"
          aria-label="Mostrar atalhos rápidos"
          tabIndex={revelado ? -1 : 0}
        >
          <span className="h-1.5 w-14 rounded-full bg-ink-faint/60 shadow-[0_0_0_1px_rgb(255_255_255_/_0.25)]" />
        </motion.button>
      )}
      <motion.nav
        ref={navRef}
        aria-label="Atalhos rápidos"
        onFocus={() => setRevelado(true)}
        initial={reduzirMovimento ? false : { y: 120, opacity: 0 }}
        animate={{ y: oculto ? 120 : 0, opacity: oculto ? 0 : 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 lg:bottom-4"
      >
        <div className="pointer-events-auto">
          <Dock itens={itens} tema="app" className="" />
        </div>
      </motion.nav>
    </>
  )
}
