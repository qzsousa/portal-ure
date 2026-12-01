import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Copy, Inbox, KeyRound, Lock, Pencil, Plus, Search, UserPlus, Users, UserX, X } from 'lucide-react'
import {
  atualizarUsuario, criarUsuario, desativarUsuario, gerarCodigoPrimeiroAcesso, gerarSenhaProvisoria, listarEscolas, listarUsuarios,
} from '@/api/usuarios'
import { getFormularioPublico, type FormularioCategoria } from '@/api/publico'
import { Reveal } from '@/components/motion/Reveal'
import BaseModal from '@/components/ui/BaseModal'
import PaginationBar from '@/components/ui/PaginationBar'
import StatusPill from '@/components/ui/StatusPill'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { apiError } from '@/utils/apiError'
import { ehCategoriaComLiberacao } from '@/utils/tecnicos'
import { montarEscopo, rotuloPerfil, type Nivel, type User } from '@/types'

const PAGE_SIZE = 10
const LIMITE_USUARIOS_UNIDADE = 2

const PERFIS: Array<{ valor: Nivel; rotulo: string }> = [
  { valor: 'ADMIN', rotulo: 'Administrador' },
  { valor: 'TECNICO', rotulo: 'Técnico' },
  { valor: 'GESTOR', rotulo: 'Gestor' },
  { valor: 'VISUALIZADOR', rotulo: 'Visualizador' },
]

const ROTAS_COM_ROTULO: Array<{ valor: string; rotulo: string }> = [
  { valor: 'chamados', rotulo: 'Chamados' },
  { valor: 'dashboard', rotulo: 'Painel' },
  { valor: 'equipamentos', rotulo: 'Equipamentos e manutenção' },
  { valor: 'escolas', rotulo: 'Unidades escolares' },
  { valor: 'tutoriais', rotulo: 'Tutoriais' },
  { valor: 'feedback', rotulo: 'Elogios e avaliações' },
  { valor: 'usuarios', rotulo: 'Usuários' },
  { valor: 'formulario', rotulo: 'Configurações e formulário' },
  { valor: 'inventario', rotulo: 'Inventário' },
  { valor: 'encaminhamentos', rotulo: 'Encaminhamentos' },
  { valor: 'notificacoes', rotulo: 'Notificações' },
]

interface Filtros { search: string; status: string; nivel: Nivel | ''; filial: string }
const FILTROS_VAZIOS: Filtros = { search: '', status: '', nivel: '', filial: '' }

interface FormUsuario { nome: string; email: string; nivel: Nivel; filial: string; status: 'ATIVO' | 'INATIVO' }

interface GrupoTipos { chave: string; nome: string; tipos: Array<{ rotulo: string; valor: string }> }

function separarUnidades(filial: string | null | undefined): string[] {
  const lista = String(filial ?? '').split(',').map((u) => u.trim()).filter(Boolean)
  return lista.length ? lista : ['']
}

function alternar(lista: string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]
}

