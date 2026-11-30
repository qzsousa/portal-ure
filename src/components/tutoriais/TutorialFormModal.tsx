import BaseModal from '@/components/ui/BaseModal'
interface Props { tutorial?: any; categorias: any[]; fechar: () => void; salvo: () => void }
export default function TutorialFormModal({ fechar }: Props) {
  return (
    <BaseModal titulo="Tutorial" aberto={true} fechar={fechar}>
      <p className="text-ink-muted">Formulário de tutorial em migração.</p>
    </BaseModal>
  )
}
