import { useState, type ChangeEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Paperclip, Plus, Undo2, X } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import {
  arquivoParaBase64, atualizarTutorial, criarCategoriaTutorial, criarTutorial,
  type AtualizarTutorialPayload, type Tutorial, type TutorialAnexoNovo, type TutorialCategoria,
} from '@/api/tutoriais'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { ACCEPT_ANEXO, LIMITE_ANEXO_TEXTO, MAX_ANEXOS, validarArquivo } from '@/utils/anexos'

interface Props {
  tutorial?: Tutorial | null
  categorias: TutorialCategoria[]
  fechar: () => void
  salvo: () => void
  categoriaCriada?: (c: TutorialCategoria) => void
}

export default function TutorialFormModal({ tutorial = null, categorias, fechar, salvo, categoriaCriada }: Props) {
  const ui = useUiStore()
  const editando = tutorial !== null
  const [form, setForm] = useState({
    titulo: tutorial?.titulo ?? '',
    subtitulo: tutorial?.subtitulo ?? '',
    conteudo: tutorial?.conteudo ?? '',
    categoriaId: tutorial?.categoriaId ?? '',
  })
  const anexosAtuais = tutorial?.anexos ?? []
  const [removerIds, setRemoverIds] = useState<string[]>([])
  const [novos, setNovos] = useState<TutorialAnexoNovo[]>([])
  const [novaCatAberta, setNovaCatAberta] = useState(false)
  const [novaCat, setNovaCat] = useState({ nome: '', cor: '#081a33', descricao: '' })
  const [criandoCat, setCriandoCat] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroLocal, setErroLocal] = useState('')

  const mantidos = anexosAtuais.filter((a) => !removerIds.includes(a.id)).length

  async function escolherArquivos(e: ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files || [])
    e.target.value = ''
    let total = mantidos + novos.length
    const lidos: TutorialAnexoNovo[] = []
    for (const f of arquivos) {
      if (total >= MAX_ANEXOS) { ui.error(`Máximo de ${MAX_ANEXOS} anexos por tutorial.`); break }
      const problema = validarArquivo(f)[0]
      if (problema) { ui.error(problema); continue }
      try {
        lidos.push({ nome: f.name, tipo: f.type || undefined, base64: await arquivoParaBase64(f) })
        total++
      } catch {
        ui.error(`Não foi possível ler o arquivo "${f.name}".`)
      }
    }
    if (lidos.length) setNovos((l) => [...l, ...lidos])
  }

  async function criarCategoria() {
    if (!novaCat.nome.trim()) { ui.error('Informe o nome da categoria.'); return }
    setCriandoCat(true)
    try {
      const criada = await criarCategoriaTutorial({ nome: novaCat.nome.trim(), cor: novaCat.cor || undefined, descricao: novaCat.descricao.trim() || undefined })
      ui.success('Categoria criada.')
      setForm((f) => ({ ...f, categoriaId: criada.id }))
      categoriaCriada?.(criada)
      setNovaCatAberta(false)
      setNovaCat({ nome: '', cor: '#081a33', descricao: '' })
    } catch (err) {
      ui.error(apiError(err, 'Falha ao criar a categoria.'))
    } finally {
      setCriandoCat(false)
    }
  }

  async function salvar() {
    const problema = !form.titulo.trim() ? 'Informe o título do tutorial.' : !form.categoriaId ? 'Selecione a categoria.' : !form.conteudo.trim() ? 'Escreva o conteúdo do tutorial.' : ''
    if (problema) { setErroLocal(problema); return }
    setErroLocal('')
    setSalvando(true)
    try {
      if (tutorial) {
        const payload: AtualizarTutorialPayload = { titulo: form.titulo.trim(), subtitulo: form.subtitulo.trim(), conteudo: form.conteudo, categoriaId: form.categoriaId }
        if (novos.length) payload.anexosNovos = novos
        if (removerIds.length) payload.removerAnexoIds = removerIds
        await atualizarTutorial(tutorial.id, payload)
      } else {
        await criarTutorial({ titulo: form.titulo.trim(), subtitulo: form.subtitulo.trim() || undefined, conteudo: form.conteudo, categoriaId: form.categoriaId, anexos: novos.length ? novos : undefined })
      }
      ui.success('Tutorial salvo.')
      salvo()
      fechar()
    } catch (err) {
      ui.error(apiError(err, 'Falha ao salvar tutorial.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <BaseModal
      titulo={editando ? 'Editar tutorial' : 'Novo tutorial'}
      aberto
      fechar={fechar}
      largura="max-w-2xl"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          {erroLocal ? <p role="alert" className="text-sm font-semibold text-crit-text">{erroLocal}</p> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={fechar} className="btn btn-ghost">Cancelar</button>
            <button type="button" disabled={salvando} onClick={() => void salvar()} className="btn btn-primary">
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />} {editando ? 'Salvar alterações' : 'Publicar tutorial'}
            </button>
          </div>
        </div>
      )}
    >
      <div className="space-y-4">
        <div className="field">
          <label htmlFor="tut-titulo">Título *</label>
          <input id="tut-titulo" value={form.titulo} onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))} className="input" placeholder="Ex.: Como resetar a senha do e-mail institucional" />
        </div>
        <div className="field">
          <label htmlFor="tut-subtitulo">Subtítulo <span className="font-normal text-ink-faint">(opcional)</span></label>
          <input id="tut-subtitulo" value={form.subtitulo} onChange={(e) => setForm((f) => ({ ...f, subtitulo: e.target.value }))} className="input" placeholder="Resumo curto exibido nos cartões" />
        </div>
        <div className="field">
          <label htmlFor="tut-categoria">Categoria *</label>
          <div className="flex gap-2">
            <select id="tut-categoria" value={form.categoriaId} onChange={(e) => setForm((f) => ({ ...f, categoriaId: e.target.value }))} className="input">
              <option value="" disabled>Selecione...</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <button type="button" onClick={() => setNovaCatAberta((a) => !a)} className="btn btn-outline shrink-0"><Plus className="h-4 w-4" /> Nova categoria</button>
          </div>
          <AnimatePresence>
            {novaCatAberta && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-2 space-y-2 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3">
                  <div className="flex gap-2">
                    <input value={novaCat.nome} onChange={(e) => setNovaCat((c) => ({ ...c, nome: e.target.value }))} className="input" placeholder="Nome da categoria *" aria-label="Nome da nova categoria" />
                    <input type="color" value={novaCat.cor} onChange={(e) => setNovaCat((c) => ({ ...c, cor: e.target.value }))} className="h-11 w-12 cursor-pointer rounded-xl border border-[var(--card-borda)] bg-transparent" title="Cor da categoria" aria-label="Cor da nova categoria" />
                  </div>
                  <input value={novaCat.descricao} onChange={(e) => setNovaCat((c) => ({ ...c, descricao: e.target.value }))} className="input" placeholder="Descrição (opcional)" aria-label="Descrição da nova categoria" />
                  <div className="flex gap-2">
                    <button type="button" disabled={criandoCat} onClick={() => void criarCategoria()} className="btn btn-primary min-h-10">{criandoCat && <Loader2 className="h-4 w-4 animate-spin" />} Criar</button>
                    <button type="button" disabled={criandoCat} onClick={() => setNovaCatAberta(false)} className="btn btn-ghost min-h-10">Cancelar</button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="field">
          <label htmlFor="tut-conteudo">Conteúdo *</label>
          <textarea id="tut-conteudo" value={form.conteudo} onChange={(e) => setForm((f) => ({ ...f, conteudo: e.target.value }))} className="input min-h-48" rows={10} placeholder="Escreva o passo a passo, uma linha por etapa..." />
          <p className="text-[11.5px] text-ink-faint">As quebras de linha são preservadas na exibição.</p>
        </div>
        <div className="field">
          <label htmlFor="tut-anexos">Anexos <span className="font-normal text-ink-faint">(opcional — até {MAX_ANEXOS} arquivos, {LIMITE_ANEXO_TEXTO})</span></label>
          <input id="tut-anexos" type="file" multiple accept={ACCEPT_ANEXO} onChange={(e) => void escolherArquivos(e)} className="input py-2" />
          {(anexosAtuais.length > 0 || novos.length > 0) && (
            <ul className="space-y-1.5">
              {anexosAtuais.map((a) => {
                const removido = removerIds.includes(a.id)
                return (
                  <li key={a.id} className={`flex items-center gap-2 rounded-xl bg-[var(--campo-bg)] px-3 py-2 text-sm ${removido ? 'opacity-60' : ''}`}>
                    <Paperclip className="h-3.5 w-3.5 text-ink-faint" />
                    <span className={`min-w-0 flex-1 truncate ${removido ? 'line-through' : 'text-ink'}`}>{a.nome}</span>
                    {removido && <span className="rounded-full bg-crit-soft px-2 text-[10px] font-bold text-crit-text">Será removido</span>}
                    <button type="button" onClick={() => setRemoverIds((l) => (removido ? l.filter((x) => x !== a.id) : [...l, a.id]))} className="icon-button h-7 min-h-0 w-7" aria-label={removido ? `Desfazer remoção de ${a.nome}` : `Remover ${a.nome}`}>
                      {removido ? <Undo2 className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    </button>
                  </li>
                )
              })}
              {novos.map((n, i) => (
                <li key={`novo-${i}`} className="flex items-center gap-2 rounded-xl bg-[var(--campo-bg)] px-3 py-2 text-sm">
                  <Paperclip className="h-3.5 w-3.5 text-ink-faint" />
                  <span className="min-w-0 flex-1 truncate text-ink">{n.nome}</span>
                  <span className="rounded-full bg-good/15 px-2 text-[10px] font-bold text-good">Novo</span>
                  <button type="button" onClick={() => setNovos((l) => l.filter((_, j) => j !== i))} className="icon-button h-7 min-h-0 w-7" aria-label={`Remover ${n.nome}`}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </BaseModal>
  )
}
