import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, X, Send } from 'lucide-react'

export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<{ role: string; text: string }[]>([{ role: 'assistant', text: 'Olá! Como posso ajudar?' }])
  const [input, setInput] = useState('')
  const send = () => {
    if (!input.trim()) return
    setMsgs((m) => [...m, { role: 'user', text: input }])
    setInput('')
    setTimeout(() => setMsgs((m) => [...m, { role: 'assistant', text: 'Recebido! (resposta simulada)' }]), 600)
  }
  return (
    <>
      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Fechar assistente' : 'Abrir assistente'} aria-expanded={open} className="fixed bottom-24 right-4 w-14 h-14 rounded-full bg-gold text-[#081A33] lg:bottom-6 lg:right-6 shadow-glow flex items-center justify-center z-40">
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-40 right-4 w-80 h-96 lg:bottom-24 lg:right-6 card flex flex-col z-40 shadow-lift">
            <div className="p-3 border-b border-border font-semibold text-ink-primary">CaféIA</div>
            <div className="flex-1 overflow-auto p-3 space-y-2">
              {msgs.map((m, i) => (
                <div key={i} className={`text-sm p-2 rounded-xl ${m.role === 'user' ? 'bg-blue-soft text-blue ml-6' : 'bg-surface-muted text-ink-secondary mr-6'}`}>{m.text}</div>
              ))}
            </div>
            <div className="p-2 border-t border-border flex gap-2">
              <input className="input" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') send() }} placeholder="Digite..." />
              <button onClick={send} className="btn btn-primary px-3" aria-label="Enviar mensagem" disabled={!input.trim()}><Send className="w-4 h-4" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
