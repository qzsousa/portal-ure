import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { BookOpen, Eye, FolderCog, Link2, Loader2, Paperclip, Plus, Search, Trash2, X } from 'lucide-react'
import { linkPublicoTutorial } from '@/api/publico'
import { criarCategoriaTutorial, excluirCategoriaTutorial, listarCategoriasTutorial, listarTutoriais, type Tutorial, type TutorialCategoria } from '@/api/tutoriais'
import { Reveal } from '@/components/motion/Reveal'
import TutorialFormModal from '@/components/tutoriais/TutorialFormModal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { formatDate } from '@/utils/format'

const PAGE_SIZE = 12
const COR_PADRAO = '#081a33'

export default function TutoriaisView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const navigate = useNavigate()
  const reduzirMovimento = useReducedMotion()
  const [estado, setEstado] = useState({ loading: true, erro: '', items: [] as Tutorial[], total: 0 })
  const [page, setPage] = useState(1)
  const [busca, setBusca] = useState('')
  const [buscaAplicada, setBuscaAplicada] = useState('')
  const [categoriaAtiva, setCategoriaAtiva] = useState('')
  const [categorias, setCategorias] = useState<TutorialCategoria[]>([])
  const [catModal, setCatModal] = useState(false)
  const [novaCat, setNovaCat] = useState({ nome: '', cor: COR_PADRAO, descricao: '' })
  const [criandoCat, setCriandoCat] = useState(false)
  const [formAberto, setFormAberto] = useState(false)

  const carregar = useCallback(async () => {
    setEstado((e) => ({ ...e, loading: true, erro: '' }))
    try {
      const res = await listarTutoriais({ q: buscaAplicada || undefined, categoriaId: categoriaAtiva || undefined, page, limit: PAGE_SIZE })
      setEstado({ loading: false, erro: '', items: res.data, total: res.meta.total })
    } catch (e) {
      const msg = apiError(e, 'Não foi possível carregar os tutoriais.')
      setEstado((s) => ({ ...s, loading: false, erro: msg }))
      ui.error(msg)
    }
  }, [buscaAplicada, categoriaAtiva, page])

  const carregarCategorias = useCallback(async () => {
    try {
      setCategorias(await listarCategoriasTutorial())
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível carregar as categorias.'))
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { void carregarCategorias() }, [carregarCategorias])
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); setBuscaAplicada(busca.trim()) }, 300)
    return () => clearTimeout(t)
  }, [busca])

  function selecionarCategoria(id: string) {
    if (categoriaAtiva === id) return
    setCategoriaAtiva(id)
    setPage(1)
  }

  async function copiarLink(t: Tutorial) {
    try {
      await navigator.clipboard.writeText(linkPublicoTutorial(t.id))
      ui.success(`Link público de "${t.titulo}" copiado!`)
    } catch {
      ui.error('Não foi possível copiar o link.')
    }
  }

  async function criarCategoria() {
    if (!novaCat.nome.trim()) { ui.error('Informe o nome da categoria.'); return }
    setCriandoCat(true)
    try {
      await criarCategoriaTutorial({ nome: novaCat.nome.trim(), cor: novaCat.cor || undefined, descricao: novaCat.descricao.trim() || undefined })
      ui.success('Categoria criada.')
      setNovaCat({ nome: '', cor: novaCat.cor, descricao: '' })
      await carregarCategorias()
    } catch (e) {
      ui.error(apiError(e, 'Falha ao criar a categoria.'))
    } finally {
      setCriandoCat(false)
    }
  }

  async function excluirCategoria(c: TutorialCategoria) {
    if (!window.confirm(`Excluir a categoria "${c.nome}"?`)) return
    try {
      await excluirCategoriaTutorial(c.id)
      ui.success('Categoria excluída.')
      if (categoriaAtiva === c.id) setCategoriaAtiva('')
      await carregarCategorias()
      setPage(1)
      await carregar()
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível excluir a categoria.'))
    }
  }

  const temFiltro = !!buscaAplicada || !!categoriaAtiva

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow"><BookOpen className="h-3.5 w-3.5" /> Base de conhecimento</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Tutoriais</h1>
            <p className="mt-1 text-sm text-ink-soft">Guias e passo a passo da equipe de TI.</p>
          </div>
          {auth.isAdmin && <button type="button" onClick={() => setFormAberto(true)} className="btn btn-primary ds-reflexo"><Plus className="h-4 w-4" /> Novo tutorial</button>}
        </header>
      </Reveal>

      <div className="card flex flex-col gap-2 p-3 sm:flex-row">
        <label className="relative block flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10 pr-9" placeholder="Buscar por título, subtítulo ou conteúdo..." aria-label="Buscar tutorial" />
          {busca && <button type="button" onClick={() => setBusca('')} className="absolute right-2 top-1/2 flex h-7 min-h-0 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-faint" aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
        </label>
        {auth.isAdmin && <button type="button" onClick={() => setCatModal(true)} className="btn btn-outline"><FolderCog className="h-4 w-4" /> Gerenciar categorias</button>}
      </div>

      <LayoutGroup id="chips-tutoriais">
        <div className="flex flex-wrap gap-1.5">
          {[{ id: '', nome: 'Todas', cor: null as string | null, totalTutoriais: null as number | null }, ...categorias].map((c) => {
            const ativo = categoriaAtiva === c.id
            return (
              <button key={c.id || 'todas'} type="button" aria-pressed={ativo} onClick={() => selecionarCategoria(c.id)} className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${ativo ? 'text-[#081A33]' : 'text-ink-soft hover:text-ink'}`}>
                {ativo && <motion.span layoutId="chip-tutorial-ativo" className="absolute inset-0 rounded-full" style={{ background: 'linear-gradient(135deg, #FFE9B3, #F5B921 55%, #D99A0B)' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                {c.id && <span className="relative h-2 w-2 rounded-full" style={{ background: c.cor || COR_PADRAO }} />}
                <span className="relative">{c.nome}{c.totalTutoriais != null ? ` (${c.totalTutoriais})` : ''}</span>
              </button>
            )
          })}
        </div>
      </LayoutGroup>

      {estado.erro && <div className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{estado.erro}</div>}

      {estado.loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-40" />)}</div>
      ) : estado.items.length === 0 && !estado.erro ? (
        <div className="card flex flex-col items-center gap-1 p-10 text-center">
          <strong className="text-ink">Nenhum tutorial encontrado.</strong>
          <span className="text-sm text-ink-soft">{temFiltro ? 'Tente ajustar a busca ou escolher outra categoria.' : 'Quando a equipe publicar o primeiro tutorial, ele aparecerá aqui.'}</span>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {estado.items.map((t, i) => (
            <motion.article
              key={t.id}
              role="link"
              tabIndex={0}
              onClick={() => navigate(`/tutoriais/${t.id}`)}
              onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/tutoriais/${t.id}`) }}
              initial={reduzirMovimento ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.03 }}
              className="card card-hover flex cursor-pointer flex-col gap-2 p-4"
            >
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--campo-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft">
                <span className="h-2 w-2 rounded-full" style={{ background: t.categoria.cor || COR_PADRAO }} /> {t.categoria.nome}
              </span>
              <h2 className="text-base font-extrabold leading-snug text-ink">{t.titulo}</h2>
              {t.subtitulo && <p className="line-clamp-2 text-sm text-ink-soft">{t.subtitulo}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-ink-faint">
                <span>{t.criadoPor}</span>
                <span>{formatDate(t.createdAt)}</span>
                <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {t.visualizacoes}</span>
                {t.anexos.length > 0 && <span className="flex items-center gap-1"><Paperclip className="h-3.5 w-3.5" /> {t.anexos.length}</span>}
                <button type="button" onClick={(e) => { e.stopPropagation(); void copiarLink(t) }} className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-full px-2 font-semibold text-blue hover:bg-blue-soft" title="Copiar link público (abre sem login)">
                  <Link2 className="h-3.5 w-3.5" /> Link público
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      {estado.total > 0 && <div className="card px-4 py-3"><PaginationBar page={page} pageSize={PAGE_SIZE} total={estado.total} onChange={setPage} /></div>}

      <BaseModal titulo="Gerenciar categorias" aberto={catModal} fechar={() => setCatModal(false)}>
        <div className="space-y-4">
          {categorias.length ? (
            <ul className="space-y-1.5">
              {categorias.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-xl bg-[var(--campo-bg)] px-3 py-2">
                  <span className="h-4 w-4 flex-none rounded-md" style={{ background: c.cor || COR_PADRAO }} />
                  <span className="min-w-0 flex-1 text-sm">
                    <strong className="block text-ink">{c.nome}</strong>
                    <span className="text-xs text-ink-soft">{c.totalTutoriais} tutorial(is){c.descricao ? ` — ${c.descricao}` : ''}</span>
                  </span>
                  <button type="button" onClick={() => void excluirCategoria(c)} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" aria-label={`Excluir categoria ${c.nome}`}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-faint">Nenhuma categoria cadastrada.</p>}
          <div className="space-y-2 border-t border-line pt-4">
            <h3 className="text-sm font-bold text-ink">Nova categoria</h3>
            <div className="flex gap-2">
              <input value={novaCat.nome} onChange={(e) => setNovaCat((c) => ({ ...c, nome: e.target.value }))} className="input" placeholder="Nome *" aria-label="Nome da categoria" />
              <input type="color" value={novaCat.cor} onChange={(e) => setNovaCat((c) => ({ ...c, cor: e.target.value }))} className="h-11 w-12 cursor-pointer rounded-xl border border-[var(--card-borda)] bg-transparent" title="Cor da categoria" aria-label="Cor da categoria" />
            </div>
            <input value={novaCat.descricao} onChange={(e) => setNovaCat((c) => ({ ...c, descricao: e.target.value }))} className="input" placeholder="Descrição (opcional)" aria-label="Descrição da categoria" />
            <button type="button" disabled={criandoCat} onClick={() => void criarCategoria()} className="btn btn-primary">{criandoCat && <Loader2 className="h-4 w-4 animate-spin" />} Adicionar categoria</button>
          </div>
        </div>
      </BaseModal>

      {formAberto && (
        <TutorialFormModal
          categorias={categorias}
          fechar={() => setFormAberto(false)}
          salvo={() => { setPage(1); void carregar(); void carregarCategorias() }}
          categoriaCriada={(c) => { setCategorias((l) => (l.some((x) => x.id === c.id) ? l : [...l, c])); void carregarCategorias() }}
        />
      )}
    </div>
  )
}
