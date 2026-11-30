interface ItemAcao { label: string; onClick: () => void; danger?: boolean }
interface Props { itens: ItemAcao[] }
export default function RowActions({ itens }: Props) {
  return (
    <div className="flex gap-1">
      {itens.map((it) => (
        <button key={it.label} onClick={it.onClick}
          className={`px-2 py-1 text-xs rounded-lg ${it.danger ? 'text-red hover:bg-red-soft' : 'text-ink-secondary hover:bg-surface-muted'}`}>
          {it.label}
        </button>
      ))}
    </div>
  )
}
