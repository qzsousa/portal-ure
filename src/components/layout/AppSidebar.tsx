import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from 'framer-motion'
import {
  BarChart3, Bell, Bot, Globe, BookOpen, CalendarDays, Camera, CheckCheck, ChevronDown, ChevronsLeft,
  ChevronsRight, Clock, Headset, HelpCircle, LayoutDashboard, LogOut, Menu, Monitor, Moon, Radio,
  School, Search, Settings, Star, Sun, Users, Wifi, Wrench, X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useSidebar } from '@/composables/useSidebar'
import { useAutoRefresh, AUTO_REFRESH_MS } from '@/composables/useAutoRefresh'
import { chamadosApi } from '@/api/http'
import { listarNotificacoes, marcarNotificacaoLida, marcarTodasNotificacoesLidas } from '@/api/notificacoes'
import { moverLuz } from '@/components/motion/LiquidGlass'
import type { Notificacao, RotaUsuario } from '@/types'
import { rotuloPerfil } from '@/types'

interface MenuItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  grupo: string
  adminOnly?: boolean
  gestorTambem?: boolean
  matrizOnly?: boolean
  tecnicoOnly?: boolean
  semEscopoTipos?: boolean
  rota?: RotaUsuario
}

const gruposOrdem = ['Início', 'Atendimento', 'Equipamentos', 'Escolas', 'Administração']
const OURO = 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)'

const items: MenuItem[] = [
  { to: '/painel', label: 'Painel', icon: LayoutDashboard, grupo: 'Início', rota: 'dashboard' },
  { to: '/chat', label: 'Chat IA', icon: Bot, grupo: 'Início', adminOnly: true, rota: 'dashboard' },
  { to: '/chamados', label: 'Chamados', icon: Headset, grupo: 'Atendimento', rota: 'chamados' },
  { to: '/tutoriais', label: 'Tutoriais', icon: BookOpen, grupo: 'Atendimento', semEscopoTipos: true, rota: 'tutoriais' },
  { to: '/feedback', label: 'Elogios e avaliações', icon: Star, grupo: 'Atendimento', adminOnly: true, semEscopoTipos: true, rota: 'feedback' },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3, grupo: 'Atendimento', semEscopoTipos: true, rota: 'chamados' },
  { to: '/equipamentos', label: 'Equipamentos', icon: Monitor, grupo: 'Equipamentos', semEscopoTipos: true, rota: 'equipamentos' },
  { to: '/manutencao', label: 'Manutenção', icon: Wrench, grupo: 'Equipamentos', semEscopoTipos: true, rota: 'equipamentos' },
  { to: '/wifi', label: 'Levantamento de APs', icon: Wifi, grupo: 'Equipamentos', tecnicoOnly: true, semEscopoTipos: true, rota: 'wifi' },
  { to: '/wifi-admin', label: 'Painel de APs', icon: Radio, grupo: 'Escolas', matrizOnly: true, rota: 'wifi' },
  { to: '/unidades', label: 'Unidades escolares', icon: School, grupo: 'Escolas', matrizOnly: true, semEscopoTipos: true, rota: 'escolas' },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays, grupo: 'Escolas', matrizOnly: true, semEscopoTipos: true, rota: 'escolas' },
  { to: '/links-internet', label: 'Links de internet', icon: Globe, grupo: 'Escolas', adminOnly: true },
  { to: '/monitor-dvrs', label: 'Câmeras DVR', icon: Camera, grupo: 'Escolas', adminOnly: true, semEscopoTipos: true, rota: 'equipamentos' },
  { to: '/ponto', label: 'Ponto', icon: Clock, grupo: 'Administração' },
  { to: '/usuarios', label: 'Usuários', icon: Users, grupo: 'Administração', gestorTambem: true, rota: 'usuarios' },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, grupo: 'Administração', adminOnly: true, rota: 'formulario' },
  { to: '/ajuda', label: 'Ajuda', icon: HelpCircle, grupo: 'Administração' },
]

