import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, ListTree, Loader2, Plus, RefreshCw, Search, Trash2, Users, X } from 'lucide-react'
import BaseAccordion from '@/components/ui/BaseAccordion'
import EquipamentoModalAdmin from '@/components/config/EquipamentoModalAdmin'
import FormularioAdmin from '@/components/config/FormularioAdmin'
import { Reveal } from '@/components/motion/Reveal'
import { listarCatalogo, removerItemCatalogo, type ItemLista } from '@/api/sce'
import { apiError } from '@/utils/apiError'
import { useUiStore } from '@/stores/ui'

type Secao = 'catalogo' | 'formulario' | 'usuarios'

export default function ConfiguracoesView() {
  const ui = useUiStore()
  const [abertas, setAbertas] = useState<Record<Secao, boolean>>({ catalogo: true, formulario: false, usuarios: false })
  const [catalogo, setCatalogo] = useState<ItemLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [erroAcao, setErroAcao] = useState('')
  const [busca, setBusca] = useState('')
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set())
  const [excluindo, setExcluindo] = useState(false)
  const [modalAberto, setModalAberto] = useState(false)

  const carregarCatalogo = useCallback(async (mostrarCarregamento = false) => {
    if (mostrarCarregamento) setCarregando(true)
    setErroCarga('')
    try {
      setCatalogo(await listarCatalogo())
    } catch (erro) {
      setErroCarga(apiError(erro, 'Não foi possível carregar o catálogo.'))
    } finally {
      if (mostrarCarregamento) setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregarCatalogo(true) }, [carregarCatalogo])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    if (!termo) return catalogo
    return catalogo.filter((item) => `${item.categoria} ${item.marca} ${item.modelo}`.toLocaleLowerCase('pt-BR').includes(termo))
  }, [busca, catalogo])
  const idsFiltrados = filtrados.flatMap((item) => item.id != null ? [item.id] : [])
  const todosFiltradosSelecionados = idsFiltrados.length > 0 && idsFiltrados.every((id) => selecionados.has(id))
  const alternarSecao = (secao: Secao) => setAbertas((atual) => ({ ...atual, [secao]: !atual[secao] }))
  const alternarSelecao = (id: number) => {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const excluirSelecionados = async () => {
    const ids = [...selecionados]
    if (!ids.length) return
    if (!window.confirm(`Excluir ${ids.length} ${ids.length === 1 ? 'item' : 'itens'} do catálogo? Equipamentos já cadastrados não serão apagados.`)) return
    setExcluindo(true)
    setErroAcao('')
    const resultados = await Promise.allSettled(ids.map((id) => removerItemCatalogo(id)))
    const falhas = ids.filter((_, indice) => resultados[indice]?.status === 'rejected')
    const sucesso = ids.length - falhas.length
    setSelecionados(new Set(falhas))
    await carregarCatalogo()
    if (sucesso) ui.success(`${sucesso} ${sucesso === 1 ? 'item excluído' : 'itens excluídos'} do catálogo.`)
    if (falhas.length) {
      const primeira = resultados.find((resultado) => resultado.status === 'rejected') as PromiseRejectedResult | undefined
      const mensagem = apiError(primeira?.reason, `${falhas.length} ${falhas.length === 1 ? 'item não pôde' : 'itens não puderam'} ser excluídos.`)
      setErroAcao(mensagem)
      ui.error(mensagem)
    }
    setExcluindo(false)
  }

  return (
    <div className="space-y-6">
      <Reveal>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Administração</p>
            <h1 className="mt-2 text-3xl font-bold text-ink">Configurações</h1>
            <p className="mt-2 text-sm text-ink-soft">Gerencie o inventário e o formulário público de chamados.</p>
          </div>
          <Link to="/usuarios" className="btn btn-outline w-fit">
            <Users className="h-4 w-4" aria-hidden="true" /> Gerenciar usuários <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>

      <BaseAccordion
        titulo="Catálogo de equipamentos"
        aberto={abertas.catalogo}
        onToggle={() => alternarSecao('catalogo')}
        contador={catalogo.length}
        tom="blue"
        icone={<Boxes className="h-5 w-5 text-blue" aria-hidden="true" />}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-ink">Categoria, marca e modelo</h2>
              <p className="mt-1 text-sm text-ink-soft">Os itens alimentam a seleção em cascata no cadastro de equipamentos.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline" onClick={() => { void carregarCatalogo(true) }} disabled={carregando || excluindo}>
                <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} aria-hidden="true" /> Atualizar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setModalAberto(true)} disabled={excluindo}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Novo item
              </button>
            </div>
          </div>

          <div className="relative max-w-md">
            <label htmlFor="busca-catalogo" className="sr-only">Buscar no catálogo</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
            <input id="busca-catalogo" type="search" className="input pl-10 pr-11" value={busca} onChange={(evento) => setBusca(evento.target.value)} placeholder="Buscar categoria, marca ou modelo" />
            {busca && <button type="button" className="icon-button absolute right-0 top-0" aria-label="Limpar busca" onClick={() => setBusca('')}><X className="h-4 w-4" aria-hidden="true" /></button>}
          </div>

          {erroAcao && <div role="alert" className="rounded-xl border border-crit/20 bg-crit-soft px-4 py-3 text-sm text-crit">{erroAcao}</div>}
          {selecionados.size > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-crit/20 bg-crit-soft/50 p-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
              <span className="text-sm font-semibold text-ink">{selecionados.size} {selecionados.size === 1 ? 'item selecionado' : 'itens selecionados'}</span>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => setSelecionados(new Set())} disabled={excluindo}>Limpar seleção</button>
                <button type="button" className="btn btn-outline text-crit" onClick={() => { void excluirSelecionados() }} disabled={excluindo}>
                  {excluindo ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                  {excluindo ? 'Excluindo...' : 'Excluir selecionados'}
                </button>
              </div>
            </div>
          )}

          {carregando ? (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando catálogo">
              {Array.from({ length: 6 }).map((_, indice) => <div key={indice} className="skeleton h-14 w-full" />)}
            </div>
          ) : erroCarga ? (
            <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-crit/20 bg-crit-soft p-6 text-center">
              <p className="text-sm text-crit">{erroCarga}</p>
              <button type="button" className="btn btn-outline" onClick={() => { void carregarCatalogo(true) }}>Tentar novamente</button>
            </div>
          ) : !filtrados.length ? (
            <div className="rounded-xl border border-dashed border-line-soft px-6 py-10 text-center">
              <Boxes className="mx-auto h-10 w-10 text-ink-faint" aria-hidden="true" />
              <p className="mt-3 font-semibold text-ink">{busca ? 'Nenhum item encontrado' : 'Catálogo vazio'}</p>
              <p className="mt-1 text-sm text-ink-soft">{busca ? 'Tente outro termo ou limpe a busca.' : 'Adicione o primeiro item para começar.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line-soft">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">Itens cadastrados no catálogo de equipamentos</caption>
                <thead className="bg-paper-muted text-xs text-ink-soft">
                  <tr>
                    <th scope="col" className="w-14 px-3 py-3">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-accent"
                        aria-label="Selecionar todos os itens filtrados"
                        checked={todosFiltradosSelecionados}
                        disabled={!idsFiltrados.length || excluindo}
                        onChange={(evento) => setSelecionados((atual) => {
                          const novo = new Set(atual)
                          idsFiltrados.forEach((id) => evento.target.checked ? novo.add(id) : novo.delete(id))
                          return novo
                        })}
                      />
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">Categoria</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Marca</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Modelo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {filtrados.map((item) => (
                    <tr key={item.id ?? `${item.categoria}|${item.marca}|${item.modelo}`} className={item.id != null && selecionados.has(item.id) ? 'bg-accent-soft/20' : 'bg-paper'}>
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-accent"
                          aria-label={`Selecionar ${item.categoria} ${item.marca} ${item.modelo}`}
                          checked={item.id != null && selecionados.has(item.id)}
                          disabled={item.id == null || excluindo}
                          title={item.id == null ? 'Este item pertence ao inventário e não pode ser excluído pelo catálogo gerenciado.' : undefined}
                          onChange={() => { if (item.id != null) alternarSelecao(item.id) }}
                        />
                      </td>
                      <td className="px-3 py-3 font-medium text-ink">{item.categoria}</td>
                      <td className="px-3 py-3 text-ink-soft">{item.marca}</td>
                      <td className="px-3 py-3 text-ink-soft">{item.modelo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!carregando && !erroCarga && <p className="text-xs text-ink-faint" aria-live="polite">{filtrados.length} de {catalogo.length} {catalogo.length === 1 ? 'item' : 'itens'}</p>}
        </div>
      </BaseAccordion>

      <BaseAccordion
        titulo="Formulário de chamados"
        aberto={abertas.formulario}
        onToggle={() => alternarSecao('formulario')}
        tom="purple"
        icone={<ListTree className="h-5 w-5 text-purple" aria-hidden="true" />}
      >
        <FormularioAdmin />
      </BaseAccordion>

      <BaseAccordion
        titulo="Usuários e permissões"
        aberto={abertas.usuarios}
        onToggle={() => alternarSecao('usuarios')}
        tom="green"
        icone={<Users className="h-5 w-5 text-good" aria-hidden="true" />}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-ink">Gestão de acesso</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">Cadastre usuários, defina perfis, unidades e permissões na área dedicada.</p>
          </div>
          <Link to="/usuarios" className="btn btn-primary shrink-0">Abrir usuários <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </BaseAccordion>

      {modalAberto && (
        <EquipamentoModalAdmin
          itens={catalogo}
          fechar={() => setModalAberto(false)}
          salvo={() => { void carregarCatalogo() }}
        />
      )}
    </div>
  )
}
