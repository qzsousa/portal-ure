import type { LucideIcon } from 'lucide-react'
import {
  BatteryCharging,
  Cable,
  Camera,
  Cctv,
  Cpu,
  Headphones,
  Keyboard,
  Laptop,
  Mic,
  Monitor,
  Mouse,
  Network,
  Package,
  Presentation,
  Printer,
  Projector,
  Router,
  Scan,
  Server,
  Smartphone,
  Speaker,
  Tablet,
  Tv,
  Webcam,
  Wifi,
} from 'lucide-react'

/** Palavra-chave (sem acento, minúscula) → ícone. A primeira que casar vence, então as mais específicas vêm antes. */
const REGRAS: [string[], LucideIcon][] = [
  [['carreg', 'carrinho'], BatteryCharging],
  [['celular', 'smartphone', 'telefone'], Smartphone],
  [['tablet', 'ipad'], Tablet],
  [['notebook', 'chromebook', 'laptop', 'netbook'], Laptop],
  [['projetor', 'datashow', 'data show'], Projector],
  [['lousa', 'quadro'], Presentation],
  [['impressora', 'multifuncional'], Printer],
  [['scanner', 'digitalizador'], Scan],
  [['tv', 'televis', 'televisor'], Tv],
  [['webcam'], Webcam],
  [['dvr', 'nvr', 'cftv', 'camera de seguranca'], Cctv],
  [['camera', 'filmadora'], Camera],
  [['access point', 'ponto de acesso', 'wi-fi', 'wifi'], Wifi],
  [['roteador', 'router'], Router],
  [['switch', 'rack', 'rede'], Network],
  [['servidor', 'server'], Server],
  [['monitor'], Monitor],
  [['desktop', 'computador', 'cpu', 'pc ', 'all in one', 'thin client'], Cpu],
  [['teclado'], Keyboard],
  [['mouse'], Mouse],
  [['fone', 'headset'], Headphones],
  [['microfone'], Mic],
  [['caixa de som', 'som', 'alto-falante', 'speaker'], Speaker],
  [['cabo', 'adaptador', 'estabilizador', 'nobreak'], Cable],
]

function normalizar(s: string): string {
  return ` ${(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()} `
}

/** Ícone da categoria de equipamento (ex.: Celular → smartphone, Projetor → projetor). Sem regra = caixa. */
export function iconeCategoria(categoria: string | null | undefined): LucideIcon {
  const n = normalizar(categoria || '')
  for (const [chaves, icone] of REGRAS) {
    if (chaves.some((c) => n.includes(c))) return icone
  }
  return Package
}
