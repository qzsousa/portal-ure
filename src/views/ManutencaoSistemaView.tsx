import { Clock, Wrench } from 'lucide-react'
import { motion } from 'framer-motion'
import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'

export default function ManutencaoSistemaView() {
  return (
    <PublicoLayout>
      <Reveal>
        <div className="card mx-auto max-w-xl space-y-4 p-10 text-center">
          <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/20 text-accent-text">
            <Wrench className="h-7 w-7" />
          </motion.span>
          <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-ink">Sistema em manutenção</h1>
          <p className="text-ink-soft">O portal estará temporariamente indisponível para manutenção programada.</p>
          <p className="inline-flex items-center gap-2 rounded-full bg-[var(--campo-bg)] px-4 py-2 font-bold text-ink"><Clock className="h-4 w-4 text-accent-text" /> Manutenção: 17:00 às 20:00</p>
          <p className="text-sm text-ink-soft">Por favor, tente novamente após esse horário. Pedimos desculpas pelo inconveniente.</p>
        </div>
      </Reveal>
    </PublicoLayout>
  )
}
