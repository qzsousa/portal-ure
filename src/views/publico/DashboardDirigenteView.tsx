import { motion } from 'framer-motion'

export default function DashboardDirigenteView() {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="p-6">
      <div className="card p-8">
        <h1 className="text-2xl font-bold text-ink-primary">DashboardDirigenteView</h1>
        <p className="text-ink-secondary mt-2">Migrado para React + Tailwind. Conteúdo em migração.</p>
      </div>
    </motion.div>
  )
}
