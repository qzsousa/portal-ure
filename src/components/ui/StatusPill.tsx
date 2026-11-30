interface Props {
  status: string
}

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function corDoStatus(status: string) {
  const valor = normalizar(status)
  if (valor.includes('conclu') || valor.includes('resolv') || valor.includes('disponivel')) return 'border-green/20 bg-green-soft text-green'
  if (valor.includes('quebrad') || valor.includes('inservivel')) return 'border-red/20 bg-red-soft text-red'
  if (valor.includes('atendimento') || valor.includes('andamento') || valor.includes('encaminhado')) return 'border-blue/20 bg-blue-soft text-blue'
  if (valor.includes('aguard') || valor.includes('comunic')) return 'border-purple/20 bg-purple-soft text-purple'
  if (valor.includes('manuten')) return 'border-yellow/20 bg-yellow-soft text-yellow'
  if (valor.includes('aberto')) return 'border-red/20 bg-red-soft text-red'
  if (valor.includes('emprestado')) return 'border-blue/20 bg-blue-soft text-blue'
  if (valor.includes('verificacao')) return 'border-blue/20 bg-blue-soft text-blue'
  return 'border-slate/20 bg-slate-soft text-slate'
}

export default function StatusPill({ status }: Props) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-extrabold tracking-wide ${corDoStatus(status)}`}>
      {status}
    </span>
  )
}
