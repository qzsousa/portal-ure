import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Dices, FileUp, Loader2, Paperclip, Sparkles, X } from 'lucide-react'
import BaseModal from '@/components/ui/BaseModal'
import {
  atualizarEquipamento, buscarEspecificacoesModelo, criarEquipamento, listarCatalogoCompleto, listarUnidadesResumo,
  removerAnexoBoletim, type EquipamentoPayload, type ItemLista,
} from '@/api/sce'
import { useEquipamentoModalConfig, type EquipamentoCampoConfig } from '@/composables/useEquipamentoModalConfig'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { getEspecificacoesPorModelo } from '@/utils/catalogoModelos'
import type { Equipamento } from '@/types'

const STATUS_OPCOES = ['Disponível', 'Manutenção', 'Quebrado', 'Emprestado', 'Extraviado']
const OUTRO = '__OUTRO__'
const ANEXO_MAX_MB = 8
const ANEXO_EXTENSOES = ['.pdf', '.jpg', '.jpeg', '.png', '.webp']
const MARCADOR_EXTRA = /^\[extra:([^\]]+)\]\s?(.*)$/
const CAMPOS_SPEC = ['sistemaOperacional', 'processador', 'memoriaRAM', 'armazenamento'] as const
const MODO_LEITURA_MSG = 'Sua unidade tem acesso somente de visualização aos equipamentos compartilhados com a escola principal.'

interface Formulario {
  unidade: string
  categoria: string
  marca: string
  modelo: string
  patrimonio: string
  justificativaPatrimonio: string
  numeroEtiqueta: string
  numeroSerie: string
  justificativaNumeroSerie: string
  status: string
  vinculadoBlueMonitor: string
  numeroChamadoManutencao: string
  descricaoQuebrado: string
  boletimOcorrencia: string
  justificativaVerificacao: string
  sistemaOperacional: string
  processador: string
  memoriaRAM: string
  armazenamento: string
  tamanhoTela: string
  responsavelAtual: string
  observacoes: string
}

const VAZIO: Formulario = {
  unidade: '', categoria: '', marca: '', modelo: '', patrimonio: '', justificativaPatrimonio: '', numeroEtiqueta: '',
  numeroSerie: '', justificativaNumeroSerie: '', status: 'Disponível', vinculadoBlueMonitor: 'Não', numeroChamadoManutencao: '',
  descricaoQuebrado: '', boletimOcorrencia: '', justificativaVerificacao: '', sistemaOperacional: '', processador: '',
  memoriaRAM: '', armazenamento: '', tamanhoTela: '', responsavelAtual: '', observacoes: '',
}

function separarExtras(texto: string) {
  const base: string[] = []
  const valores: Record<string, string> = {}
  for (const linha of String(texto ?? '').split('\n')) {
    const m = linha.match(MARCADOR_EXTRA)
    if (m) valores[`extra:${m[1]}`] = m[2] ?? ''
    else base.push(linha)
  }
  return { base: base.join('\n').trim(), valores }
}

function arquivoParaBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const resultado = String(reader.result || '')
      const virgula = resultado.indexOf(',')
      resolve(virgula >= 0 ? resultado.slice(virgula + 1) : resultado)
    }
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

function Campo({ rotulo, obrigatorio, opcional, cheio, dica, children }: { rotulo: string; obrigatorio?: boolean; opcional?: boolean; cheio?: boolean; dica?: ReactNode; children: ReactNode }) {
  return (
    <motion.div layout="position" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`field ${cheio ? 'sm:col-span-2' : ''}`}>
      <label>
        {rotulo}{obrigatorio ? ' *' : ''}
        {opcional && <span className="ml-1 font-normal text-ink-faint">(opcional)</span>}
      </label>
      {children}
      {dica && <p className="text-[11.5px] leading-relaxed text-ink-faint">{dica}</p>}
    </motion.div>
  )
}

interface Props {
  aberto: boolean
  item: Equipamento | null
  fechar: () => void
  salvo: () => void
}

