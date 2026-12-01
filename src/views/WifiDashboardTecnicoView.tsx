import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Building2, Plus, Radio, Search, Wifi } from 'lucide-react'
import { listarVisitasWifi, type VisitaWifiApi } from '@/api/wifi'
import DetalheVisitaWifi, { Selo, formatarDataVisita } from '@/components/wifi/DetalheVisitaWifi'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import StatCard from '@/components/ui/StatCard'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'

export default function WifiDashboardTecnicoView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const [carregando, setCarregando] = useState(true)
  const [visitas, setVisitas] = useState<VisitaWifiApi[]>([])
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState<VisitaWifiApi | null>(null)

  useEffect(() => {
    listarVisitasWifi()
      .then((todas) => {
        const nome = auth.user?.nome || ''
        setVisitas(nome ? todas.filter((v) => v.tecnico === nome) : todas)
      })
      .catch((e) => { ui.error(apiError(e, 'Não foi possível carregar as visitas.')); setVisitas([]) })
      .finally(() => setCarregando(false))
  }, [])

  const filtradas = useMemo(() => {
    const b = busca.toLowerCase().trim()
    return b ? visitas.filter((v) => String(v.escola || '').toLowerCase().includes(b)) : visitas
  }, [busca, visitas])
  const totalAps = visitas.reduce((t, v) => t + (Number(v.totalAps) || 0), 0)
  const totalSem = visitas.reduce((t, v) => t + (Number(v.salasSemAp) || 0), 0)
  const escolas = new Set(visitas.map((v) => String(v.escola || '').trim().toLowerCase())).size

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><Wifi className="h-3.5 w-3.5" /> Access Points</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Meus levantamentos</h1>
            <p className="mt-1 text-sm text-ink-soft">Visitas registradas por você.</p>
          </div>
          <button type="button" onClick={() => navigate('/wifi')} className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Novo levantamento</button>
        </header>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Visitas" value={carregando ? '…' : visitas.length} tone="green"><Wifi className="h-5 w-5" /></StatCard>
        <StatCard label="APs instalados" value={carregando ? '…' : totalAps} tone="blue"><Radio className="h-5 w-5" /></StatCard>
        <StatCard label="Salas sem AP" value={carregando ? '…' : totalSem} tone="yellow"><AlertTriangle className="h-5 w-5" /></StatCard>
        <StatCard label="Escolas" value={carregando ? '…' : escolas} tone="purple"><Building2 className="h-5 w-5" /></StatCard>
      </div>

      <label className="relative block max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar escola…" aria-label="Buscar escola" />
      </label>

      {carregando ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28" />)}</div>
      ) : filtradas.length === 0 ? (
        <div className="card p-10 text-center text-ink-faint">Nenhum levantamento encontrado.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtradas.map((v, i) => (
            <motion.button
              key={v.id}
              type="button"
              onClick={() => setAberta(v)}
              initial={reduzirMovimento ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.03 }}
              className="card card-hover flex flex-col gap-2 p-4 text-left"
            >
              <div className="flex items-start justify-between gap-2">
                <strong className="text-ink">{v.escola}</strong>
                <span className="whitespace-nowrap text-xs text-ink-faint">{formatarDataVisita(v.dataVisita)}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <Selo tom="info">{v.totalAps} APs</Selo>
                <Selo tom="warn">{v.salasSemAp} sem AP</Selo>
                {!!v.apsOn && <Selo tom="ok">{v.apsOn} ON</Selo>}
                {!!v.apsOff && <Selo tom="warn">{v.apsOff} OFF</Selo>}
                {!!v.apsDown && <Selo tom="bad">{v.apsDown} DOWN</Selo>}
              </div>
              {v.rackCond && <span className="text-xs text-ink-soft">Rack: {v.rackCond}</span>}
            </motion.button>
          ))}
        </div>
      )}

      <BaseModal
        titulo={aberta?.escola || 'Detalhes'}
        aberto={!!aberta}
        fechar={() => setAberta(null)}
        largura="max-w-2xl"
        footer={aberta && <div className="flex justify-end"><button type="button" onClick={() => navigate(`/wifi?id=${aberta.id}`)} className="btn btn-primary">Editar levantamento</button></div>}
      >
        {aberta && <DetalheVisitaWifi visita={aberta} />}
      </BaseModal>
    </div>
  )
}
