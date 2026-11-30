import { motion, useReducedMotion } from 'framer-motion'

export function BlobBackground() {
  const reduzirMovimento = useReducedMotion()

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="ambient-grid absolute inset-0" />
      {!reduzirMovimento && (
        <>
          <motion.div
            animate={{ x: [0, 44, -18, 0], y: [0, -34, 20, 0], scale: [1, 1.08, 0.96, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -left-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-blue/20 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -48, 34, 0], y: [0, 42, -18, 0], scale: [1, 0.94, 1.08, 1] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -right-36 top-1/4 h-[30rem] w-[30rem] rounded-full bg-gold/20 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, 30, -42, 0], y: [0, -18, 32, 0] }}
            transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-[-9rem] left-1/3 h-80 w-80 rounded-full bg-purple/15 blur-3xl"
          />
        </>
      )}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgb(var(--bg-app)/0.82)_88%)]" />
    </div>
  )
}