function CaixaMarcavel({ marcado, rotulo, alternar: aoAlternar }: { marcado: boolean; rotulo: string; alternar: () => void }) {
  return (
    <label className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${marcado ? 'border-accent/60 bg-accent/10 text-ink' : 'border-[var(--card-borda)] text-ink-soft hover:text-ink'}`}>
      <input type="checkbox" checked={marcado} onChange={aoAlternar} className="h-4 w-4 accent-[#F5B921]" />
      <span>{rotulo}</span>
    </label>
  )
}

export default function UsuariosView() {
  const auth = useAuthStore()
  const ui = useUiStore()
  const reduzirMovimento = useReducedMotion()
  const isAdmin = auth.user?.nivel === 'ADMIN'
  const isGestor = auth.user?.nivel === 'GESTOR'

  const [estado, setEstado] = useState({ loading: true, erro: '', items: [] as User[], total: 0 })
  const [page, setPage] = useState(1)
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS)
  const [busca, setBusca] = useState('')
  const [escolas, setEscolas] = useState<string[]>([])
  const [categorias, setCategorias] = useState<FormularioCategoria[]>([])
  const [ativosDaUnidade, setAtivosDaUnidade] = useState<number | null>(null)

  const [modalAberto, setModalAberto] = useState(false)
  const [editando, setEditando] = useState<User | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [form, setForm] = useState<FormUsuario>({ nome: '', email: '', nivel: 'GESTOR', filial: '', status: 'ATIVO' })
  const [unidades, setUnidades] = useState<string[]>([''])
  const [escopoMarcado, setEscopoMarcado] = useState<string[]>([])
  const [rotasMarcadas, setRotasMarcadas] = useState<string[]>([])
  const [codigoModal, setCodigoModal] = useState<{ email: string; codigo: string } | null>(null)
  const [senhaModal, setSenhaModal] = useState<{ email: string; senha: string } | null>(null)

  const perfisDisponiveis = isAdmin ? PERFIS : PERFIS.filter((p) => p.valor === 'VISUALIZADOR')
  const vagasUsadas = ativosDaUnidade === null ? null : Math.max(0, ativosDaUnidade - 1)
  const limiteAtingido = isGestor && vagasUsadas !== null && vagasUsadas >= LIMITE_USUARIOS_UNIDADE
  const temFiltroAtivo = !!(filtros.search || filtros.status || filtros.nivel || filtros.filial)

  const carregar = useCallback(async () => {
    setEstado((e) => ({ ...e, loading: true, erro: '' }))
    try {
      const res = await listarUsuarios({ ...filtros, page, limit: PAGE_SIZE })
      setEstado({ loading: false, erro: '', items: res.data, total: res.meta.total })
    } catch {
      setEstado((e) => ({ ...e, loading: false, erro: 'Não foi possível carregar os usuários.' }))
    }
  }, [filtros, page])

  const carregarVagas = useCallback(async () => {
    if (!isGestor) { setAtivosDaUnidade(null); return }
    try {
      const res = await listarUsuarios({ status: 'ATIVO', page: 1, limit: 1 })
      setAtivosDaUnidade(res.meta.total)
    } catch {
      setAtivosDaUnidade(null)
    }
  }, [isGestor])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    void carregarVagas()
    listarEscolas().then(setEscolas).catch(() => setEscolas([]))
    getFormularioPublico().then(setCategorias).catch(() => setCategorias([]))
  }, [carregarVagas])

  function filtrar(parcial: Partial<Filtros>) {
    setPage(1)
    setFiltros((f) => ({ ...f, ...parcial }))
  }

  function limparFiltros() {
    setBusca('')
    setPage(1)
    setFiltros(FILTROS_VAZIOS)
  }

  const gruposTipos = useMemo<GrupoTipos[]>(() => categorias.map((cat) => {
    const primeira = (cat.perguntas ?? []).filter((p) => p.tipo === 'OPCOES' && p.ativa).sort((a, b) => a.ordem - b.ordem)[0]
    const rotulos = (primeira?.opcoes ?? []).map((o) => o.rotulo).filter(Boolean)
    return {
      chave: cat.chave,
      nome: cat.nome,
      tipos: rotulos.length
        ? rotulos.map((rotulo) => ({ rotulo, valor: montarEscopo(cat.chave, rotulo) }))
        : [{ rotulo: `Todos os chamados de ${cat.nome}`, valor: montarEscopo(cat.chave, '') }],
    }
  }), [categorias])

  const gruposComLiberacao = gruposTipos.filter((g) => ehCategoriaComLiberacao(g.chave)).map((g) => g.nome)
  const podeDefinirEscopo = isAdmin && (form.nivel === 'TECNICO' || form.nivel === 'ADMIN')
  const unidadesPreenchidas = unidades.map((u) => u.trim()).filter(Boolean)
  const temUnidadeDisponivel = escolas.some((e) => !unidadesPreenchidas.includes(e))
  const unidadePreenchida = form.nivel === 'ADMIN' || (form.nivel === 'TECNICO' ? unidadesPreenchidas.length > 0 : !!form.filial)

  function opcoesUnidade(indice: number): string[] {
    const outras = unidades.filter((_, i) => i !== indice).map((u) => u.trim())
    return escolas.filter((e) => e === unidades[indice] || !outras.includes(e))
  }

  function podeEditarAlvo(u: User) {
    return isAdmin || u.nivel === 'VISUALIZADOR'
  }

  function trocarNivel(nivel: Nivel) {
    setForm((f) => ({ ...f, nivel }))
    if (!(isAdmin && (nivel === 'TECNICO' || nivel === 'ADMIN'))) setEscopoMarcado([])
  }

  function abrirCriar() {
    setEditando(null)
    setForm({ nome: '', email: '', nivel: isGestor ? 'VISUALIZADOR' : 'GESTOR', filial: isGestor ? auth.user?.filial || '' : '', status: 'ATIVO' })
    setUnidades([''])
    setEscopoMarcado([])
    setRotasMarcadas([])
    setModalAberto(true)
  }

  function abrirEditar(u: User) {
    setEditando(u)
    setForm({ nome: u.nome, email: u.email, nivel: u.nivel, filial: u.filial, status: u.status === 'ATIVO' ? 'ATIVO' : 'INATIVO' })
    setUnidades(u.nivel === 'TECNICO' ? separarUnidades(u.filial) : [''])
    setEscopoMarcado([...(u.escopoTipos ?? [])])
    setRotasMarcadas([...(u.rotasPermitidas ?? [])])
    setModalAberto(true)
  }

  function filialDoFormulario(): string {
    if (form.nivel === 'ADMIN') return 'URE Leste 3'
    if (form.nivel === 'TECNICO') return unidadesPreenchidas.join(', ')
    return form.filial
  }

  async function salvar() {
    setSalvando(true)
    try {
      const escopo = podeDefinirEscopo ? escopoMarcado : undefined
      const rotas = isAdmin ? rotasMarcadas : undefined
      if (editando) {
        await atualizarUsuario(editando.id, {
          nome: form.nome,
          nivel: form.nivel,
          filial: filialDoFormulario(),
          status: form.status,
          ...(escopo ? { escopoTipos: escopo } : {}),
          ...(rotas ? { rotasPermitidas: rotas } : {}),
        })
        ui.success('Usuário atualizado.')
        setModalAberto(false)
      } else {
        const criado = await criarUsuario({
          email: form.email.trim().toLowerCase(),
          nome: form.nome.trim(),
          nivel: form.nivel,
          filial: filialDoFormulario(),
          ...(escopo ? { escopoTipos: escopo } : {}),
          ...(rotas ? { rotasPermitidas: rotas } : {}),
        })
        setModalAberto(false)
        setCodigoModal({ email: criado.email, codigo: criado.codigoPrimeiroAcesso })
      }
      await carregar()
      await carregarVagas()
    } catch (e) {
      ui.error(apiError(e, 'Falha ao salvar usuário.'))
    } finally {
      setSalvando(false)
    }
  }

  async function novoCodigo(u: User) {
    try {
      const r = await gerarCodigoPrimeiroAcesso(u.email)
      setCodigoModal({ email: u.email, codigo: r.codigo })
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível gerar o código de acesso.'))
    }
  }

  async function novaSenha(u: User) {
    try {
      const r = await gerarSenhaProvisoria(u.email)
      setSenhaModal({ email: u.email, senha: r.senha })
    } catch (e) {
      ui.error(apiError(e, 'Não foi possível gerar a senha provisória.'))
    }
  }

  async function desativar(u: User) {
    if (!window.confirm(`Desativar ${u.nome} (${u.email})?`)) return
    try {
      await desativarUsuario(u.id)
      ui.success('Usuário desativado.')
      await carregar()
      await carregarVagas()
    } catch {
      ui.error('Não foi possível desativar o usuário.')
    }
  }

  function copiar(texto: string, mensagem: string) {
    void navigator.clipboard.writeText(texto)
    ui.success(mensagem)
  }

  function fecharCredencial() {
    setCodigoModal(null)
    setSenhaModal(null)
  }

  const contaPorCategoria = Object.fromEntries(gruposTipos.map((g) => [g.chave, g.tipos.filter((t) => escopoMarcado.includes(t.valor)).length]))

  return (
    <div className="space-y-5 pb-28">
      <Reveal>
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow"><Users className="h-3.5 w-3.5" /> Acesso</span>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.045em] text-ink">Usuários</h1>
            <p className="mt-1 text-sm text-ink-soft">{isAdmin ? 'Contas de toda a rede, perfis e permissões.' : `Usuários de ${auth.user?.filial || 'sua unidade'}.`}</p>
          </div>
          <button
            type="button"
            onClick={abrirCriar}
            disabled={limiteAtingido}
            title={limiteAtingido ? `Limite de ${LIMITE_USUARIOS_UNIDADE} usuários por unidade atingido` : undefined}
            className="btn btn-primary ds-reflexo"
          >
            <UserPlus className="h-4 w-4" /> Novo usuário
          </button>
        </header>
      </Reveal>

      {isGestor && (
        <div className={`card px-4 py-3 text-sm ${limiteAtingido ? 'border-crit/40 text-crit-text' : 'text-ink-soft'}`} role="status">
          {limiteAtingido ? (
            <><strong>Limite de {LIMITE_USUARIOS_UNIDADE} usuários por unidade atingido.</strong> Desative um usuário da lista para liberar uma vaga.</>
          ) : vagasUsadas !== null ? (
            <>Sua unidade pode ter até <strong className="text-ink">{LIMITE_USUARIOS_UNIDADE} usuários</strong> além de você. Em uso: <strong className="text-ink">{vagasUsadas} de {LIMITE_USUARIOS_UNIDADE}</strong>.</>
          ) : (
            <><strong className="text-ink">Não foi possível contar os usuários da unidade.</strong> O cadastro continua liberado — o servidor valida no envio.</>
          )}
        </div>
      )}

      <Reveal>
        <form
          onSubmit={(e) => { e.preventDefault(); filtrar({ search: busca }) }}
          className={`card grid gap-2 p-3 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-[2fr_1fr_1.4fr_1fr_auto]' : 'lg:grid-cols-[2fr_1fr_1fr_auto]'}`}
        >
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} className="input pl-10" placeholder="Buscar por nome ou e-mail... (Enter)" aria-label="Buscar usuário" />
          </label>
          <select value={filtros.nivel} onChange={(e) => filtrar({ nivel: e.target.value as Nivel | '' })} className="input" aria-label="Perfil">
            <option value="">Perfil: Todos</option>
            {PERFIS.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
          </select>
          {isAdmin && (
            <select value={filtros.filial} onChange={(e) => filtrar({ filial: e.target.value })} className="input" aria-label="Unidade">
              <option value="">Unidade: Todas</option>
              {escolas.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          )}
          <select value={filtros.status} onChange={(e) => filtrar({ status: e.target.value })} className="input" aria-label="Status">
            <option value="">Status: Todos</option>
            <option value="ATIVO">Ativo</option>
            <option value="INATIVO">Inativo</option>
          </select>
          {temFiltroAtivo ? (
            <button type="button" onClick={limparFiltros} className="btn btn-outline"><X className="h-4 w-4" /> Limpar</button>
          ) : <span className="hidden lg:block" />}
        </form>
      </Reveal>

      {estado.erro && <div className="card border-crit/40 px-4 py-3 text-sm text-crit-text">{estado.erro}</div>}

      <Reveal>
        <section className="card overflow-hidden">
          <div className="thin-scrollbar overflow-x-auto">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Unidade</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {estado.loading && Array.from({ length: 5 }).map((_, i) => <tr key={`sk-${i}`}><td colSpan={6}><div className="skeleton h-6" /></td></tr>)}
                {!estado.loading && estado.items.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center gap-2 py-14 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Inbox className="h-6 w-6" /></span>
                        <p className="font-bold text-ink">Nenhum usuário encontrado.</p>
                      </div>
                    </td>
                  </tr>
                )}
                {!estado.loading && estado.items.map((u, i) => {
                  const lista = separarUnidades(u.filial)
                  return (
                    <motion.tr key={u.id} initial={reduzirMovimento ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: i * 0.02 }}>
                      <td><strong className="text-ink">{u.nome}</strong></td>
                      <td className="text-ink-soft">{u.email}</td>
                      <td>{rotuloPerfil(u.nivel)}</td>
                      <td className="max-w-[300px]">
                        <div className="flex flex-wrap items-center gap-1">
                          {lista.length > 1
                            ? lista.map((un) => <span key={un} className="rounded-full bg-blue-soft px-2 py-0.5 text-[11px] font-semibold text-blue">{un}</span>)
                            : <span className="text-ink">{u.filial || '—'}</span>}
                          {!!u.escopoTipos?.length && (
                            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent-text" title={`Restrito a ${u.escopoTipos.length} tipo(s) de chamado, de todas as escolas`}>
                              {u.escopoTipos.length} {u.escopoTipos.length === 1 ? 'tipo' : 'tipos'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td><StatusPill status={u.status === 'ATIVO' ? 'Ativo' : 'Inativo'} /></td>
                      <td>
                        {podeEditarAlvo(u) && (
                          <div className="flex items-center justify-end gap-0.5">
                            <button type="button" onClick={() => abrirEditar(u)} className="icon-button h-8 min-h-0 w-8" title="Editar" aria-label={`Editar ${u.nome}`}><Pencil className="h-4 w-4" /></button>
                            {isAdmin && u.primeiroLogin === false && (
                              <button type="button" onClick={() => void novaSenha(u)} className="icon-button h-8 min-h-0 w-8" title="Gerar senha provisória" aria-label={`Gerar senha provisória para ${u.nome}`}><Lock className="h-4 w-4" /></button>
                            )}
                            {isAdmin && (
                              <button type="button" onClick={() => void novoCodigo(u)} className="icon-button h-8 min-h-0 w-8" title="Novo código de acesso" aria-label={`Novo código de acesso para ${u.nome}`}><KeyRound className="h-4 w-4" /></button>
                            )}
                            <button type="button" onClick={() => void desativar(u)} className="icon-button h-8 min-h-0 w-8 hover:!text-crit" title="Desativar" aria-label={`Desativar ${u.nome}`}><UserX className="h-4 w-4" /></button>
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-4 py-3">
            <PaginationBar page={page} pageSize={PAGE_SIZE} total={estado.total} onChange={setPage} />
          </div>
        </section>
      </Reveal>

      <BaseModal
        titulo={editando ? `Editar ${editando.nome}` : 'Novo usuário'}
        aberto={modalAberto}
        fechar={() => setModalAberto(false)}
        largura="max-w-2xl"
        footer={(
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalAberto(false)} className="btn btn-ghost">Cancelar</button>
            <button
              type="button"
              disabled={salvando || !form.nome || (!editando && !form.email) || !unidadePreenchida}
              onClick={() => void salvar()}
              className="btn btn-primary"
            >
              {editando ? 'Salvar alterações' : 'Criar usuário'}
            </button>
          </div>
        )}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="u-nome">Nome completo</label>
            <input id="u-nome" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} className="input" placeholder="Nome e sobrenome" />
          </div>
          <div className="field">
            <label htmlFor="u-email">E-mail</label>
            <input id="u-email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="input" type="email" placeholder="nome@educacao.sp.gov.br" disabled={!!editando} />
          </div>
          <div className="field sm:col-span-2">
            <label htmlFor="u-perfil">Perfil</label>
            <select id="u-perfil" value={form.nivel} onChange={(e) => trocarNivel(e.target.value as Nivel)} className="input" disabled={isGestor}>
              {perfisDisponiveis.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
            </select>
            <p className="text-[11.5px] leading-relaxed text-ink-faint">
              {isAdmin && (
                <>
                  <strong>Administrador</strong>: acesso total (portal, usuários, configurações) · <strong>Técnico</strong>: atende uma ou mais unidades
                  (chamados, equipamentos e manutenção) · <strong>Gestor</strong>: gere chamados e equipamentos da unidade ·{' '}
                </>
              )}
              <strong>Visualizador</strong>: mesmas funções do Gestor na unidade, <em>sem</em> apagar usuários/equipamentos
            </p>
          </div>

          {!isGestor && form.nivel === 'TECNICO' ? (
            <div className="field sm:col-span-2">
              <label>Unidades escolares</label>
              {unidades.map((un, i) => (
                <div key={i} className="flex gap-2">
                  <select value={un} onChange={(e) => setUnidades((l) => l.map((x, j) => (j === i ? e.target.value : x)))} className="input" aria-label={`Unidade ${i + 1}`}>
                    <option value="" disabled>Selecione a unidade...</option>
                    {opcoesUnidade(i).map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                  {unidades.length > 1 && (
                    <button type="button" onClick={() => setUnidades((l) => l.filter((_, j) => j !== i))} className="icon-button" title="Remover esta unidade" aria-label={`Remover unidade ${i + 1}`}><X className="h-4 w-4" /></button>
                  )}
                </div>
              ))}
              <button type="button" disabled={!temUnidadeDisponivel} onClick={() => setUnidades((l) => [...l, ''])} className="btn btn-outline self-start border-dashed">
                <Plus className="h-4 w-4" /> Adicionar mais uma unidade
              </button>
              <p className="text-[11.5px] text-ink-faint">O técnico verá chamados e equipamentos de todas as unidades marcadas.</p>
              {!escolas.length && <p className="text-[11.5px] font-semibold text-crit-text">Não foi possível carregar a lista de unidades — recarregue a página para tentar de novo.</p>}
            </div>
          ) : (
            <div className="field">
              <label htmlFor="u-unidade">Unidade escolar</label>
              {!isGestor && form.nivel !== 'ADMIN' ? (
                <select id="u-unidade" value={form.filial} onChange={(e) => setForm((f) => ({ ...f, filial: e.target.value }))} className="input">
                  <option value="" disabled>Selecione a unidade...</option>
                  {escolas.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              ) : (
                <input id="u-unidade" className="input" value={form.nivel === 'ADMIN' ? 'URE Leste 3' : form.filial} disabled />
              )}
            </div>
          )}

          {editando && (
            <div className="field">
              <label htmlFor="u-status">Status</label>
              <select id="u-status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'ATIVO' | 'INATIVO' }))} className="input">
                <option value="ATIVO">Ativo</option>
                <option value="INATIVO">Inativo</option>
              </select>
            </div>
          )}

          {podeDefinirEscopo && (
            <fieldset className="field rounded-2xl border border-[var(--card-borda)] p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-bold text-ink">Tipos de chamado que este usuário atende</legend>
              <p className={`rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${escopoMarcado.length ? 'bg-accent/10 text-ink' : 'bg-[var(--campo-bg)] text-ink-soft'}`}>
                {escopoMarcado.length ? (
                  <>
                    <strong>Restrito a {escopoMarcado.length} {escopoMarcado.length === 1 ? 'tipo' : 'tipos'}.</strong> Vai ver e receber chamado destes tipos em{' '}
                    <strong>todas as escolas</strong> — a unidade escolhida acima deixa de valer para chamados. Os demais tipos ficam ocultos e ele não entra na fila de
                    encaminhamento deles.
                    {gruposComLiberacao.length > 0 && <> Marcar <strong>{gruposComLiberacao.join(' e ')}</strong> é também o que libera esta pessoa para <strong>receber</strong> esses chamados.</>}
                  </>
                ) : (
                  <>
                    <strong>Sem restrição.</strong> Vai ver chamado de qualquer tipo, das escolas do campo Unidade.
                    {gruposComLiberacao.length > 0 && <> <strong>{gruposComLiberacao.join(' e ')}</strong> é a exceção: não recebe chamado dessas categorias sem marcar a caixa abaixo.</>}
                  </>
                )}
              </p>
              {!gruposTipos.length && <p className="text-[11.5px] font-semibold text-crit-text">Não foi possível carregar os tipos do formulário — o usuário ficará sem restrição. Recarregue a página para tentar de novo.</p>}
              {gruposTipos.map((g) => (
                <div key={g.chave} className="space-y-1.5">
                  <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                    {g.nome}
                    {contaPorCategoria[g.chave] > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-accent-ink">{contaPorCategoria[g.chave]}</span>}
                  </span>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {g.tipos.map((t) => <CaixaMarcavel key={t.valor} marcado={escopoMarcado.includes(t.valor)} rotulo={t.rotulo} alternar={() => setEscopoMarcado((l) => alternar(l, t.valor))} />)}
                  </div>
                </div>
              ))}
            </fieldset>
          )}

          {isAdmin && (
            <fieldset className="field rounded-2xl border border-[var(--card-borda)] p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-bold text-ink">Telas que este usuário pode abrir</legend>
              <p className={`rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${rotasMarcadas.length ? 'bg-accent/10 text-ink' : 'bg-[var(--campo-bg)] text-ink-soft'}`}>
                {rotasMarcadas.length ? (
                  <>
                    <strong>Acesso restrito a {rotasMarcadas.length} {rotasMarcadas.length === 1 ? 'tela' : 'telas'}.</strong> O menu mostra só estas e, se ele digitar o
                    endereço de outra, volta para a tela inicial. O servidor também recusa: quem tentar abrir por fora recebe erro de acesso negado.
                  </>
                ) : (
                  <><strong>Sem restrição.</strong> Entra em todas as telas que o perfil permite.</>
                )}
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {ROTAS_COM_ROTULO.map((r) => <CaixaMarcavel key={r.valor} marcado={rotasMarcadas.includes(r.valor)} rotulo={r.rotulo} alternar={() => setRotasMarcadas((l) => alternar(l, r.valor))} />)}
              </div>
            </fieldset>
          )}
        </div>
      </BaseModal>

      <BaseModal titulo={senhaModal ? 'Senha provisória' : 'Código de primeiro acesso'} aberto={!!codigoModal || !!senhaModal} fechar={fecharCredencial}>
        {senhaModal ? (
          <div className="space-y-3 text-sm text-ink-soft">
            <p>
              Entregue esta senha a <strong className="text-ink">{senhaModal.email}</strong> e peça que entre com ela. A pessoa vai cair direto na troca e escolher a senha
              definitiva — essa aqui deixa de valer assim que ela trocar.
            </p>
            <div className="rounded-2xl border border-dashed border-accent/60 bg-accent/10 py-4 text-center font-mono text-2xl font-bold tracking-[0.12em] text-ink">{senhaModal.senha}</div>
            <p className="text-xs">
              <strong className="text-ink">Esta senha foi gerada agora.</strong> Se o pedido chegou por um chamado da unidade, você pode responder o próprio chamado com
              ela: em <strong className="text-ink">Chamados</strong>, abra o pedido de senha. O solicitante lê a resposta na consulta por protocolo.
            </p>
            <p className="text-xs">A senha antiga deixa de funcionar assim que esta é gerada, e as sessões abertas da pessoa são encerradas.</p>
            <button type="button" onClick={() => copiar(senhaModal.senha, 'Senha copiada.')} className="btn btn-outline"><Copy className="h-4 w-4" /> Copiar senha</button>
          </div>
        ) : codigoModal ? (
          <div className="space-y-3 text-sm text-ink-soft">
            <p>
              Entregue este código a <strong className="text-ink">{codigoModal.email}</strong>. Com ele, a pessoa cria a própria senha na tela de acesso — você não precisa
              gerar nem anotar senha nenhuma.
            </p>
            <div className="rounded-2xl border border-dashed border-accent/60 bg-accent/10 py-4 text-center font-mono text-2xl font-bold tracking-[0.12em] text-ink">{codigoModal.codigo}</div>
            <p className="text-xs">Vale por 24 horas e só pode ser usado uma vez. Gerar um novo código anula o anterior.</p>
            <p className="text-xs">
              Se o pedido chegou por um chamado da unidade, você pode responder o próprio chamado com este código: em <strong className="text-ink">Chamados</strong>, abra
              o pedido de senha e use “Responder com código de acesso”. O solicitante lê a resposta na consulta por protocolo.
            </p>
            <button type="button" onClick={() => copiar(codigoModal.codigo, 'Código copiado.')} className="btn btn-outline"><Copy className="h-4 w-4" /> Copiar código</button>
          </div>
        ) : null}
      </BaseModal>
    </div>
  )
}