export default function EquipamentoFormModal({ aberto, item, fechar, salvo }: Props) {
  const auth = useAuthStore()
  const ui = useUiStore()
  const cfg = useEquipamentoModalConfig()
  const nivel = auth.user?.nivel
  const somenteLeitura = auth.somenteLeituraEquipamentos
  const editando = item !== null

  const [form, setForm] = useState<Formulario>(VAZIO)
  const [custom, setCustom] = useState({ categoria: '', marca: '', modelo: '' })
  const [extras, setExtras] = useState<Record<string, string>>({})
  const [unidades, setUnidades] = useState<string[]>([])
  const [catalogo, setCatalogo] = useState<ItemLista[]>([])
  const [carregandoBase, setCarregandoBase] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroLocal, setErroLocal] = useState('')
  const [anexoArquivo, setAnexoArquivo] = useState<File | null>(null)
  const [anexoJaSalvo, setAnexoJaSalvo] = useState('')
  const [anexoDescartado, setAnexoDescartado] = useState('')
  const [erroAnexo, setErroAnexo] = useState('')
  const [buscandoSpecs, setBuscandoSpecs] = useState(false)
  const [specsDoModelo, setSpecsDoModelo] = useState(false)
  const inputAnexo = useRef<HTMLInputElement>(null)
  const tokenSpecs = useRef(0)

  const set = <K extends keyof Formulario>(chave: K, valor: Formulario[K]) => setForm((f) => ({ ...f, [chave]: valor }))
  const visivel = (chave: string) => cfg.visivel(chave) && cfg.permitidoPara(chave, nivel ?? null)
  const rotulo = (chave: string, padrao: string) => cfg.rotulo(chave) || padrao
  const perguntasExtras = cfg.perguntasExtras.filter((c) => c.ativo && cfg.permitidoPara(c.chave, nivel))

  useEffect(() => {
    let vivo = true
    setCarregandoBase(true)
    Promise.all([listarUnidadesResumo(), listarCatalogoCompleto()])
      .then(([u, c]) => {
        if (!vivo) return
        setUnidades(u.map((x) => x.nome).sort((a, b) => a.localeCompare(b, 'pt-BR')))
        setCatalogo(c)
      })
      .catch(() => {})
      .finally(() => { if (vivo) setCarregandoBase(false) })
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    if (!aberto) return
    tokenSpecs.current++
    setErroLocal('')
    setErroAnexo('')
    setBuscandoSpecs(false)
    setSpecsDoModelo(false)
    setAnexoArquivo(null)
    setAnexoDescartado('')
    setCustom({ categoria: '', marca: '', modelo: '' })
    if (item) {
      const sep = separarExtras(item.observacoes || '')
      setExtras(sep.valores)
      setAnexoJaSalvo(item.boletimOcorrenciaAnexoUrl || '')
      setForm({
        unidade: item.unidade, categoria: item.categoria, marca: item.marca, modelo: item.modelo,
        patrimonio: item.patrimonio || '', justificativaPatrimonio: item.justificativaPatrimonio || '',
        numeroEtiqueta: item.numeroEtiqueta || '', numeroSerie: item.numeroSerie || '',
        justificativaNumeroSerie: item.justificativaNumeroSerie || '', status: item.status || 'Disponível',
        vinculadoBlueMonitor: (item.vinculadoBlueMonitor || '').toLowerCase() === 'sim' ? 'Sim' : 'Não',
        numeroChamadoManutencao: item.numeroChamadoManutencao || '', descricaoQuebrado: item.descricaoQuebrado || '',
        boletimOcorrencia: item.boletimOcorrencia || '', justificativaVerificacao: item.justificativaVerificacao || '',
        sistemaOperacional: item.sistemaOperacional || '', processador: item.processador || '', memoriaRAM: item.memoriaRAM || '',
        armazenamento: item.armazenamento || '', tamanhoTela: item.tamanhoTela || '', responsavelAtual: item.responsavelAtual || '',
        observacoes: sep.base,
      })
    } else {
      setExtras({})
      setAnexoJaSalvo('')
      setForm({ ...VAZIO, unidade: nivel === 'ADMIN' ? '' : auth.user?.filial || '' })
    }
  }, [aberto, item])

  const statusOpcoes = item?.status && !STATUS_OPCOES.includes(item.status) ? [...STATUS_OPCOES, item.status] : STATUS_OPCOES
  const extraviado = form.status === 'Extraviado'
  const categorias = useMemo(() => [...new Set(catalogo.map((i) => i.categoria))].sort(), [catalogo])
  const marcas = useMemo(() => (form.categoria ? [...new Set(catalogo.filter((i) => i.categoria === form.categoria).map((i) => i.marca))].sort() : []), [catalogo, form.categoria])
  const modelos = useMemo(() => (form.categoria && form.marca ? [...new Set(catalogo.filter((i) => i.categoria === form.categoria && i.marca === form.marca).map((i) => i.modelo))].sort() : []), [catalogo, form.categoria, form.marca])
  const valorCategoria = form.categoria === OUTRO ? custom.categoria.trim() : form.categoria
  const valorMarca = form.marca === OUTRO ? custom.marca.trim() : form.marca
  const valorModelo = form.modelo === OUTRO ? custom.modelo.trim() : form.modelo
  const temBoletim = !!anexoArquivo || !!anexoJaSalvo
  const nomeAnexo = anexoArquivo?.name || (anexoJaSalvo ? (anexoJaSalvo.split('/').pop() || anexoJaSalvo).replace(/^[0-9a-f-]{36}-/, '') : '')

  function trocarStatus(novo: string) {
    if (form.status === 'Extraviado' && novo !== 'Extraviado') {
      setAnexoArquivo(null)
      if (anexoJaSalvo) setAnexoDescartado(anexoJaSalvo)
      setAnexoJaSalvo('')
      setForm((f) => ({ ...f, status: novo, boletimOcorrencia: '' }))
    } else set('status', novo)
  }

  async function trocarModelo(modelo: string) {
    setForm((f) => ({ ...f, modelo, ...Object.fromEntries(CAMPOS_SPEC.map((c) => [c, ''])) }))
    setSpecsDoModelo(false)
    const token = ++tokenSpecs.current
    if (!modelo || modelo === OUTRO) return
    const local = getEspecificacoesPorModelo(modelo)
    if (local) {
      setForm((f) => ({ ...f, ...Object.fromEntries(CAMPOS_SPEC.map((c) => [c, local[c]])) }))
      setSpecsDoModelo(true)
      return
    }
    setBuscandoSpecs(true)
    try {
      const specs = await buscarEspecificacoesModelo(modelo)
      if (token !== tokenSpecs.current || !specs) return
      setForm((f) => ({ ...f, ...Object.fromEntries(CAMPOS_SPEC.filter((c) => specs[c]).map((c) => [c, specs[c]])) }))
      setSpecsDoModelo(true)
    } catch {
      return
    } finally {
      if (token === tokenSpecs.current) setBuscandoSpecs(false)
    }
  }

  function gerarNumeroSerie() {
    const d = new Date()
    const data = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    const aleatorio = Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('')
    setForm((f) => ({ ...f, numeroSerie: `SCE-${data}-${aleatorio}`, justificativaNumeroSerie: '' }))
  }

  function escolherArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase()
    const problema = !ANEXO_EXTENSOES.includes(ext)
      ? `Formato não aceito. Envie ${ANEXO_EXTENSOES.join(', ')}.`
      : file.size > ANEXO_MAX_MB * 1024 * 1024 ? `Arquivo muito grande. O tamanho máximo é de ${ANEXO_MAX_MB}MB.` : ''
    if (problema) { setAnexoArquivo(null); setErroAnexo(problema); return }
    setErroAnexo('')
    setAnexoArquivo(file)
    setAnexoJaSalvo('')
    setAnexoDescartado('')
  }

  function removerAnexo() {
    if (anexoJaSalvo) setAnexoDescartado(anexoJaSalvo)
    setAnexoJaSalvo('')
    setAnexoArquivo(null)
    setErroAnexo('')
  }

  function validar(): string | null {
    if (!form.unidade) return 'Selecione a unidade escolar.'
    if (!valorCategoria) return 'Selecione (ou digite) a categoria.'
    if (!form.numeroSerie.trim() && !form.justificativaNumeroSerie.trim()) return 'Informe o número de série — ou justifique a ausência dele.'
    if (form.status === 'Quebrado' && !form.descricaoQuebrado.trim()) return 'Para o status "Quebrado", descreva o problema.'
    if (extraviado) {
      if (!temBoletim) return 'Para o status "Extraviado", anexe o Boletim de Ocorrência.'
      if (!form.boletimOcorrencia.trim()) return 'Informe o número do Boletim de Ocorrência.'
    }
    const faltando = perguntasExtras.find((p) => p.obrigatorio && !(extras[p.chave] ?? '').trim())
    if (faltando) return `Responda "${faltando.rotulo}" antes de salvar.`
    return null
  }

  function juntarExtras(base: string) {
    const linhas = [base.trim()].filter(Boolean)
    const chaves = new Set([...cfg.perguntasExtras.map((p) => p.chave), ...Object.keys(extras)])
    for (const chave of chaves) {
      const valor = (extras[chave] ?? '').trim()
      if (valor) linhas.push(`[${chave}] ${valor}`)
    }
    return linhas.join('\n')
  }

  async function salvar() {
    if (somenteLeitura) { setErroLocal(MODO_LEITURA_MSG); return }
    const problema = validar()
    if (problema) { setErroLocal(problema); return }
    setErroLocal('')
    setSalvando(true)
    try {
      const payload: EquipamentoPayload = {
        unidade: form.unidade,
        categoria: valorCategoria,
        marca: valorMarca,
        modelo: valorModelo,
        patrimonio: form.patrimonio.trim(),
        justificativaPatrimonio: form.justificativaPatrimonio.trim(),
        numeroEtiqueta: form.numeroEtiqueta.trim(),
        numeroSerie: form.numeroSerie.trim(),
        justificativaNumeroSerie: form.justificativaNumeroSerie.trim(),
        status: form.status,
        vinculadoBlueMonitor: form.vinculadoBlueMonitor,
        numeroChamadoManutencao: form.numeroChamadoManutencao.trim(),
        descricaoQuebrado: form.descricaoQuebrado.trim(),
        boletimOcorrencia: extraviado ? form.boletimOcorrencia.trim() : '',
        justificativaVerificacao: form.justificativaVerificacao.trim(),
        sistemaOperacional: form.sistemaOperacional.trim(),
        processador: form.processador.trim(),
        memoriaRAM: form.memoriaRAM.trim(),
        armazenamento: form.armazenamento.trim(),
        tamanhoTela: form.tamanhoTela.trim(),
        responsavelAtual: form.responsavelAtual.trim(),
        observacoes: juntarExtras(form.observacoes),
      }
      if (extraviado && anexoArquivo) {
        payload._anexoBoletim = { base64: await arquivoParaBase64(anexoArquivo), mimeType: anexoArquivo.type, fileName: anexoArquivo.name }
      }
      if (item) {
        const campos: Record<string, unknown> = {}
        const comparar: Array<keyof EquipamentoPayload> = [
          'categoria', 'marca', 'modelo', 'patrimonio', 'justificativaPatrimonio', 'numeroEtiqueta', 'numeroSerie',
          'justificativaNumeroSerie', 'status', 'vinculadoBlueMonitor', 'numeroChamadoManutencao', 'descricaoQuebrado',
          'boletimOcorrencia', 'justificativaVerificacao', 'sistemaOperacional', 'processador', 'memoriaRAM', 'armazenamento',
          'tamanhoTela', 'responsavelAtual', 'observacoes', 'unidade',
        ]
        for (const campo of comparar) {
          const novo = payload[campo] as string | undefined
          const original = (item as unknown as Record<string, string | null | undefined>)[campo]
          const mesmo = campo === 'vinculadoBlueMonitor'
            ? String(novo || 'Não').toLowerCase() === String(original || 'Não').toLowerCase()
            : String(novo || '') === String(original || '')
          if (!mesmo) campos[campo] = novo || ''
        }
        if (payload._anexoBoletim) campos._anexoBoletim = payload._anexoBoletim
        if (Object.keys(campos).length === 0 && !anexoDescartado) {
          ui.info('Nenhuma alteração para salvar.')
          fechar()
          return
        }
        if (Object.keys(campos).length > 0) await atualizarEquipamento(item.id, campos as Partial<EquipamentoPayload>)
        if (anexoDescartado) await removerAnexoBoletim(item.id, anexoDescartado)
        ui.success('Equipamento atualizado.')
      } else {
        await criarEquipamento(payload)
        ui.success('Equipamento cadastrado.')
      }
      salvo()
      fechar()
    } catch (e) {
      setErroLocal(apiError(e, 'Falha ao salvar o equipamento.'))
    } finally {
      setSalvando(false)
    }
  }

  function campoExtra(p: EquipamentoCampoConfig) {
    const valor = extras[p.chave] ?? ''
    const mudar = (v: string) => setExtras((e) => ({ ...e, [p.chave]: v }))
    if (p.tipo === 'textarea') return <textarea value={valor} onChange={(e) => mudar(e.target.value)} className="input min-h-20" placeholder={p.ajuda || 'Responda...'} />
    if (p.tipo === 'opcoes') {
      return (
        <select value={valor} onChange={(e) => mudar(e.target.value)} className="input">
          <option value="" disabled>Selecione...</option>
          {cfg.opcoesDe(p).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )
    }
    return <input value={valor} onChange={(e) => mudar(e.target.value)} className="input" placeholder={p.ajuda || 'Responda...'} />
  }

  return (
    <BaseModal
      titulo={editando ? `Editar — ${item?.modelo}` : 'Adicionar equipamento'}
      aberto={aberto}
      fechar={fechar}
      largura="max-w-3xl"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AnimatePresence>
            {erroLocal && (
              <motion.p initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} role="alert" className="text-sm font-semibold text-crit-text">{erroLocal}</motion.p>
            )}
          </AnimatePresence>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={fechar} className="btn btn-ghost">{somenteLeitura ? 'Fechar' : 'Cancelar'}</button>
            {!somenteLeitura && (
              <button type="button" disabled={salvando} onClick={() => void salvar()} className="btn btn-primary">
                {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
                {editando ? 'Salvar alterações' : 'Cadastrar equipamento'}
              </button>
            )}
          </div>
        </div>
      )}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {visivel('unidade') && (
            <Campo key="unidade" rotulo={rotulo('unidade', 'Unidade escolar')} obrigatorio={cfg.obrigatorio('unidade')}>
              {nivel === 'ADMIN' ? (
                <select value={form.unidade} onChange={(e) => set('unidade', e.target.value)} disabled={carregandoBase} className="input">
                  <option value="" disabled>{carregandoBase ? 'Carregando...' : 'Selecione...'}</option>
                  {unidades.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              ) : <input className="input" value={form.unidade} disabled />}
            </Campo>
          )}

          {visivel('status') && (
            <Campo key="status" rotulo={rotulo('status', 'Status')} obrigatorio={cfg.obrigatorio('status')}>
              <select value={form.status} onChange={(e) => trocarStatus(e.target.value)} className="input">
                {statusOpcoes.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Campo>
          )}

          {visivel('categoria') && (
            <Campo key="categoria" rotulo={rotulo('categoria', 'Categoria')} obrigatorio={cfg.obrigatorio('categoria')}>
              <select value={form.categoria} disabled={carregandoBase} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, categoria: v, marca: v === OUTRO ? OUTRO : '', modelo: v === OUTRO ? OUTRO : '' })) }} className="input">
                <option value="" disabled>Selecione...</option>
                {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value={OUTRO}>Outra (digitar manualmente)</option>
              </select>
              {form.categoria === OUTRO && <input value={custom.categoria} onChange={(e) => setCustom({ ...custom, categoria: e.target.value })} className="input mt-1.5" placeholder="Digite a categoria (ex.: Impressora)" />}
            </Campo>
          )}

          {visivel('marca') && (
            <Campo key="marca" rotulo={rotulo('marca', 'Marca')}>
              <select value={form.marca} disabled={!form.categoria} onChange={(e) => { const v = e.target.value; setForm((f) => ({ ...f, marca: v, modelo: v === OUTRO ? OUTRO : '' })) }} className="input">
                <option value="">{form.categoria ? '— Sem marca —' : 'Escolha a categoria primeiro'}</option>
                {marcas.map((m) => <option key={m} value={m}>{m}</option>)}
                <option value={OUTRO}>Outra (digitar manualmente)</option>
              </select>
              {form.marca === OUTRO && <input value={custom.marca} onChange={(e) => setCustom({ ...custom, marca: e.target.value })} className="input mt-1.5" placeholder="Digite a marca" />}
            </Campo>
          )}

          {visivel('modelo') && (
            <Campo key="modelo" rotulo={rotulo('modelo', 'Modelo')}>
              <select value={form.modelo} disabled={!form.categoria || form.marca === OUTRO} onChange={(e) => void trocarModelo(e.target.value)} className="input">
                <option value="">{form.marca ? '— Sem modelo —' : 'Escolha a marca primeiro'}</option>
                {modelos.map((m) => <option key={m} value={m}>{m}</option>)}
                {form.marca && form.marca !== OUTRO && <option value={OUTRO}>Outro (digitar manualmente)</option>}
              </select>
              {form.modelo === OUTRO && <input value={custom.modelo} onChange={(e) => setCustom({ ...custom, modelo: e.target.value })} className="input mt-1.5" placeholder="Digite o modelo" />}
            </Campo>
          )}

          {visivel('patrimonio') && (
            <Campo key="patrimonio" rotulo={rotulo('patrimonio', 'Patrimônio')}>
              <input value={form.patrimonio} onChange={(e) => set('patrimonio', e.target.value)} className="input" placeholder="Opcional" />
              {!form.patrimonio.trim() && <input value={form.justificativaPatrimonio} onChange={(e) => set('justificativaPatrimonio', e.target.value)} className="input mt-1.5" placeholder="Justificativa da ausência do patrimônio *" />}
            </Campo>
          )}

          {visivel('numeroEtiqueta') && (
            <Campo key="etiqueta" rotulo={rotulo('numeroEtiqueta', 'Nº da etiqueta')} dica="Controle interno da escola — não substitui o patrimônio nem o nº de série.">
              <input value={form.numeroEtiqueta} onChange={(e) => set('numeroEtiqueta', e.target.value)} className="input" placeholder="Etiqueta colocada pela escola" />
            </Campo>
          )}

          {visivel('numeroSerie') && (
            <Campo key="serie" rotulo={rotulo('numeroSerie', 'Nº de série')} obrigatorio={cfg.obrigatorio('numeroSerie')}>
              <div className="flex gap-2">
                <input value={form.numeroSerie} onChange={(e) => set('numeroSerie', e.target.value)} className="input min-w-0 flex-1" placeholder="Se não houver, justifique abaixo" />
                <motion.button type="button" whileTap={{ rotate: 180, scale: 0.9 }} onClick={gerarNumeroSerie} className="btn btn-outline flex-none px-3" title="Gerar um número de série provisório">
                  <Dices className="h-4 w-4" /> Gerar
                </motion.button>
              </div>
              {!form.numeroSerie.trim() && <input value={form.justificativaNumeroSerie} onChange={(e) => set('justificativaNumeroSerie', e.target.value)} className="input mt-1.5" placeholder="Justificativa da ausência do nº de série *" />}
            </Campo>
          )}

          {visivel('vinculadoBlueMonitor') && (
            <Campo key="blue" rotulo={rotulo('vinculadoBlueMonitor', 'Vinculado no BlueMonitor?')}>
              <select value={form.vinculadoBlueMonitor} onChange={(e) => set('vinculadoBlueMonitor', e.target.value)} className="input">
                <option value="Não">Não</option>
                <option value="Sim">Sim</option>
              </select>
            </Campo>
          )}

          {visivel('numeroChamadoManutencao') && form.status === 'Manutenção' && (
            <Campo key="chamado" rotulo={rotulo('numeroChamadoManutencao', 'Nº do chamado de manutenção')}>
              <input value={form.numeroChamadoManutencao} onChange={(e) => set('numeroChamadoManutencao', e.target.value)} className="input" placeholder="Ex.: CH-20260916-0004" />
            </Campo>
          )}

          {visivel('justificativaVerificacao') && form.status === 'Em verificação' && (
            <Campo key="verif" cheio rotulo={rotulo('justificativaVerificacao', 'Justificativa da verificação')} obrigatorio={cfg.obrigatorio('justificativaVerificacao')}>
              <textarea value={form.justificativaVerificacao} onChange={(e) => set('justificativaVerificacao', e.target.value)} className="input min-h-20" placeholder="Por que o equipamento está em verificação" />
            </Campo>
          )}

          {visivel('descricaoQuebrado') && form.status === 'Quebrado' && (
            <Campo key="quebrado" cheio rotulo={rotulo('descricaoQuebrado', 'Descrição do problema')} obrigatorio>
              <textarea value={form.descricaoQuebrado} onChange={(e) => set('descricaoQuebrado', e.target.value)} className="input min-h-20" placeholder="O que aconteceu com o equipamento?" />
            </Campo>
          )}

          {visivel('boletimOcorrencia') && extraviado && (
            <Campo key="bo" cheio rotulo={rotulo('boletimOcorrencia', 'Boletim de Ocorrência')} obrigatorio dica={`PDF, JPG, PNG ou WEBP — até ${ANEXO_MAX_MB}MB. O anexo é obrigatório: sem ele o SCE recusa o cadastro.`}>
              <input value={form.boletimOcorrencia} onChange={(e) => set('boletimOcorrencia', e.target.value)} className="input" placeholder="Nº do B.O. (ex.: B.O. 1234/2026)" />
              <input ref={inputAnexo} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={escolherArquivo} />
              {nomeAnexo ? (
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--card-borda)] bg-[var(--campo-bg)] px-3 py-2 text-sm">
                  <Paperclip className="h-4 w-4 text-blue" />
                  <span className="min-w-0 flex-1 truncate text-ink">{nomeAnexo}</span>
                  {!anexoArquivo && <span className="rounded-full bg-good-soft px-2 py-0.5 text-[10px] font-bold text-good-text">já anexado</span>}
                  <button type="button" onClick={removerAnexo} className="icon-button h-8 min-h-0 w-8" title="Remover anexo"><X className="h-4 w-4" /></button>
                </div>
              ) : (
                <button type="button" disabled={somenteLeitura} onClick={() => inputAnexo.current?.click()} className="btn btn-outline mt-1.5 border-dashed">
                  <FileUp className="h-4 w-4" /> Anexar boletim *
                </button>
              )}
              {erroAnexo && <p className="text-xs font-semibold text-crit-text">{erroAnexo}</p>}
            </Campo>
          )}

          {valorModelo && visivel('detalhesTecnicos') && (
            <motion.div key="specs-titulo" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 border-t border-line pt-4 sm:col-span-2">
              <span className="text-sm font-bold text-ink">Detalhes do equipamento</span>
              {buscandoSpecs
                ? <span className="flex items-center gap-1 text-xs text-ink-faint"><Loader2 className="h-3 w-3 animate-spin" /> buscando especificações...</span>
                : specsDoModelo && (form.sistemaOperacional || form.processador) && (
                  <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-dark">
                    <Sparkles className="h-3 w-3" /> preenchido pelo modelo {valorModelo}
                  </motion.span>
                )}
            </motion.div>
          )}
          {valorModelo && visivel('detalhesTecnicos') && ([
            ['sistemaOperacional', 'Sistema operacional', 'Ex.: Windows 11 / Windows 10'],
            ['processador', 'Processador', 'Ex.: i5-1135G7'],
            ['memoriaRAM', 'Memória RAM', 'Ex.: 8 GB DDR4'],
            ['armazenamento', 'Armazenamento', 'Ex.: SSD M.2 256 GB'],
            ['tamanhoTela', 'Tamanho da tela', 'Ex.: 14"'],
          ] as Array<[keyof Formulario, string, string]>).map(([chave, r, ph]) => (
            <Campo key={chave} rotulo={r} opcional>
              <input value={form[chave]} onChange={(e) => set(chave, e.target.value)} className="input" placeholder={ph} />
            </Campo>
          ))}
          {valorModelo && visivel('detalhesTecnicos') && visivel('responsavelAtual') && (
            <Campo key="responsavel" rotulo={rotulo('responsavelAtual', 'Responsável atual')}>
              <input value={form.responsavelAtual} onChange={(e) => set('responsavelAtual', e.target.value)} className="input" placeholder="Quem está usando o equipamento" />
            </Campo>
          )}

          {visivel('observacoes') && (
            <Campo key="obs" cheio rotulo={rotulo('observacoes', 'Observações')}>
              <textarea value={form.observacoes} onChange={(e) => set('observacoes', e.target.value)} className="input min-h-20" placeholder="Opcional" />
            </Campo>
          )}

          {perguntasExtras.length > 0 && (
            <motion.div key="extras-titulo" layout="position" className="border-t border-line pt-4 text-sm font-bold text-ink sm:col-span-2">Perguntas adicionais</motion.div>
          )}
          {perguntasExtras.map((p) => (
            <Campo key={p.chave} rotulo={p.rotulo} obrigatorio={p.obrigatorio} opcional={!p.obrigatorio} cheio={p.tipo === 'textarea'} dica={p.ajuda && p.tipo !== 'textarea' ? p.ajuda : undefined}>
              {campoExtra(p)}
            </Campo>
          ))}
        </AnimatePresence>
      </div>
    </BaseModal>
  )
}
