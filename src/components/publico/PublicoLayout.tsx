import { ReactNode, useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Moon, Sun } from 'lucide-react'

interface Props {
  wide?: boolean
  children: ReactNode
}

const navegacao = [
  { para: '/matriz', rotulo: 'Painel geral' },
  { para: '/consulta', rotulo: 'Consultar chamado' },
  { para: '/elogios', rotulo: 'Elogios e sugestões' },
]

export default function PublicoLayout({ wide = false, children }: Props) {
  const [temaEscuro, setTemaEscuro] = useState(() => {
    const salvo = localStorage.getItem('theme')
    return salvo ? salvo === 'dark' : false
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', temaEscuro)
    localStorage.setItem('theme', temaEscuro ? 'dark' : 'light')
  }, [temaEscuro])

  const largura = wide ? 'max-w-7xl' : 'max-w-4xl'

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <div className="absolute -left-32 -top-40 h-96 w-96 rounded-full bg-blue/10 blur-3xl" />
        <div className="absolute -right-32 top-40 h-96 w-96 rounded-full bg-gold/10 blur-3xl" />
      </div>

      <header className="glass sticky top-0 z-40 border-b border-border/70">
        <div className={`mx-auto ${largura} flex h-[76px] items-center justify-between gap-4 px-4 sm:px-6`}>
          <Link to="/matriz" className="flex min-w-0 items-center gap-3" aria-label="Portal URE Leste 3 — início">
            <img src="/logo-ure.png" alt="Brasão da URE Leste 3" className="h-11 w-11 flex-none rounded-xl border border-border bg-surface p-1 shadow-glass" />
            <span className="min-w-0">
              <strong className="block truncate text-[13px] font-extrabold tracking-[0.045em] text-ink-primary">PORTAL URE LESTE 3</strong>
              <span className="block truncate text-[11px] text-ink-muted">Unidade Regional de Ensino</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navegação pública">
            {navegacao.map((item) => (
              <NavLink
                key={item.para}
                to={item.para}
                className={({ isActive }) => `rounded-xl px-3 py-2 text-xs font-bold transition ${isActive ? 'bg-blue-soft text-blue' : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'}`}
              >
                {item.rotulo}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setTemaEscuro((tema) => !tema)}
              className="icon-button ml-1"
              aria-label={temaEscuro ? 'Ativar tema claro' : 'Ativar tema escuro'}
            >
              {temaEscuro ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <Link to="/chamado/novo" className="btn btn-primary ml-2">
              Novo chamado <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setTemaEscuro((tema) => !tema)}
              className="icon-button"
              aria-label={temaEscuro ? 'Ativar tema claro' : 'Ativar tema escuro'}
            >
              {temaEscuro ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <Link to="/chamado/novo" className="btn btn-primary px-3.5">
              Abrir chamado
            </Link>
          </div>
        </div>
      </header>

      <main className={`mx-auto ${largura} px-4 pb-16 pt-7 sm:px-6 md:pt-10`}>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          {children}
        </motion.div>
      </main>

      <footer className="border-t border-border/70 bg-surface/55 backdrop-blur-xl">
        <div className={`mx-auto ${largura} flex flex-col gap-3 px-4 py-7 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6`}>
          <p>© {new Date().getFullYear()} URE Leste 3 · Tecnologia da Educação</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/matriz" className="transition hover:text-blue">Painel geral</Link>
            <Link to="/consulta" className="transition hover:text-blue">Consultar protocolo</Link>
            <a href="mailto:lt3.seintec@educacao.sp.gov.br" className="transition hover:text-blue">Fale com o SEINTEC</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
