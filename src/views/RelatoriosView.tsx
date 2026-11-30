import { Reveal } from '@/components/motion/Reveal'

export default function RelatoriosView() {
  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-bold text-ink-primary">Relatórios</h1>
        <p className="text-ink-muted mt-1">Em migração — gráficos e exportações serão portados.</p>
      </Reveal>
      <div className="card p-8 text-center text-ink-muted">Conteúdo em migração.</div>
    </div>
  )
}
