import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Compass, LayoutDashboard } from 'lucide-react'
import { Reveal } from '@/components/motion/Reveal'
import { useAuthStore } from '@/stores/auth'

export default function StubView() {
  const { pathname } = useLocation()
  const auth = useAuthStore()
  const inicio = `/${auth.rotaInicial || 'painel'}`
  return (
    <Reveal>
      <div className="card mx-auto flex max-w-lg flex-col items-center gap-3 p-10 text-center">
        <motion.span animate={{ rotate: [0, 18, -12, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }} className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-soft text-blue">
          <Compass className="h-7 w-7" />
        </motion.span>
        <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink">Página não encontrada</h1>
        <p className="text-sm text-ink-soft">O endereço <code className="rounded bg-[var(--campo-bg)] px-1.5 py-0.5 text-ink">{pathname}</code> não existe no portal.</p>
        <Link to={inicio} className="btn btn-primary"><LayoutDashboard className="h-4 w-4" /> Ir para o início</Link>
      </div>
    </Reveal>
  )
}
