import {
  AnimatePresence, motion, useMotionTemplate, useMotionValue, useMotionValueEvent, useReducedMotion,
  useScroll, useSpring, useTransform, type MotionStyle, type MotionValue,
} from 'framer-motion'
import { useEffect, useRef, useState, type ComponentType, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

export const OURO = '#F5B921'
export const AZUL = '#2563EB'
export const mola = { type: 'spring' as const, stiffness: 380, damping: 30 }
export const molaSuave = { type: 'spring' as const, stiffness: 140, damping: 20 }
export const curva = [0.22, 1, 0.36, 1] as const
export const fundoOuro = `linear-gradient(135deg, #FFE9B3, ${OURO} 55%, #D99A0B)`

export function moverLuz(evento: PointerEvent<HTMLElement>) {
  if (evento.pointerType === 'touch') return
  const area = evento.currentTarget.getBoundingClientRect()
  evento.currentTarget.style.setProperty('--luz-x', `${evento.clientX - area.left}px`)
  evento.currentTarget.style.setProperty('--luz-y', `${evento.clientY - area.top}px`)
}

export function Vidro({ children, className = '', nivel = '' }: { children: ReactNode; className?: string; nivel?: '' | 'fino' | 'espesso' }) {
  return (
    <div onPointerMove={moverLuz} className={`vidro ${nivel ? `vidro-${nivel}` : ''} ${className}`}>
      {children}
    </div>
  )
}

export function useTelaPequena(larguraMax = 640) {
  const consulta = `(max-width: ${larguraMax}px)`
  const [pequena, setPequena] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches)
  useEffect(() => {
    const mq = window.matchMedia(consulta)
    const atualizar = () => setPequena(mq.matches)
    atualizar()
    mq.addEventListener('change', atualizar)
    return () => mq.removeEventListener('change', atualizar)
  }, [consulta])
  return pequena
}

