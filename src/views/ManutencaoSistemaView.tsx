import { Reveal } from '@/components/motion/Reveal'
import PublicoLayout from '@/components/publico/PublicoLayout'

export default function ManutencaoSistemaView() {
  return (
    <PublicoLayout>
      <Reveal>
        <div className="card p-10 text-center space-y-3">
          <h1 className="text-2xl font-bold text-ink-primary">Sistema em manutenção</h1>
          <p className="text-ink-secondary">Estamos realizando melhorias. Voltamos em breve.</p>
        </div>
      </Reveal>
    </PublicoLayout>
  )
}
