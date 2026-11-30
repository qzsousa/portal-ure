interface Props {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}

export default function PaginationBar({ page, pageSize, total, onChange }: Props) {
  const paginas = Math.max(1, Math.ceil(total / pageSize))
  const inicio = Math.max(1, Math.min(page - 2, paginas - 4))
  const fim = Math.min(paginas, inicio + 4)
  const visiveis = Array.from({ length: fim - inicio + 1 }, (_, indice) => inicio + indice)

  if (total === 0) return null

  return (
    <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs text-ink-muted">{total} registro{total === 1 ? '' : 's'}</span>
      <nav className="flex items-center gap-1" aria-label="Paginação">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-border px-2 text-xs font-bold text-ink-secondary transition hover:bg-surface-muted disabled:opacity-40"
          aria-label="Página anterior"
        >
          ‹
        </button>
        {inicio > 1 && <span className="px-1 text-xs text-ink-muted">…</span>}
        {visiveis.map((numero) => (
          <button
            key={numero}
            type="button"
            onClick={() => onChange(numero)}
            aria-current={numero === page ? 'page' : undefined}
            className={`flex h-11 min-w-11 items-center justify-center rounded-lg px-2 text-xs font-bold transition ${numero === page ? 'bg-blue text-white shadow-[0_6px_16px_rgba(37,99,235,.22)]' : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'}`}
          >
            {numero}
          </button>
        ))}
        {fim < paginas && <span className="px-1 text-xs text-ink-muted">…</span>}
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= paginas}
          className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-border px-2 text-xs font-bold text-ink-secondary transition hover:bg-surface-muted disabled:opacity-40"
          aria-label="Próxima página"
        >
          ›
        </button>
      </nav>
    </div>
  )
}
