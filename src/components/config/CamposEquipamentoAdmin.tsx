import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import EquipamentoFormModal from '@/components/equipamentos/EquipamentoFormModal'
import {
  PERFIS_USUARIO, carregarConfigEquipamento, chaveEhFixo, criarPerguntaExtra, restaurarConfigEquipamento, salvarConfigEquipamento,
  type EquipamentoCampoConfig,
} from '@/composables/useEquipamentoModalConfig'
import { useUiStore } from '@/stores/ui'

function Interruptor({ ligado, rotulo, alternar }: { ligado: boolean; rotulo: string; alternar: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={alternar} className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-2.5 text-xs font-semibold transition-colors ${ligado ? 'border-accent/60 bg-accent/15 text-ink' : 'border-[var(--card-borda)] text-ink-faint'}`}>
      <span className={`relative h-4 w-7 rounded-full transition-colors ${ligado ? 'bg-accent' : 'bg-ink-faint/40'}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${ligado ? 'left-[14px]' : 'left-0.5'}`} />
      </span>
      {rotulo}
    </button>
  )
}

export default function CamposEquipamentoAdmin() {
  const ui = useUiStore()
  const [campos, setCampos] = useState<EquipamentoCampoConfig[]>(carregarConfigEquipamento)
  const [previa, setPrevia] = useState(false)
  const ordenados = [...campos].sort((a, b) => a.ordem - b.ordem)

  function alterar(chave: string, parcial: Partial<EquipamentoCampoConfig>) {
    setCampos((lista) => lista.map((c) => (c.chave === chave ? { ...c, ...parcial } : c)))
  }

  function mover(indice: number, delta: number) {
    const a = ordenados[indice]
    const b = ordenados[indice + delta]
    if (!a || !b) return
    setCampos((lista) => lista.map((c) => (c.chave === a.chave ? { ...c, ordem: b.ordem } : c.chave === b.chave ? { ...c, ordem: a.ordem } : c)))
  }

  function alternarPerfil(c: EquipamentoCampoConfig, perfil: string) {
    const atuais = c.perfis?.length ? c.perfis : [...PERFIS_USUARIO]
    if (atuais.includes(perfil)) {
      if (atuais.length <= 1) return
      alterar(c.chave, { perfis: atuais.filter((p) => p !== perfil) })
    } else {
      alterar(c.chave, { perfis: [...atuais, perfil] })
    }
  }

  function salvar() {
    setCampos(salvarConfigEquipamento(campos))
    ui.success('Configuração do modal de equipamentos salva.')
  }

  function restaurar() {
    if (!window.confirm('Restaurar os rótulos e a ordem padrão das perguntas?')) return
    setCampos(restaurarConfigEquipamento())
    ui.success('Configuração restaurada para o padrão.')
  }

  function adicionar() {
    const maior = campos.reduce((max, c) => Math.max(max, c.ordem), 0)
    setCampos((lista) => [...lista, criarPerguntaExtra(maior + 1)])
    ui.info('Pergunta adicionada. Edite o rótulo e clique em Salvar.')
  }

  function excluir(c: EquipamentoCampoConfig) {
    if (chaveEhFixo(c.chave)) return
    if (!window.confirm(`Excluir a pergunta "${c.rotulo}"?`)) return
    setCampos((lista) => lista.filter((x) => x.chave !== c.chave))
    ui.success('Pergunta excluída da configuração.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Modal de equipamentos</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Edite as perguntas (campos) exibidas ao cadastrar ou editar um equipamento. A pré-visualização abre o modal com a configuração salva.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={restaurar} className="btn btn-outline"><RotateCcw className="h-4 w-4" /> Restaurar padrão</button>
          <button type="button" onClick={() => setPrevia(true)} className="btn btn-outline"><Eye className="h-4 w-4" /> Pré-visualizar</button>
          <button type="button" onClick={adicionar} className="btn btn-outline"><Plus className="h-4 w-4" /> Nova pergunta</button>
          <button type="button" onClick={salvar} className="btn btn-primary"><Save className="h-4 w-4" /> Salvar</button>
        </div>
      </div>

      <ol className="space-y-2">
        {ordenados.map((c, i) => (
          <li key={c.chave} className={`flex gap-3 rounded-2xl border border-[var(--card-borda)] bg-[var(--campo-bg)] p-3 ${c.ativo ? '' : 'opacity-60'}`}>
            <div className="flex flex-col items-center gap-0.5">
              <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} className="icon-button h-7 min-h-0 w-7" aria-label={`Mover ${c.rotulo} para cima`}><ArrowUp className="h-3.5 w-3.5" /></button>
              <span className="text-xs font-bold tabular-nums text-ink-faint">{i + 1}</span>
              <button type="button" onClick={() => mover(i, 1)} disabled={i === ordenados.length - 1} className="icon-button h-7 min-h-0 w-7" aria-label={`Mover ${c.rotulo} para baixo`}><ArrowDown className="h-3.5 w-3.5" /></button>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-md bg-blue-soft px-1.5 py-0.5 text-[11px] text-blue">{c.personalizada ? 'extra' : c.chave}</code>
                <input value={c.rotulo} onChange={(e) => alterar(c.chave, { rotulo: e.target.value })} className="input min-w-[200px] flex-1" placeholder="Rótulo exibido no modal" aria-label={`Rótulo de ${c.chave}`} />
                {c.personalizada && (
                  <select value={c.tipo} onChange={(e) => alterar(c.chave, { tipo: e.target.value as EquipamentoCampoConfig['tipo'] })} className="input w-auto" aria-label={`Tipo de ${c.rotulo}`}>
                    <option value="texto">Texto</option>
                    <option value="textarea">Texto longo</option>
                    <option value="opcoes">Opções</option>
                  </select>
                )}
                <Interruptor ligado={c.ativo} rotulo={c.ativo ? 'Ativa' : 'Inativa'} alternar={() => alterar(c.chave, { ativo: !c.ativo })} />
                <Interruptor ligado={c.obrigatorio} rotulo="Obrigatória" alternar={() => alterar(c.chave, { obrigatorio: !c.obrigatorio })} />
              </div>
              <input value={c.ajuda} onChange={(e) => alterar(c.chave, { ajuda: e.target.value })} className="input" placeholder="Texto de ajuda (opcional)" aria-label={`Ajuda de ${c.rotulo}`} />
              {c.personalizada && c.tipo === 'opcoes' && (
                <input value={c.opcoes ?? ''} onChange={(e) => alterar(c.chave, { opcoes: e.target.value })} className="input" placeholder="Opções separadas por vírgula (ex.: Sim, Não, Trocar)" aria-label={`Opções de ${c.rotulo}`} />
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-ink-faint">Quem preenche:</span>
                {PERFIS_USUARIO.map((pf) => {
                  const ligado = (c.perfis?.length ? c.perfis : PERFIS_USUARIO).includes(pf)
                  return (
                    <button key={pf} type="button" aria-pressed={ligado} onClick={() => alternarPerfil(c, pf)} className={`min-h-7 rounded-full border px-2.5 text-[11px] font-bold transition-colors ${ligado ? 'border-blue/40 bg-blue-soft text-blue' : 'border-[var(--card-borda)] text-ink-faint'}`}>
                      {pf}
                    </button>
                  )
                })}
              </div>
            </div>
            {c.personalizada && (
              <button type="button" onClick={() => excluir(c)} className="icon-button h-8 min-h-0 w-8 self-start hover:!text-crit" aria-label={`Excluir pergunta ${c.rotulo}`}><Trash2 className="h-4 w-4" /></button>
            )}
          </li>
        ))}
      </ol>

      {previa && <EquipamentoFormModal aberto item={null} fechar={() => setPrevia(false)} salvo={() => setPrevia(false)} />}
    </div>
  )
}