function normalizar(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function useTema() {
  const [escuro, setEscuro] = useState(() => {
    try {
      const salvo = localStorage.getItem('theme')
      return salvo ? salvo === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
    } catch {
      return false
    }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', escuro)
    try { localStorage.setItem('theme', escuro ? 'dark' : 'light') } catch { return }
  }, [escuro])
  return [escuro, setEscuro] as const
}

function useRecolhida() {
  const [recolhida, setRecolhida] = useState(() => {
    try { return localStorage.getItem('sidebar-recolhida') === '1' } catch { return false }
  })
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-offset', recolhida ? '112px' : '304px')
    try { localStorage.setItem('sidebar-recolhida', recolhida ? '1' : '0') } catch { return }
  }, [recolhida])
  return [recolhida, setRecolhida] as const
}

function Dica({ texto, ativa, children }: { texto: string; ativa: boolean; children: ReactNode }) {
  const [visivel, setVisivel] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  if (!ativa) return <>{children}</>
  return (
    <div
      ref={ref}
      onMouseEnter={() => {
        const r = ref.current?.getBoundingClientRect()
        if (r) setPos({ top: r.top + r.height / 2, left: r.right + 12 })
        setVisivel(true)
      }}
      onMouseLeave={() => setVisivel(false)}
      onFocus={() => {
        const r = ref.current?.getBoundingClientRect()
        if (r) setPos({ top: r.top + r.height / 2, left: r.right + 12 })
        setVisivel(true)
      }}
      onBlur={() => setVisivel(false)}
    >
      {children}
      {createPortal(
        <AnimatePresence>
          {visivel && (
            <motion.span
              initial={{ opacity: 0, x: -6, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.15 }}
              className="pointer-events-none fixed z-[80] -translate-y-1/2 whitespace-nowrap rounded-xl bg-[#081A33] px-3 py-1.5 text-xs font-semibold text-white shadow-[0_10px_30px_-8px_rgba(4,11,24,0.7)] ring-1 ring-white/10"
              style={{ top: pos.top, left: pos.left }}
            >
              {texto}
            </motion.span>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}

function PainelNotificacoes({ aberto, fechar, notificacoes, abrir, marcarTodas, ancora }: {
  aberto: boolean
  fechar: () => void
  notificacoes: Notificacao[]
  abrir: (n: Notificacao) => void
  marcarTodas: () => void
  ancora: { left: number; bottom: number }
}) {
  const naoLidas = notificacoes.filter((n) => !n.lida).length
  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [aberto, fechar])

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <>
          <motion.div className="fixed inset-0 z-[74]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fechar} />
          <motion.div
            role="dialog"
            aria-label="Notificações"
            initial={{ opacity: 0, x: -14, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="card-elev fixed z-[75] w-[min(22rem,calc(100vw-2rem))] origin-bottom-left overflow-hidden"
            style={{ left: ancora.left, bottom: ancora.bottom }}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <p className="font-bold text-ink">Notificações</p>
                <p className="text-xs text-ink-faint">{naoLidas ? `${naoLidas} aguardando leitura` : 'Tudo em dia'}</p>
              </div>
              {naoLidas > 0 && (
                <button type="button" onClick={marcarTodas} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-accent-text hover:bg-accent-soft">
                  <CheckCheck className="h-3.5 w-3.5" /> Marcar todas
                </button>
              )}
            </div>
            <div className="thin-scrollbar max-h-80 overflow-y-auto p-2">
              {notificacoes.length === 0 && (
                <div className="px-4 py-10 text-center">
                  <Bell className="mx-auto mb-2 h-6 w-6 text-ink-faint" />
                  <p className="text-sm text-ink-faint">Nenhuma notificação.</p>
                </div>
              )}
              {notificacoes.map((n, i) => (
                <motion.button
                  key={n.id}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => abrir(n)}
                  className={`w-full rounded-xl px-3 py-3 text-left transition hover:bg-[var(--campo-bg)] ${n.lida ? 'opacity-55' : ''}`}
                >
                  <span className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${n.lida ? 'bg-line' : 'bg-accent'}`} />
                    <span className="min-w-0">
                      <strong className="block text-xs font-bold text-ink">{n.titulo || n.mensagem}</strong>
                      {n.titulo && <span className="mt-0.5 block text-xs leading-5 text-ink-soft">{n.mensagem}</span>}
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export default function AppSidebar() {
  const auth = useAuthStore()
  const { menuAberto, fechar, alternar } = useSidebar()
  const location = useLocation()
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const [escuro, setEscuro] = useTema()
  const [recolhidaPref, setRecolhida] = useRecolhida()
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const recolhida = recolhidaPref && desktop
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})
  const [busca, setBusca] = useState('')
  const buscaRef = useRef<HTMLInputElement>(null)
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [notifAbertas, setNotifAbertas] = useState(false)
  const [ancoraNotif, setAncoraNotif] = useState({ left: 0, bottom: 0 })
  const sinoRef = useRef<HTMLButtonElement>(null)
  const [perfilAberto, setPerfilAberto] = useState(false)
  const [abertosChamados, setAbertosChamados] = useState<number | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const atualizar = () => setDesktop(mq.matches)
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [])

  const visibleItems = useMemo(() => items.filter((item) => {
    if (item.rota && !auth.podeAcessarRota(item.rota)) return false
    if (item.semEscopoTipos && auth.temEscopoTipos) return false
    if (item.adminOnly) return auth.user?.nivel === 'ADMIN'
    if (item.gestorTambem) return ['ADMIN', 'GESTOR'].includes(auth.user?.nivel || '')
    if (item.matrizOnly) return ['ADMIN', 'TECNICO'].includes(auth.user?.nivel || '')
    if (item.tecnicoOnly) return auth.user?.nivel === 'TECNICO'
    return true
  }), [auth.user, auth.temEscopoTipos, auth.rotasPermitidas])

  const termo = normalizar(busca.trim())
  const visibleGroups = useMemo(() => gruposOrdem
    .map((label) => ({ label, items: visibleItems.filter((item) => item.grupo === label && (!termo || normalizar(item.label).includes(termo))) }))
    .filter((grupo) => grupo.items.length > 0), [visibleItems, termo])

  useEffect(() => {
    setAbertos((anterior) => {
      const proximo = { ...anterior }
      for (const grupo of visibleGroups) if (proximo[grupo.label] === undefined) proximo[grupo.label] = true
      return proximo
    })
  }, [visibleGroups])

  useEffect(() => {
    const grupoAtivo = visibleGroups.find((grupo) => grupo.items.some((item) => location.pathname.startsWith(item.to)))?.label
    if (grupoAtivo) setAbertos((anterior) => ({ ...anterior, [grupoAtivo]: true }))
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { fechar(); setPerfilAberto(false) }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (recolhidaPref) setRecolhida(false)
        if (!desktop) alternar()
        setTimeout(() => buscaRef.current?.focus(), 60)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fechar, alternar, recolhidaPref, desktop, setRecolhida])

  const carregarNotificacoes = useCallback(async () => {
    try { setNotificacoes((await listarNotificacoes()).data) } catch { setNotificacoes([]) }
  }, [])

  const carregarContador = useCallback(async () => {
    if (!auth.podeAcessarRota('chamados')) return
    try {
      const { data } = await chamadosApi.get<{ abertos?: number }>('/dashboard/stats')
      setAbertosChamados(typeof data?.abertos === 'number' ? data.abertos : null)
    } catch {
      setAbertosChamados(null)
    }
  }, [auth])

  useEffect(() => { void carregarNotificacoes(); void carregarContador() }, [carregarNotificacoes, carregarContador])
  useAutoRefresh(async () => { await Promise.all([carregarNotificacoes(), carregarContador()]) }, AUTO_REFRESH_MS.rapido)

  const naoLidas = notificacoes.filter((n) => !n.lida).length
  const iniciais = (auth.user?.nome ?? 'U').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  const alternarGrupo = (label: string) => setAbertos((anterior) => ({ ...anterior, [label]: !anterior[label] }))
  const onNav = () => { if (!desktop) fechar(); setBusca('') }
  const sair = async () => { await auth.logout(); navigate('/login', { replace: true }) }

  function abrirNotificacoes() {
    const r = sinoRef.current?.getBoundingClientRect()
    if (r) {
      const larguraTela = window.innerWidth
      const left = desktop ? r.right + 16 : Math.max(16, Math.min(r.left, larguraTela - 368))
      setAncoraNotif({ left, bottom: Math.max(16, window.innerHeight - r.bottom) })
    }
    setNotifAbertas((v) => !v)
  }

  async function abrirNotif(n: Notificacao) {
    await marcarNotificacaoLida(n.id).catch(() => undefined)
    setNotifAbertas(false)
    if (n.link) navigate(n.link)
    void carregarNotificacoes()
  }

  async function marcarTodas() {
    const ok = await marcarTodasNotificacoesLidas().then(() => true, () => false)
    if (ok) setNotificacoes((atual) => atual.map((n) => ({ ...n, lida: true })))
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={alternar}
        initial={reduzirMovimento ? false : { opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileTap={{ scale: 0.92 }}
        className="glass-strong fixed left-3 top-3 z-50 flex h-12 items-center gap-2.5 rounded-full pl-1.5 pr-4 lg:hidden"
        aria-label="Abrir menu de navegação"
        aria-expanded={menuAberto}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full text-[#081A33]" style={{ background: OURO }}><Menu className="h-[18px] w-[18px]" /></span>
        <span className="text-sm font-bold text-ink">Menu</span>
        {naoLidas > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-crit px-1 text-[10px] font-extrabold text-white">{naoLidas > 9 ? '9+' : naoLidas}</span>}
      </motion.button>

      <AnimatePresence>
        {menuAberto && !desktop && (
          <motion.button type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="sidebar-overlay" onClick={fechar} aria-label="Fechar menu" />
        )}
      </AnimatePresence>

      <aside onPointerMove={moverLuz} className={`sidebar ${menuAberto ? 'aberta' : ''} ${recolhida ? 'recolhida' : ''}`} aria-label="Navegação principal">
        <div className={`flex items-center gap-3 px-4 pb-3 pt-4 ${recolhida ? 'flex-col' : ''}`}>
          <motion.div whileHover={reduzirMovimento ? undefined : { rotate: [0, -6, 6, 0] }} transition={{ duration: 0.5 }} className="relative flex-none">
            <span className="pointer-events-none absolute -inset-2 rounded-2xl bg-[#F5B921] opacity-40 blur-xl" aria-hidden="true" />
            <img className="brand-logo relative" src="/logo-ure.png" alt="Brasão da URE Leste 3" />
          </motion.div>
          {!recolhida && (
            <div className="brand-text min-w-0 flex-1">
              <strong>PORTAL URE LESTE 3</strong>
              <span>Unidade Regional de Ensino</span>
            </div>
          )}
          {desktop ? (
            <Dica texto={recolhida ? 'Expandir menu' : 'Recolher menu'} ativa={recolhida}>
              <button type="button" onClick={() => setRecolhida(!recolhidaPref)} className="flex h-9 w-9 min-h-0 flex-none items-center justify-center rounded-xl text-sidebar-text transition hover:bg-white/10 hover:text-white" aria-label={recolhida ? 'Expandir menu' : 'Recolher menu'}>
                {recolhida ? <ChevronsRight className="h-[18px] w-[18px]" /> : <ChevronsLeft className="h-[18px] w-[18px]" />}
              </button>
            </Dica>
          ) : (
            <button type="button" onClick={fechar} className="flex h-9 w-9 min-h-0 flex-none items-center justify-center rounded-xl text-sidebar-text hover:bg-white/10 hover:text-white" aria-label="Fechar menu"><X className="h-[18px] w-[18px]" /></button>
          )}
        </div>

        {!recolhida && (
          <div className="px-3 pb-2">
            <label className="group relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-text/60 transition-colors group-focus-within:text-[#F5B921]" />
              <input
                ref={buscaRef}
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar no menu"
                aria-label="Buscar no menu"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.06] pl-9 pr-14 text-[13px] text-white outline-none transition placeholder:text-sidebar-text/50 focus:border-[#F5B921]/60 focus:bg-white/10"
              />
              {busca ? (
                <button type="button" onClick={() => setBusca('')} className="absolute right-2 top-1/2 flex h-6 min-h-0 w-6 -translate-y-1/2 items-center justify-center rounded-md text-sidebar-text hover:bg-white/10" aria-label="Limpar busca"><X className="h-3.5 w-3.5" /></button>
              ) : (
                <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-sidebar-text/70 lg:block">Ctrl K</kbd>
              )}
            </label>
          </div>
        )}

        <nav className={`menu thin-scrollbar ${recolhida ? 'px-3' : ''}`}>
          <LayoutGroup id="menu-lateral">
            {visibleGroups.length === 0 && <p className="px-3 py-6 text-center text-xs text-sidebar-text/70">Nada encontrado para "{busca}".</p>}
            {visibleGroups.map((grupo, gi) => (
              <section key={grupo.label} className="menu-group">
                {recolhida ? (
                  gi > 0 && <div className="mx-auto my-2 h-px w-8 bg-white/10" />
                ) : (
                  <button type="button" className="menu-group-header" aria-expanded={!!abertos[grupo.label] || !!termo} onClick={() => alternarGrupo(grupo.label)}>
                    <span className="menu-group-title">{grupo.label}</span>
                    <ChevronDown className={`menu-group-chevron ${abertos[grupo.label] || termo ? 'virada' : ''}`} size={14} strokeWidth={2.5} />
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {(recolhida || abertos[grupo.label] || termo) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="menu-group-items"
                      style={{ overflow: 'hidden' }}
                    >
                      {grupo.items.map((item, i) => {
                        const Icon = item.icon
                        const contador = item.to === '/chamados' && abertosChamados ? abertosChamados : null
                        return (
                          <Dica key={item.to} texto={contador ? `${item.label} · ${contador} abertos` : item.label} ativa={recolhida}>
                            <NavLink
                              to={item.to}
                              onClick={onNav}
                              aria-label={recolhida ? item.label : undefined}
                              className={({ isActive }) => `menu-item group ${recolhida ? 'justify-center px-0' : ''} ${isActive ? 'font-bold text-[#081A33]' : 'text-sidebar-text hover:bg-white/[0.06] hover:text-white'}`}
                            >
                              {({ isActive }) => (
                                <>
                                  {isActive && (
                                    <motion.span
                                      layoutId="menu-indicador"
                                      className="absolute inset-0 rounded-[14px] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_8px_22px_-6px_rgba(245,185,33,0.6)]"
                                      style={{ background: OURO }}
                                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                    />
                                  )}
                                  <motion.span
                                    className="relative flex"
                                    initial={termo && !reduzirMovimento ? { opacity: 0, x: -6 } : false}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: i * 0.03 }}
                                  >
                                    <Icon className="transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" size={18} strokeWidth={2} aria-hidden="true" />
                                    {recolhida && contador && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-crit px-1 text-[9px] font-extrabold text-white">{contador > 99 ? '99+' : contador}</span>}
                                  </motion.span>
                                  {!recolhida && <span className="relative flex-1 truncate">{item.label}</span>}
                                  {!recolhida && contador && (
                                    <motion.span
                                      key={contador}
                                      initial={{ scale: 0.6, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      className={`relative rounded-full px-2 py-0.5 text-[10px] font-extrabold ${isActive ? 'bg-[#081A33]/15 text-[#081A33]' : 'bg-crit/90 text-white'}`}
                                    >
                                      {contador > 99 ? '99+' : contador}
                                    </motion.span>
                                  )}
                                </>
                              )}
                            </NavLink>
                          </Dica>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            ))}
          </LayoutGroup>
        </nav>

        <div className={`flex gap-2 px-3 pb-2 pt-2 ${recolhida ? 'flex-col items-center' : 'items-center'}`}>
          {recolhida ? (
            <Dica texto={escuro ? 'Usar tema claro' : 'Usar tema escuro'} ativa>
              <button type="button" onClick={() => setEscuro(!escuro)} className="flex h-11 w-11 min-h-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-sidebar-text hover:text-white" aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}>
                {escuro ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>
            </Dica>
          ) : (
            <div className="flex flex-1 rounded-2xl border border-white/10 bg-white/[0.05] p-1" role="radiogroup" aria-label="Tema">
              {[{ valor: false, rotulo: 'Claro', icone: Sun }, { valor: true, rotulo: 'Escuro', icone: Moon }].map((op) => {
                const ativo = escuro === op.valor
                return (
                  <button key={op.rotulo} type="button" role="radio" aria-checked={ativo} onClick={() => setEscuro(op.valor)} className={`relative flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${ativo ? 'text-white' : 'text-sidebar-text/70 hover:text-white'}`}>
                    {ativo && <motion.span layoutId="tema-ativo" className="absolute inset-0 rounded-xl bg-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                    <op.icone className="relative h-3.5 w-3.5" /> <span className="relative">{op.rotulo}</span>
                  </button>
                )
              })}
            </div>
          )}
          <Dica texto="Notificações" ativa={recolhida}>
            <button ref={sinoRef} type="button" onClick={abrirNotificacoes} aria-expanded={notifAbertas} aria-label={`Notificações${naoLidas ? `: ${naoLidas} novas` : ''}`} className="relative flex h-11 w-11 min-h-0 flex-none items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-sidebar-text transition hover:text-white">
              <motion.span animate={naoLidas && !reduzirMovimento ? { rotate: [0, -14, 12, -8, 0] } : undefined} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 4 }}>
                <Bell className="h-[18px] w-[18px]" />
              </motion.span>
              {naoLidas > 0 && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-crit px-1 text-[10px] font-extrabold text-white ring-2 ring-[#081A33]">
                  {naoLidas > 9 ? '9+' : naoLidas}
                </motion.span>
              )}
            </button>
          </Dica>
        </div>

        <div className="relative px-3 pb-3">
          <AnimatePresence>
            {perfilAberto && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className={`absolute bottom-full z-10 mb-2 overflow-hidden rounded-2xl border border-white/10 bg-[#0A1F3D]/95 p-1.5 shadow-[0_20px_50px_-12px_rgba(4,11,24,0.8)] backdrop-blur-xl ${recolhida ? 'left-3 w-56' : 'inset-x-3'}`}
              >
                <div className="px-3 py-2 text-[11px] text-sidebar-text/70">
                  <span className="block truncate font-semibold text-white">{auth.user?.email}</span>
                  {rotuloPerfil(auth.user?.nivel)}{auth.user?.filial ? ` · ${auth.user.filial}` : ''}
                </div>
                {auth.user?.nivel === 'ADMIN' && (
                  <button type="button" onClick={() => { setPerfilAberto(false); onNav(); navigate('/configuracoes') }} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-sm text-sidebar-text hover:bg-white/10 hover:text-white">
                    <Settings className="h-4 w-4" /> Configurações
                  </button>
                )}
                <button type="button" onClick={() => void sair()} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-sm text-[#FDA4AF] hover:bg-[#FB7185]/15">
                  <LogOut className="h-4 w-4" /> Sair
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <Dica texto={auth.user?.nome ?? 'Perfil'} ativa={recolhida}>
            <button
              type="button"
              onClick={() => setPerfilAberto((v) => !v)}
              aria-expanded={perfilAberto}
              className={`flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-2 text-left transition hover:border-[#F5B921]/40 hover:bg-white/[0.08] ${recolhida ? 'justify-center' : ''}`}
            >
              <span className="relative flex h-9 w-9 flex-none items-center justify-center rounded-xl text-[12px] font-extrabold text-[#081A33]" style={{ background: OURO }}>
                {iniciais}
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#34D399] ring-2 ring-[#081A33]" />
              </span>
              {!recolhida && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-bold text-white">{auth.user?.nome ?? 'Usuário'}</span>
                    <span className="block truncate text-[11px] text-sidebar-text/70">{rotuloPerfil(auth.user?.nivel)}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 flex-none text-sidebar-text/60 transition-transform ${perfilAberto ? 'rotate-180' : ''}`} />
                </>
              )}
            </button>
          </Dica>
        </div>
      </aside>

      <PainelNotificacoes aberto={notifAbertas} fechar={() => setNotifAbertas(false)} notificacoes={notificacoes} abrir={(n) => void abrirNotif(n)} marcarTodas={() => void marcarTodas()} ancora={ancoraNotif} />
    </>
  )
}
