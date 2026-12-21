import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Layers } from 'lucide-react'
import { iconeCategoria } from '@/utils/iconeCategoria'

export interface ModeloQtd {
  rotulo: string
  qtd: number
}

const PALETA = ['#2563EB', '#F5B921', '#22C55E', '#06B6D4', '#9333EA', '#F43F5E', '#64748B', '#FB923C', '#0F766E', '#93C5FD']

interface Props {
  fatias: Record<string, number>
  aberta: string | null
  detalhe: ModeloQtd[]
  selecionar: (categoria: string) => void
}

export default function GraficoCategorias({ fatias, aberta, detalhe, selecionar }: Props) {
  const reduzirMovimento = useReducedMotion()
  const entradas = Object.entries(fatias).sort((a, b) => b[1] - a[1])
  const maior = entradas[0]?.[1] ?? 0
  const total = entradas.reduce((acc, [, v]) => acc + v, 0)
  const maiorDetalhe = detalhe[0]?.qtd ?? 0
  const somaDetalhe = detalhe.reduce((acc, d) => acc + d.qtd, 0)
  const largura = (v: number, max: number) => (max ? `${Math.max(2, Math.round((v / max) * 100))}%` : '0%')

  return (
    <section className="card p-5 sm:p-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="eyebrow"><Layers className="h-3.5 w-3.5" /> Inventário</span>
          <h2 className="mt-2 text-base font-extrabold text-ink">Equipamentos por categoria</h2>
          <p className="text-xs text-ink-faint">Clique numa categoria para ver os modelos.</p>
        </div>
        <span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-bold text-blue">{total.toLocaleString('pt-BR')} equipamentos</span>
      </header>
      {entradas.length === 0 ? <p className="text-sm text-ink-faint">Sem dados para exibir.</p> : (
        <ul className="flex flex-col gap-1">
          {entradas.map(([categoria, qtd], i) => {
            const ativa = aberta === categoria
            const Icone = iconeCategoria(categoria)
            const cor = PALETA[i % PALETA.length]
            return (
              <li key={categoria}>
                <button
                  type="button"
                  onClick={() => selecionar(categoria)}
                  aria-expanded={ativa}
                  title={`${categoria}: ${qtd} — clique para ver os modelos`}
                  className={`grid w-full grid-cols-[minmax(90px,160px)_1fr_64px_16px] items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition ${ativa ? 'bg-[var(--campo-bg)]' : 'hover:bg-[var(--campo-bg)]'}`}
                >
                  <span className="flex items-center gap-2 truncate font-semibold text-ink"><span className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: cor }} /><Icone className="h-4 w-4 flex-none text-ink-soft" aria-hidden="true" />{categoria}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-line/70">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ background: `linear-gradient(90deg, ${cor}, ${cor}AA)` }}
                      initial={{ width: 0 }}
                      animate={{ width: largura(qtd, maior) }}
                      transition={{ duration: reduzirMovimento ? 0 : 0.9, delay: reduzirMovimento ? 0 : i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </span>
                  <span className="text-right font-bold tabular-nums text-ink">{qtd.toLocaleString('pt-BR')}</span>
                  <ChevronDown className={`h-4 w-4 text-ink-faint transition-transform ${ativa ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {ativa && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                      <div className="mx-2 mb-2 mt-1 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3">
                        {detalhe.length === 0 ? <p className="text-xs text-ink-faint">Nenhum modelo nesta categoria.</p> : (
                          <>
                            <p className="mb-2 text-[11px] text-ink-faint">
                              {detalhe.length} {detalhe.length === 1 ? 'modelo' : 'modelos'} · {somaDetalhe.toLocaleString('pt-BR')} de {qtd.toLocaleString('pt-BR')} equipamentos
                            </p>
                            <ul className="thin-scrollbar flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                              {detalhe.map((m, j) => (
                                <li key={m.rotulo} title={`${m.rotulo}: ${m.qtd}`} className="grid grid-cols-[minmax(120px,1fr)_1.2fr_52px] items-center gap-3 text-xs">
                                  <span className="truncate text-ink-soft">{m.rotulo}</span>
                                  <span className="h-1.5 overflow-hidden rounded-full bg-line/70">
                                    <motion.span className="block h-full rounded-full" style={{ backgroundColor: cor }} initial={{ width: 0 }} animate={{ width: largura(m.qtd, maiorDetalhe) }} transition={{ duration: 0.6, delay: j * 0.02 }} />
                                  </span>
                                  <span className="text-right font-semibold tabular-nums text-ink">{m.qtd.toLocaleString('pt-BR')}</span>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