export function FundoVivo({ tema = 'escuro' }: { tema?: 'escuro' | 'app' }) {
  const reduzirMovimento = useReducedMotion()
  const doApp = tema === 'app'
  const x = useMotionValue(-600)
  const y = useMotionValue(-600)
  const xs = useSpring(x, { stiffness: 60, damping: 18 })
  const ys = useSpring(y, { stiffness: 60, damping: 18 })
  const luz = useMotionTemplate`radial-gradient(520px circle at ${xs}px ${ys}px, rgba(245,185,33,0.12), transparent 60%)`

  useEffect(() => {
    if (reduzirMovimento) return
    const mover = (e: globalThis.PointerEvent) => { x.set(e.clientX); y.set(e.clientY) }
    window.addEventListener('pointermove', mover)
    return () => window.removeEventListener('pointermove', mover)
  }, [reduzirMovimento, x, y])

  const bolhas = [
    { cor: AZUL, classe: '-left-40 -top-32 h-[38rem] w-[38rem]', x: [0, 120, -40, 0], y: [0, 80, 160, 0], d: 22 },
    { cor: OURO, classe: 'right-[-12rem] top-[18%] h-[30rem] w-[30rem]', x: [0, -140, 30, 0], y: [0, 120, -60, 0], d: 26 },
    { cor: '#1E40AF', classe: 'bottom-[-14rem] left-[20%] h-[40rem] w-[40rem]', x: [0, 90, -120, 0], y: [0, -100, 30, 0], d: 30 },
    { cor: '#38BDF8', classe: 'right-[15%] bottom-[10%] h-72 w-72', x: [0, -60, 80, 0], y: [0, 60, -40, 0], d: 18 },
  ]

  return (
    <div className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden ${doApp ? 'bg-app' : 'bg-[#040B18]'}`} aria-hidden="true">
      {bolhas.map((b) => (
        <motion.div
          key={b.cor + b.classe}
          className={`absolute rounded-full blur-[110px] ${doApp ? 'opacity-[0.18] dark:opacity-30' : 'opacity-40'} ${b.classe}`}
          style={{ backgroundColor: b.cor }}
          animate={reduzirMovimento ? undefined : { x: b.x, y: b.y, scale: [1, 1.15, 0.92, 1] }}
          transition={{ duration: b.d, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      <div className={`${doApp ? 'app-grade' : 'ds-grade'} absolute inset-0`} />
      <motion.div className={`absolute inset-0 ${doApp ? 'opacity-60 dark:opacity-100' : ''}`} style={{ background: luz }} />
    </div>
  )
}

export function BarraProgresso() {
  const { scrollYProgress } = useScroll()
  const escala = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })
  return (
    <motion.div
      className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left"
      style={{ scaleX: escala, background: `linear-gradient(90deg, ${AZUL}, ${OURO})` }}
    />
  )
}

export function TituloLetras({ texto, className = '', atraso = 0 }: { texto: string; className?: string; atraso?: number }) {
  const reduzirMovimento = useReducedMotion()
  let indice = 0
  return (
    <span className={`[perspective:600px] ${className}`} aria-label={texto}>
      {texto.split(' ').map((palavra, p, palavras) => (
        <span key={p} className="inline-block whitespace-nowrap" aria-hidden="true">
          {palavra.split('').map((letra) => {
            const i = indice++
            return (
              <motion.span
                key={i}
                className="inline-block origin-bottom"
                initial={reduzirMovimento ? false : { opacity: 0, y: '0.6em', rotateX: -80, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.8, delay: atraso + i * 0.035, ease: curva }}
              >
                {letra}
              </motion.span>
            )
          })}
          {p < palavras.length - 1 && ' '}
        </span>
      ))}
    </span>
  )
}

export function BotaoOndulado({ children, className, style, onClick }: { children: ReactNode; className: string; style?: MotionStyle; onClick?: () => void }) {
  const [ondas, setOndas] = useState<Array<{ id: number; x: number; y: number }>>([])
  return (
    <motion.button
      type="button"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const id = Date.now()
        setOndas((o) => [...o, { id, x: e.clientX - r.left, y: e.clientY - r.top }])
        setTimeout(() => setOndas((o) => o.filter((x) => x.id !== id)), 700)
      }}
      className={`relative overflow-hidden ${className}`}
      style={style}
    >
      {ondas.map((o) => (
        <motion.span key={o.id} className="pointer-events-none absolute h-10 w-10 rounded-full bg-white/50" style={{ left: o.x - 20, top: o.y - 20 }} initial={{ scale: 0, opacity: 0.6 }} animate={{ scale: 8, opacity: 0 }} transition={{ duration: 0.7 }} />
      ))}
      <span className="relative flex items-center justify-center gap-2">{children}</span>
    </motion.button>
  )
}

export interface ItemDock {
  rotulo: string
  icone: ComponentType<{ className?: string }>
  fundo: string
  para?: string
  novaAba?: boolean
  ativo?: boolean
  corIcone?: string
}

interface MedidasDock { base: number; maximo: number; alcance: number; subida: number }

function IconeDock({ ponteiroX, item, medidas, doApp }: { ponteiroX: MotionValue<number>; item: ItemDock; medidas: MedidasDock; doApp: boolean }) {
  const referencia = useRef<HTMLDivElement>(null)
  const [ativo, setAtivo] = useState(false)
  const distancia = useTransform(ponteiroX, (x: number) => {
    const r = referencia.current?.getBoundingClientRect()
    return r ? x - r.left - r.width / 2 : Infinity
  })
  const { base, maximo, alcance, subida: alturaSubida } = medidas
  const molaDock = { stiffness: 320, damping: 22, mass: 0.2 }
  const tamanho = useSpring(useTransform(distancia, [-alcance, 0, alcance], [base, maximo, base]), molaDock)
  const subida = useSpring(useTransform(distancia, [-alcance, 0, alcance], [0, -alturaSubida, 0]), molaDock)

  useMotionValueEvent(distancia, 'change', (d) => setAtivo(Math.abs(d) < base / 2 + 4))

  const icone = (
    <span className="flex h-full w-full items-center justify-center rounded-[28%] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_rgba(0,0,0,0.35)]" style={{ background: item.fundo, color: item.corIcone }}>
      <item.icone className="h-[46%] w-[46%]" />
    </span>
  )

  return (
    <motion.div ref={referencia} style={{ width: tamanho, height: tamanho, y: subida }} className="relative flex-none">
      <AnimatePresence>
        {ativo && (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4 }}
            className={`pointer-events-none absolute -top-10 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold ${doApp ? 'card-elev text-ink' : 'vidro vidro-espesso text-white'}`}
          >
            {item.rotulo}
          </motion.span>
        )}
      </AnimatePresence>
      {item.para && item.novaAba
        ? <a href={item.para} target="_blank" rel="noopener noreferrer" aria-label={item.rotulo} className="block h-full w-full rounded-[28%] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5B921]">{icone}</a>
        : item.para
          ? <Link to={item.para} aria-label={item.rotulo} aria-current={item.ativo ? 'page' : undefined} className="block h-full w-full rounded-[28%] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5B921]">{icone}</Link>
          : <span role="img" aria-label={item.rotulo} className="block h-full w-full">{icone}</span>}
      {item.ativo && (
        <motion.span layoutId="dock-ativo" className={`absolute -bottom-2.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${doApp ? 'bg-ink' : 'bg-white'}`} transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
      )}
    </motion.div>
  )
}

export function Dock({ itens, tema = 'escuro', className = 'pt-10' }: { itens: ItemDock[]; tema?: 'escuro' | 'app'; className?: string }) {
  const ponteiroX = useMotionValue(Infinity)
  const pequena = useTelaPequena()
  const reduzirMovimento = useReducedMotion()
  const medidas: MedidasDock = pequena
    ? { base: 40, maximo: 60, alcance: 90, subida: 10 }
    : { base: 50, maximo: 84, alcance: 150, subida: 14 }
  const soltar = () => ponteiroX.set(Infinity)

  return (
    <div className={`flex justify-center ${className}`}>
      <div
        onPointerMove={(e) => {
          moverLuz(e)
          if (!reduzirMovimento) ponteiroX.set(e.clientX)
        }}
        onPointerLeave={soltar}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') soltar() }}
        onPointerCancel={soltar}
        style={{ height: medidas.base + 26, touchAction: 'pan-y' }}
        className={`${tema === 'app' ? 'glass-strong' : 'vidro'} flex max-w-full items-end gap-2 rounded-[26px] px-2.5 pb-3 sm:gap-3 sm:px-3`}
      >
        {itens.map((item) => <IconeDock key={item.rotulo} ponteiroX={ponteiroX} item={item} medidas={medidas} doApp={tema === 'app'} />)}
      </div>
    </div>
  )
}
