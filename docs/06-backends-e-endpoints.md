# 06 · Backends e endpoints

Este capítulo documenta **do ponto de vista do frontend** os três backends e
todos os endpoints consumidos. Para o detalhe interno dos backends (schema,
middleware, deploy), veja os repositórios `chamados/` e `sce/`.

---

## Configuração

```bash
# .env  (use .env.example como modelo)
VITE_API_CHAMADOS_URL=http://localhost:10000/api
VITE_API_SCE_URL=http://localhost:3000/api
VITE_API_MONITOR_URL=http://localhost:4000
```

Cada variável tem um fallback embutido em `api/http.ts`, então o `.env` só é
obrigatório para apontar para outros ambientes:

```ts
export const CHAMADOS_BASE = import.meta.env.VITE_API_CHAMADOS_URL || 'http://localhost:10000/api'
export const SCE_BASE       = import.meta.env.VITE_API_SCE_URL       || 'http://localhost:3000/api'
export const MONITOR_BASE   = import.meta.env.VITE_API_MONITOR_URL   || 'http://localhost:4000'
```

> ⚠️ **Variáveis do Vite só são lidas no build.** Mudar o `.env` exige reiniciar
> `npm run dev`; em produção, reconstruir. Não há troca em runtime.

---

## Os três clientes HTTP

### `chamadosApi` — autenticado, com identidade

```ts
axios.create({
  baseURL: CHAMADOS_BASE,
  withCredentials: true,                          // cookie de refresh
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})
```

Interceptors, **nesta ordem**:

1. `request` → anexa `Authorization: Bearer {accessToken}` quando houver token
2. `response` → **refresh** (401 → renova o token e repete a requisição)
3. `response` → **log de erro de backend** (5xx ou sem resposta)

### `sceApi` — autenticado, mesmo token, contrato diferente

```ts
axios.create({
  baseURL: SCE_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})
```

Sem `withCredentials` (o SCE não usa cookie). **Mesmos três interceptors**, com o
mesmo token.

### `publicoHttp` — sem token, para endpoints abertos

```ts
axios.create({ baseURL: CHAMADOS_BASE, headers: {...}, timeout: 30000 })
```

Existe separado **de propósito**: sem token e **sem** o interceptor de refresh.
As rotas públicas não devem disparar refresh de sessão — se uma delas tomasse
401, o certo é mostrar o erro, não tentar renovar o token. Tem apenas o
interceptor de log de erro, então falhas de backend em página pública também
aparecem no log do ADMIN.

---

## Os dois contratos de resposta

Esta é a diferença mais importante entre os backends e a principal fonte de
confusão ao escrever uma função de API nova.

### Backend de chamados — códigos HTTP reais

```jsonc
// sucesso
{ "protocolo": "CH-20260929-0006", "status": "ABERTO", … }

// erro de validação
{ "error": "VALIDATION_ERROR", "message": "Dados inválidos",
  "details": { "email": ["Informe um e-mail válido"] } }
```

Códigos usados: `400` (validação), `401` (não autenticado / token expirado),
`403` (sem permissão), `404` (não encontrado), `409` (conflito — já avaliado,
categoria duplicada), `422` (regras de negócio — não há técnico atendendo a
unidade).

### SCE — HTTP 200 com `success: false`

```jsonc
{ "success": true,  "data": …,   "error": null }
{ "success": false, "data": null, "error": "Sessão inválida ou expirada. Faça login novamente." }
```

> ⚠️ **Consequência prática:** no SCE, **HTTP 200 não significa sucesso**. É
> obrigatório checar `success`. O frontend faz isso num único lugar:

```ts
// src/api/sce.ts
async function unwrap<T>(promise: Promise<AxiosResponse<SceResponse<T>>>): Promise<T> {
  const { data } = await promise
  if (!data.success) throw new Error(data.error || 'Erro na API do SCE')
  return data.data
}
```

Duas consequências que afetam o tratamento de erro:

1. **Erro do SCE chega como `Error` comum**, não como `AxiosError`. Por isso
   `apiError()` do backend de chamados não funciona bem com ele.
2. **Falha de sessão do SCE também é HTTP 500** (não 401). Isso significa que
   uma sessão expirada no SCE aparece no *log de erros de backend* como se fosse
   uma queda do servidor — falso positivo. Ver
   [Tratamento de erros](./09-tratamento-de-erros.md#falsos-positivos-no-log).

---

## Endpoint por endpoint (o que o portal consome)

### 🔵 Backend de chamados — `chamadosApi`

#### Autenticação

| Método | Rota | Uso na tela |
|---|---|---|
| POST | `/auth/login` | `stores/auth.ts` › `login()` |
| POST | `/auth/refresh` | `stores/auth.ts` › `refreshTokens()` |
| POST | `/auth/logout` | menu do usuário › "Sair" |
| GET | `/auth/me` | não usado na abertura (o `/auth/refresh` já devolve o usuário) |
| POST | `/auth/change-password` | `TrocarSenhaView` |
| POST | `/auth/admin/gerar-codigo-primeiro-acesso` | `UsuariosView` (só ADMIN) |
| POST | `/auth/admin/gerar-senha-provisoria` | `UsuariosView` › menu de ações › "Gerar senha provisória" (só ADMIN) |

> **Duas rotas, dois públicos.** A nota seguinte descreve o que existia até
> 11/10/2026 e continua válida para *quem nunca definiu senha*.

> Era `/auth/admin/gerar-senha-temporaria` e foi **substituído**: o ADMIN
> passou a gerar um **código de 6 dígitos**, não uma senha. A pessoa cria a
> própria senha no primeiro acesso.

> **Voltou em 12/10/2026, separada.** O código acima continua recusando quem já
> tem senha (`JA_TEM_SENHA`), e está certo: emitir código de primeiro acesso para
> alguém seria um oráculo de "esta conta já tem senha definitiva". Para quem
> **esqueceu a senha**, existe agora `/auth/admin/gerar-senha-provisoria`, que
> aceita exatamente esse caso e devolve a senha no corpo da resposta — a Matriz
> precisa repassar a pessoa. Por isso é ADMIN-only e nunca entra em log.
>
> ```
> primeiro acesso   (nunca definiu senha)  →  gerar-codigo-primeiro-acesso
> esqueci a senha   (já tenho senha)       →  gerar-senha-provisoria
> ```
>
> A resposta traz `senha`, `nome` e `trocaObrigatoria`. A coluna
> `senhaProvisoria` fica ligada e o portal manda trocar a senha na entrada.
> Detalhes em [Primeiro acesso](./17-primeiro-acesso-codigo.md).

#### Primeiro acesso (código gerado pela Matriz)

Rotas **públicas** (sem token). **Não há envio de e-mail** — o código é gerado
pelo ADMIN e repassado em mão. Detalhes em
[Autenticação e permissões](./04-autenticacao-e-permissoes.md).

| Método | Rota | Rate limit | Uso na tela |
|---|---|---|---|
| POST | `/auth/verificar-email` | 20/min | `LoginView` etapa ① (debounce de 600 ms) |
| POST | `/auth/primeiro-acesso/confirmar` | 20/15 min | `LoginView` etapa ② → devolve o `token` |
| POST | `/auth/primeiro-acesso/definir-senha` | 20/15 min | `LoginView` etapa ③ → devolve a sessão pronta |

Cliente: `src/api/primeiroAcesso.ts`. `/verificar-email` e `/confirmar`
respondem **sem dizer se o e-mail está cadastrado** — ver a tabela de defesas
no doc 04.

O `POST /usuarios` (criação de usuário) também devolve
`codigoPrimeiroAcesso` — o código já sai pronto junto com a conta.

#### Chamados

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/chamados` | `ChamadosView`, `PainelView`, `RelatoriosView` |
| GET | `/chamados/:id` | modal de detalhe, deep link `?chamado=` |
| PATCH | `/chamados/:id/status` | "Alterar status" |
| POST | `/chamados/:id/resposta` | "Responder chamado" (escola) |
| PATCH | `/chamados/batch` | "Aplicar em lote" (matriz) |
| DELETE | `/chamados/:id` | "Excluir" (só ADMIN no backend) |
| GET | `/chamados/encaminhar/tecnicos?categoriaChave=` | select de destino |
| GET | `/chamados/encaminhar/tecnicos/:id` | opções que atendem a unidade |
| GET | `/chamados/filtros/tecnicos` | select "Técnico" do filtro |
| POST | `/chamados/:id/encaminhar` | "Encaminhar para técnico" |
| POST | `/chamados/:id/aceitar` | botão "Aceitar" do técnico (carimba `aceitoEm`) |
| GET | `/dashboard/stats` | KPIs de `ChamadosView` e aba Integrações |

##### Fluxo de atendimento

Os quatro passos do fluxo são endpoints **separados** (e não um `PATCH /status`
genérico) porque cada um tem permissão, pré-condição, registro obrigatório e
notificação própria:

| Método | Rota | Quem pode | O que faz |
|---|---|---|---|
| POST | `/chamados/:id/aceitar` | responsável, ou ADMIN | `ENCAMINHADO`/`ABERTO` → `ANDAMENTO`, carimba `aceitoEm` |
| POST | `/chamados/:id/atividades` | responsável, ou ADMIN | registra o que foi feito (repetível, com data/hora do servidor) |
| POST | `/chamados/:id/concluir` | responsável, ou ADMIN | → `AGUARDANDO_CONFERENCIA`; exige `descricaoResolucao` |
| POST | `/chamados/:id/conferir` | GESTOR/VISUALIZADOR da unidade | `{aprovado:true}` → `RESOLVIDO`; `{aprovado:false}` → reabre para `ABERTO` e conta `reaberturas++` |

`atividades` e `conferir` respondem `409` se o chamado não estiver no estado
certo, `conferir` exige texto na contestação (é ele que diz o que faltou) e
`aceitar` recusa quem não é o responsável (`403`).

> A escola **não** mexe no status por `PATCH /chamados/:id/status` — encerrar é
> uma conferência, que valida se o técnico realmente concluiu antes de aceitar o
> "ok" (ou reabre se não). Esse `PATCH` continua existindo para a matriz corrigir
> status fora do fluxo, e o `/batch` também carimba `aceitoEm`/`concluidoEm` nas
> transições válidas. Ver
> [14 · Fluxo de atendimento do chamado](./15-fluxo-atendimento-chamado.md).

> `/chamados` aceita `page`, `limit`, `unidade`, `categoria`, `categoriaChave`,
> `status`, `urgencia` e `responsavel`. **Filtros vazios são removidos antes do
> envio** — o backend rejeita `''` em enums.

**`categoria` × `categoriaChave`.** As duas filtram por categoria, mas não são
equivalentes:

| | `categoria` | `categoriaChave` |
|---|---|---|
| Casa com | texto de `tipo` (`contains`) | a chave **ou** o texto de `tipo` |
| Quem usa | chip "PortalNet" | select "Categoria" |
| Renomeou a categoria | quebra — o texto é o nome antigo | continua valendo |

> A chave sozinha não serviria: no banco, **364 dos 366 chamados** vieram sem
> `categoriaChave` (abertos antes do formulário ficar dinâmico). Por isso a rota
> casa também pelo `tipo` com `startsWith` no nome atual da categoria.

O valor reservado `categoriaChave=__sem__` traz o que **não se encaixa em
nenhuma** categoria atual — 338 dos 366 chamados, na prática todo o histórico
antigo. É o complemento exato das outras opções: categoria + "Fora das
categorias" fecha exatamente o total, sem chamado aparecer nos dois filtros.

> **`/chamados/filtros/tecnicos` não é o mesmo que `/encaminhar/tecnicos`.** O
> primeiro lista nomes para o filtro (qualquer autenticado — a tela é aberta
> também por GESTOR/VISUALIZADOR) e junta quem **já tem chamado em seu nome**,
> mesmo desativado. O segundo lista quem pode **receber** encaminhamento agora
> (só ADMIN/TECNICO, via `destinoWhere`).
>
> Os nomes são agrupados por MAIÚSCULA (o mesmo técnico aparece como "JESSICA",
> "Jessica" e "jessica" no histórico), mas **não** por acento: o filtro casa por
> `contains`, que não ignora acento, então agrupar "Joao" com "JOÃO" geraria uma
> opção que não acha chamado nenhum.

> **`?categoriaChave=` em `/encaminhar/tecnicos`.** O parâmetro é opcional e só
> muda a lista nas categorias **com liberação** (Sistemas e E-mail): lá o backend
> devolve apenas quem tem a categoria marcada no perfil, porque o `POST
> /chamados/:id/encaminhar` recusa quem não tem. Nas outras categorias o
> parâmetro é ignorado e a lista vem inteira — que é o que a tela de Regras de
> Encaminhamento usa para escolher o técnico fixo de qualquer categoria. A tela
> de chamado sempre manda a chave.

> No `ChamadosView`, marcar o chip "PortalNet" **desmarca** o select de
> categoria, e vice-versa. Ambos filtrariam por categoria ao mesmo tempo e a
> pessoa não teria como ver que existia um segundo filtro escondido.

#### Usuários, escolas, inventário

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/usuarios` | `UsuariosView` |
| POST | `/usuarios` | "Novo usuário" |
| PATCH | `/usuarios/:id` | "Editar" |
| DELETE | `/usuarios/:id` | "Desativar" (soft delete) |
| GET | `/escolas/nomes` | selects de escola (com 2 fallbacks) |
| GET | `/escolas/painel` | `UnidadesView` |
| GET | `/inventario` · PATCH `/inventario/:escolaId` | (não consumido hoje) |

> **Fallback de lista de escolas.** `listarEscolas()` tenta, nesta ordem:
> `/escolas/nomes` → `/escolas/nomes-padronizados` → `/escolas`. Aceita tanto
> `["E.E. X"]` quanto `[{ nome: "E.E. X" }]`. Se todas falharem, devolve `[]` —
> e a tela mostra "Não foi possível carregar a lista de unidades" em vez de um
> select silenciosamente vazio.

#### Notificações

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/notificacoes` | sino da topbar (a cada 30 s) |
| POST | `/notificacoes/:id/lida` | clicar numa notificação |
| POST | `/notificacoes/ler-todas` | "Marcar todas como lidas" |

A notificação traz um `link` no formato `/chamados/{id}`. O frontend converte
para rota da SPA (`{ name: 'chamados', query: { chamado: id } }`) e abre o modal
direto.

#### Formulário de chamados

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/formulario/categorias` | aba "Formulário de chamados" |
| POST/PATCH/DELETE | `/formulario/categorias[/:id]` | editar/excluir categoria |
| POST/PATCH/DELETE | `/formulario/perguntas[/:id]` | editar/excluir pergunta |

#### Tutoriais

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/tutoriais` | grade de tutoriais (paginado, busca, categoria) |
| GET | `/tutoriais/:id` | detalhe (incrementa visualizações) |
| POST/PATCH/DELETE | `/tutoriais[/:id]` | CRUD (ADMIN) |
| GET | `/tutoriais/categorias` | chips de filtro + "Gerenciar categorias" |
| POST/PATCH/DELETE | `/tutoriais/categorias[/:id]` | CRUD de categorias (ADMIN) |

#### Encaminhamento automático *(ADMIN)*

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/encaminhamentos` | aba "Encaminhamento" (regras + categorias + técnicos) |
| PUT | `/encaminhamentos` | "Salvar" destino (upsert por categoria) |
| PATCH | `/encaminhamentos/:id` | switch Ativo/Inativo |
| DELETE | `/encaminhamentos/:id` | "Remover regra" |
| POST | `/encaminhamentos/aplicar` | "Aplicar agora aos abertos" |

#### Agenda de atendimento

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/agenda` | `AgendaView` — atribuições do mês exibido |
| POST | `/agenda` | `AgendaView` › modal › "Salvar" (atribui um dia) |
| DELETE | `/agenda/:id` | `AgendaView` › "Remover atribuição" (só ADMIN) |

Vive no backend de **chamados** (cliente `chamadosApi`). O `GET` aceita `inicio`,
`fim`, `tecnicoId` e `escola` — todos opcionais. O payload traz `tecnicoCor` (o
campo `cor` do Usuário), que começa **nulo para todo mundo**; o portal cai num
hash estável por `tecnicoId` sobre a paleta de 8 cores de `DonutCard` quando vem
null, para a célula nunca ficar só porque o cadastro ainda não foi atualizado.

O frontend **não** adiciona `'agenda'` à lista `ROTAS_USUARIO`: a rota `/agenda`
guarda pelo domínio `'escolas'` (o mesmo de `/unidades`), como decidido na task
que criou a tela.

#### Feedback autenticado

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/feedback` | `FeedbackView` (ADMIN) |
| GET | `/feedback/stats` | `FeedbackView` + card do `PainelView` |
| GET | `/feedback/avaliacoes` | `FeedbackView` — notas **com comentário** |

> As três são `requireRole('ADMIN')`. O Técnico saiu junto com a tela; a escola
> (GESTOR/VISUALIZADOR) nunca entrou.

---

#### Monitor de câmeras DVR (ADMIN) — via `chamadosApi`

O monitor roda na porta `4000` (pasta `monitor/`) e aceita o mesmo JWT (SSO). O
frontend consome os endpoints abaixo através do backend de chamados, que faz proxy
para o monitor:

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/dvr` | `MonitorDvrsView` — snapshot completo (hosts, status, KPIs) |
| GET | `/dvr/importacoes` | `MonitorDvrsView` — histórico de importações |
| POST | `/dvr/importacoes` | `MonitorDvrsView` — importar lista de DVRs (base64) |

Detalhes: [14 · Monitor de câmeras DVR](./14-monitor-de-cameras-dvr.md).

---

### 🟢 SCE — `sceApi`

| Método | Rota | Quem chama | Observação |
|---|---|---|---|
| GET | `/equipamentos-global` | `useEquipamentos` (ADMIN) | Pagina e agrega no servidor (`stats.porModelo` alimenta o drilldown do gráfico, sem requisição extra). Aceita `marca` e `modelo` **além dos demais filtros** — os agregados (`stats.porUnidade` inclusive) saem já restritos, e é isso que alimenta a lista de escolas por modelo |
| GET | `/equipamentos-da-filial` | `useEquipamentos` (outros) | Devolve o escopo inteiro; filtro é local. No ADMIN só é chamada se o SCE ainda não mandar `porModelo` (compatibilidade) |
| GET | `/unidades-resumo` | `UnidadesView`, modal de equipamento, aba Integrações | Falha aqui **não** quebra a tela — cai para zeros |
| GET | `/listas-cadastro` | "Modelos cadastrados" no painel, aba Catálogo | — |
| GET | `/catalogo-equipamentos` | `EquipamentoFormModal` | Lista maior (listas + o que existe em campo) |
| GET | `/historico-equipamento?equipamentoId=` | modal de detalhe | — |
| GET | `/exportar-csv` | botão "CSV" | Retorna `{ csv, fileName }` em **JSON** |
| POST | `/exportar-pdf` | botão "PDF" | Retorna **PDF bruto** (`responseType: 'blob'`) |
| POST | `/create-equipamento` | modal de cadastro | — |
| POST | `/update-equipamento` | modal de edição | — |
| POST | `/remover-equipamento` | "Remover" | Soft delete (`status = 'Removido'`) |
| GET | `/filiais-para-emprestimo` | selects de unidade | — |
| POST | `/listas-adicionar` | aba Catálogo | — |
| POST | `/listas-remover` | aba Catálogo | — |
| GET | `/auditoria?limite=` | aba "Logs do sistema" | — |

**Endpoints do SCE que o portal ainda não consome** (disponíveis se precisar):
`/registros-manutencao`, `/registrar-manutencao`, `/atualizar-status-manutencao`,
`registrar-emprestimo`, `/registrar-devolucao`, `/anexo-url`,
`/especificacoes-modelo`, `/tecnico-unidades`, `/listar-usuarios`.

---

### 🟡 Rotas públicas — `publicoHttp` (sem token)

| Método | Rota | Quem chama |
|---|---|---|
| GET | `/formulario/publico` | `NovoChamadoView` (boot) |
| GET | `/escolas/nomes` | selects de escola do formulário e dos elogios |
| GET | `/equipamentos/categorias` | cascata de equipamento |
| GET | `/equipamentos/marcas?categoria=` | cascata de equipamento |
| GET | `/equipamentos/modelos?categoria=&marca=` | cascata de equipamento |
| POST | `/chamados` | envio do chamado |
| GET | `/chamados/protocolo/:protocolo?email=` | consulta |
| POST | `/chamados/protocolo/:protocolo/avaliar?email=` | avaliação 1–5 |
| GET | `/dashboard/matriz` | `/matriz` e `/dirigente` (KPI de nota) |
| GET | `/tutoriais/publico/:id` | tutorial público |
| POST | `/feedback` | `/elogios` |

> `/dashboard/matriz` **não exige autenticação** no backend. Ele devolve a lista
> de todos os chamados não excluídos, além de `avaliacoes: { total, media,
> porNota }` — só o agregado das notas, sem quem avaliou. As telas públicas
> mostram apenas os 10 mais recentes, mas a resposta completa trafega. Se um dia
> isso for um problema
> (volume, privacidade), o caminho é criar um `/dashboard/publico` com resumo
> agregado e sem a lista — o frontend precisaria de uma função nova em
> `api/publico.ts` e nada mais.

---

## Anexos

| Sistema | Limite | Onde fica | Validade |
|---|---|---|---|
| Chamados — abertura de chamado | 25 MB (body) | Supabase Storage, bucket `anexos` | Permanente |
| Chamados — pergunta/resposta | 5 MB por arquivo, 5 arquivos | mesmo bucket | **7 dias** |
| Chamados — registro de atendimento | 5 MB por arquivo, 5 arquivos | mesmo bucket, pasta `atividades/` | **Permanente** |
| SCE — boletim de ocorrência | 8 MB (limite do servidor), 10 MB (body) | mesmo bucket | Permanente |

O anexo do registro de atendimento **não expira**, ao contrário da conversa: ele
é a prova do serviço e a escola precisa conseguir conferir meses depois.

O frontend converte o arquivo com `FileReader.readAsDataURL` e envia **só a parte
base64** (sem o prefixo `data:…;base64,`):

```ts
const base64 = String(reader.result).split(',')[1]
```

A validação de tamanho acontece **no cliente** antes do envio, com mensagens
próprias — inclusive no caso do anexo ser obrigatório:

| Onde | Limite | Mensagem |
|---|---|---|
| `NovoChamadoView` | 5 MB | `"<nome>" maior que 5MB` |
| `ChamadosView` | 5 MB / arquivo | `"<nome>" maior que 5MB` |
| `ChamadosView` | 5 arquivos | `Máximo de 5 anexos por envio.` |

> **Corrigido em 12/10/2026.** A tabela acima dizia **10 MB** para o
> `NovoChamadoView`, contra os 5 MB que o servidor sempre aceitou: a escola
> escolhia um `.jpg` de 8 MB, o navegador aceitava, e a resposta era um 400
> `VALIDATION_ERROR` que não dizia qual era o problema.
>
> A validação agora vive em `src/utils/anexos.ts`, que espelha o contrato do
> servidor, e vale para todas as telas. O portal **não** importa `@shared/api`
> (não tem a dependência no `package.json`), então a lista é uma cópia manual —
> conferida item a item contra o backend: mesmas 25 extensões, mesma ordem, mesmo
> MIME por extensão. Há um verificador em `orq/tools/conferir-contrato-anexo.mjs`
> que detecta a divergência quando alguém mexer num dos lados.

### Extensão é validada no servidor (desde 12/10/2026)

Antes **não existia** validação de extensão no backend, e o bucket `anexos` é
público com o `contentType` declarado pelo cliente: um `.html` ou `.svg` era
aceito e servível como `text/html` no próprio domínio. Agora:

| Situação | Resposta |
|---|---|
| Extensão fora da allowlist | `400` nomeando o arquivo e a extensão |
| `.png` declarado como `text/html` | `400` |
| Arquivo sem extensão | `400` |
| Acima de 5 MB | `400` nomeando o arquivo |
| Corpo acima do limite do body-parser | **`413`** (era `500`) |

O `413` importa por si: antes, uma escola mandando arquivo grande **acordava a
administração com alerta de erro interno do sistema**. O `errorHandler` passou a
tratar `entity.too.large` e a não notificar nesse caso.

Os limites são sobrescrevíveis por env: `ANEXO_MAX_BYTES`,
`ANEXO_MAX_POR_PEDIDO`, `ANEXO_EXTENSOES`, `LIMITE_CORPO_JSON`.

### Anexo de pergunta do formulário

`POST /chamados` aceita `anexos`, `anexosPergunta` e o `anexoBase64` legado, e
**os três passam pela mesma validação**. Antes:

- `anexosPergunta` era **descartado em silêncio** — o portal enviava e o backend
  lia só `anexos`;
- `anexoBase64` era costurado **depois** de toda a validação, então passava
  24 MB inteiros.

A resposta 201 devolve por anexo `nome`, `tipo`, `url`, `path`, `pasta` e — só
nos que vieram de pergunta — `perguntaId` e `pergunta`. Sem isso o portal recebia
o arquivo e não sabia a qual pergunta ele pertencia.

---

## Sincronização de usuário entre os backends

Um usuário do portal precisa existir **nos dois** sistemas. Quando o backend de
chamados cria, altera ou desativa um usuário, ele chama
`POST /api/internal/sync-usuario` no SCE com o segredo compartilhado
(`x-sync-key`), que:

- cria/atualiza o registro na tabela `usuarios` do SCE;
- grava `nivel`, `filial`, `status` e **`papelUnidade`** (`MAE`/`FILHA`).

Se o SCE estiver fora do ar, o `sync` falha e a **criação do usuário no portal
continua funcionando** — mas o usuário não conseguirá ver equipamentos até o SCE
voltar. Esse é um dos cenários que os [logs de integração](./09-tratamento-de-erros.md)
ajudam a diagnosticar.

---

## Timeouts e o que significam

Ambos os clientes usam **30 segundos**. Na prática:

| Situação | O que o usuário vê |
|---|---|
| Backend lento mas respondendo em < 30 s | Nada — apenas demora |
| Backend travado | `ECONNABORTED` após 30 s → erro de backend no log + toast |
| Backend fora do ar | `ERR_NETWORK` imediato → erro de backend no log + toast |
| CORS bloqueado | `ERR_NETWORK` imediato → **erro de backend no log**, mesmo com o backend no ar |

> ⚠️ **O caso do CORS é o mais enganoso.** O navegador reporta erro de rede,
> idêntico a "servidor desligado", mas o servidor está saudável. Antes de culpar
> o backend, verifique se a URL da `.env` está correta e se o backend aceita a
> origem do portal.

---

Ver também: [Arquitetura](./02-arquitetura.md) ·
[Tratamento de erros](./09-tratamento-de-erros.md) ·
[Build, deploy e ambientes](./10-build-deploy-ambientes.md)
