# Portal URE Leste 3 — System Design & Improvements

> Documento vivo para transformar o portal em uma experiência profissional, confiável e bonita — inspirado no SISTEC Suzano, Apple Human Interface Guidelines e 21st.dev.

---

## 1. Princípios de Design

| Princípio | O que significa | Como aplicar |
|-----------|----------------|--------------|
| **Clareza radical** | Cada pixel tem propósito; ruído visual = zero | Remover sombras genéricas, borders desnecessários, cores decorativas |
| **Hierarquia semântica** | Cor/tamanho/peso comunicam estado, não decoração | Verde = bom/saudável; Laranja = atenção; Vermelho = crítico; Azul = ação/neutro |
| **Dados > Chrome** | Interface some; conteúdo brilha | Cards sem borda, tabelas respiráveis, tipografia monoespaçada para números |
| **Motion com propósito** | Animação guia atenção, não distrai | `prefers-reduced-motion` sempre; stagger < 100ms; spring physics |
| **Glassmorphism funcional** | Vidro = separação de camadas, não enfeite | Header flutuante, overlays, modais — com `backdrop-filter` real |
| **Acessibilidade nativa** | Não é checklist; é requisito | Focus visible 2px, contrast 4.5:1, landmarks ARIA, touch 44px |

---

## 2. Tokens de Design (CSS Variables)

```css
:root {
  /* === Cores Semânticas === */
  --ink: 15 23 42;                    /* slate-900 */
  --ink-soft: 100 116 139;            /* slate-500 */
  --ink-faint: 148 163 184;           /* slate-400 */
  --paper: 255 255 255;               /* white */
  --paper-muted: 248 250 252;         /* slate-50 */
  --line: 226 232 240;                /* slate-200 */
  --line-soft: 203 213 225;           /* slate-300 */

  /* Estados — semânticos, não decorativos */
  --good: 22 163 74;                  /* green-600 */
  --good-soft: 220 252 231;           /* green-50 */
  --good-text: 21 128 61;             /* green-700 */

  --warn: 217 119 6;                  /* amber-600 */
  --warn-soft: 254 243 199;           /* amber-50 */
  --warn-text: 180 83 9;              /* amber-700 */

  --crit: 220 38 38;                  /* red-600 */
  --crit-soft: 254 226 226;           /* red-50 */
  --crit-text: 185 28 28;             /* red-700 */

  --accent: 194 65 12;                /* orange-700 (contraste AA com texto branco) */
  --accent-soft: 255 237 213;         /* orange-50 */
  --accent-dark: 154 52 18;           /* orange-800 */

  --blue: 37 99 235;                  /* blue-600 */
  --blue-soft: 219 234 254;           /* blue-50 */

  /* === Superfícies de Vidro === */
  --glass-bg: rgba(255,255,255,0.72);
  --glass-border: rgba(226,232,240,0.8);
  --glass-blur: blur(20px) saturate(145%);
  --glass-shadow: 0 8px 32px rgba(15,23,42,0.06);

  /* Dark mode — inversão semântica */
  --bg-app: 239 245 252;              /* slate-50 */
  --surface: 255 255 255;
  --surface-elev: 255 255 255;
}

.dark {
  --ink: 241 245 249;
  --ink-soft: 185 199 220;
  --ink-faint: 148 163 184;
  --paper: 15 23 42;
  --paper-muted: 30 41 59;
  --line: 51 65 85;
  --line-soft: 71 85 105;

  --good-soft: 20 83 45;
  --warn-soft: 120 74 18;
  --crit-soft: 127 29 29;
  --accent-soft: 120 53 12;
  --blue-soft: 30 58 138;

  --glass-bg: rgba(15,23,42,0.78);
  --glass-border: rgba(51,65,85,0.8);
  --glass-shadow: 0 8px 32px rgba(0,0,0,0.24);

  --bg-app: 5 12 24;
  --surface: 12 24 42;
  --surface-elev: 18 31 52;
}
```

---

## 3. Tipografia

```css
/* Fonte principal: Inter Variable + Segoe UI Variable (fallback nativo Windows) */
--font-sans: 'Inter Variable', 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif;
--font-mono: 'JetBrains Mono Variable', 'Cascadia Code', 'SF Mono', monospace;

/* Escala fluida (clamp) */
--text-xs: clamp(0.7rem, 0.68rem + 0.1vw, 0.75rem);      /* 11-12px */
--text-sm: clamp(0.8rem, 0.77rem + 0.15vw, 0.875rem);    /* 13-14px */
--text-base: clamp(0.9375rem, 0.9rem + 0.18vw, 1rem);    /* 15-16px */
--text-lg: clamp(1.0625rem, 1.02rem + 0.2vw, 1.125rem);  /* 17-18px */
--text-xl: clamp(1.25rem, 1.18rem + 0.35vw, 1.5rem);     /* 20-24px */
--text-2xl: clamp(1.5rem, 1.35rem + 0.75vw, 2rem);       /* 24-32px */
--text-3xl: clamp(2rem, 1.7rem + 1.5vw, 3rem);           /* 32-48px */
--text-4xl: clamp(2.75rem, 2.2rem + 2.75vw, 4.5rem);     /* 44-72px */

/* Pesos semânticos */
--weight-regular: 400;
--weight-medium: 500;
--weight-semibold: 600;
--weight-bold: 700;
--weight-extrabold: 800;
```

**Uso:**
- **Monospace** (`--font-mono`): números, protocolos, datas, %, contadores, código
- **Sans** (`--font-sans`): tudo o mais
- **Extrabold + tracking apertado**: títulos hero
- **Semibold + uppercase + tracking wide**: labels, chips, eyebrow text

---

## 4. Espaçamento & Layout

```css
/* Escala base 4px com clamp responsivo */
--space-1: clamp(0.25rem, 0.23rem + 0.1vw, 0.3rem);   /* 4-5px */
--space-2: clamp(0.5rem, 0.47rem + 0.15vw, 0.6rem);   /* 8-10px */
--space-3: clamp(0.75rem, 0.7rem + 0.25vw, 0.9rem);   /* 12-14px */
--space-4: clamp(1rem, 0.95rem + 0.25vw, 1.2rem);     /* 16-19px */
--space-5: clamp(1.25rem, 1.18rem + 0.35vw, 1.5rem);  /* 20-24px */
--space-6: clamp(1.5rem, 1.4rem + 0.5vw, 1.875rem);   /* 24-30px */
--space-8: clamp(2rem, 1.85rem + 0.75vw, 2.5rem);     /* 32-40px */
--space-10: clamp(2.5rem, 2.3rem + 1vw, 3.125rem);    /* 40-50px */

/* Container max-width */
--container-max: 1400px;
--header-height: 56px;        /* mobile */
--header-height-lg: 64px;     /* desktop */

/* Sidebar */
--sidebar-w: 280px;
--sidebar-w-collapsed: 72px;
```

---

## 5. Componentes-Chave (Padrões de Implementação)

### 5.1 Header Flutuante (Glassmorphism)

```tsx
// AppTopbar.tsx — inspiração SISTEC
<header className="
  fixed top-2 left-1/2 -translate-x-1/2 z-40
  w-[calc(100%-1rem)] max-w-[1400px] rounded-full
  lg:top-3 lg:rounded-[22px]
  glass
  shadow-[0_8px_32px_rgba(15,23,42,.06)]
  border border-line-soft/70
  backdrop-blur-[20px] backdrop-saturate-[145%]
  transition-[top,width,border-radius] duration-200 ease-out
">
  <nav className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4">
    {/* Logo + nome */}
    {/* Nav pills centralizados */}
    {/* Actions direita: tema, notificações, avatar */}
  </nav>
</header>
```

**Diferenças vs atual:**
- Flutuante (`top-2`, `rounded-full`/`rounded-[22px]`), não sticky full-width
- Max-width 1400px centralizado
- Glass real (`backdrop-filter: blur(20px) saturate(145%)`)
- Sombra sutil, border `line-soft/70`

### 5.2 Hero do Painel (Gradient + Data)

```tsx
// PainelView.tsx — seção hero
<section className="relative overflow-hidden rounded-[24px] px-5 py-8 lg:px-8 lg:py-10">
  {/* Gradiente de fundo animado sutil */}
  <div className="absolute inset-0 bg-gradient-to-br from-accent/20 via-blue/10 to-transparent" />
  <div className="absolute inset-0 opacity-10" style={{background: 'repeating-linear-gradient(90deg, rgba(255,255,255,.1) 0 1px, transparent 1px 46px)'}} />
  <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-paper to-transparent" />

  <div className="relative z-10 grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
    <div>
      <h1 className="m-0 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
        Boa noite, {nome}.
      </h1>
      <p className="m-0 text-lg leading-relaxed text-white/90">
        {resumoContextual}
      </p>
    </div>
    <div className="grid grid-cols-2 gap-4">
      {/* 4 cards KPI clicáveis com conic-gradient progress ring */}
    </div>
  </div>
</section>
```

### 5.3 Lista de Navegação Lateral (Pills)

```tsx
// Sidebar — itens como pills, não links nus
<nav className="flex flex-col gap-1.5 px-3 py-3" aria-label="Navegação principal">
  {items.map(item => (
    <NavLink
      to={item.to}
      className={({ isActive }) => `
        flex items-center gap-3 rounded-xl px-3 py-2.5
        text-sm font-medium transition-colors
        ${isActive
          ? 'bg-accent text-white shadow-[0_4px_14px_rgba(242,105,42,.3)]'
          : 'text-ink-soft hover:bg-line-soft hover:text-ink'
        }`}
    >
      <item.icon className="h-5 w-5 flex-none" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  ))}
</nav>
```

### 5.4 Tabela de Dados (Data-Dense)

```tsx
// Padrão SISTEC: monospace, linhas densas, chips semânticos
<table className="data-table w-full border-collapse text-sm">
  <thead>
    <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-ink-faint">
      <th className="text-left px-4 py-3">Escola</th>
      <th className="text-left px-4 py-3">Situação</th>
      <th className="text-right px-4 py-3">Meta</th>
      <th className="text-right px-4 py-3">Lacuna</th>
    </tr>
  </thead>
  <tbody className="divide-y divide-line-soft font-mono text-sm">
    {rows.map(row => (
      <tr className="hover:bg-surface-elev/50 transition-colors">
        <td className="px-4 py-3 text-ink truncate max-w-64">{row.escola}</td>
        <td className="px-4 py-3">
          <StatusPill status={row.situacao} />
        </td>
        <td className="px-4 py-3 text-right">
          <span className={`pill pill-${row.metaClass} font-mono`}>{row.meta}%</span>
        </td>
        <td className="px-4 py-3 text-right text-ink-faint">{row.lacuna}d</td>
      </tr>
    ))}
  </tbody>
</table>
```

**Classes de pill semânticas:**
```css
.pill { @apply inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-bold; }
.pill-good  { @apply bg-good-soft text-good-text; }
.pill-warn  { @apply bg-warn-soft text-warn-text; }
.pill-crit  { @apply bg-crit-soft text-crit-text; }
.pill-serious { @apply bg-crit-soft text-crit-text; } /* alias */
.pill-num { @apply font-mono; }
```

### 5.5 Activity Feed (Timeline Diária)

```tsx
// Agrupado por data, chips de técnico, tags de tipo
<div className="card overflow-hidden">
  <div className="card-h px-5 py-4 border-b border-line flex items-center justify-between">
    <h2 className="text-lg font-bold text-ink">Quem foi aonde</h2>
    <span className="text-sm text-ink-faint">últimos 30 dias</span>
  </div>
  <div className="max-h-[520px] overflow-y-auto divide-y divide-line-soft">
    {dias.map(dia => (
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="flex w-12 flex-none flex-col items-center rounded-xl border border-line bg-surface-elev py-1.5 font-mono leading-none">
          <span className="text-2xl text-ink">{dia.day}</span>
          <span className="mt-1 text-[9.5px] uppercase tracking-wide text-accent-dark">{dia.weekday}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-3 pt-0.5">
          {dia.visitas.map(visita => (
            <div className="flex items-start gap-2.5">
              <span className="chip flex-none">{visita.iniciais}</span>
              <div className="min-w-0 flex-1 pt-1 text-sm leading-relaxed">
                <span className="font-medium text-ink">{visita.tecnico}</span>
                <span className="text-ink-faint"> — </span>
                <span className="text-ink-soft">
                  {visita.escolas.map((e, i) => (
                    <React.Fragment key={i}>
                      {e.nome}
                      {e.tipo && <span className="tag ml-1 align-middle">{e.tipo}</span>}
                      {i < visita.escolas.length - 1 && <span className="text-ink-faint"> · </span>}
                    </React.Fragment>
                  ))}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
</div>
```

---

## 6. Motion & Interaction (Framer Motion)

| Componente | Animação | Duração | Easing | Reduced Motion |
|------------|----------|---------|--------|----------------|
| Page enter | `opacity 0→1, y 8→0` | 240ms | `[0.22, 1, 0.36, 1]` | Instant |
| Stagger children | `opacity 0→1, y 16→0` | 450ms | spring(0.8, 0.12) | 0ms delay |
| Card hover | `y -2px, shadow lift` | 180ms | ease-out | None |
| Button press | `scale 0.98` | 80ms | spring(300, 20) | None |
| Magnetic button | `x/y ±16%` | spring(210, 18) | — | Disabled |
| Spotlight card | `radial-gradient follow cursor` | 220ms | ease-out | Disabled |
| Progress ring | `stroke-dashoffset` | 800ms | `[0.22, 1, 0.36, 1]` | Instant |
| Number count | `0 → value` | 1.1s | `[0.22, 1, 0.36, 1]` | Instant |

**Regra de ouro:** `useReducedMotion()` em **todo** componente animado.

---

## 7. Gaps Atuais vs Meta (Checklist)

### 7.1 Header & Shell
- [x] Header flutuante glassmorphism (rounded-full mobile, rounded-2xl desktop)
- [x] Max-width 1400px centralizado
- [x] Nav pills centralizadas no desktop
- [x] Avatar com dropdown (tema, perfil, sair)
- [x] Notificações com badge animado

### 7.2 Painel (Dashboard)
- [x] Hero com gradiente + contexto textual dinâmico
- [x] 4 KPI cards com progress ring conic-gradient
- [x] Donut chart interativo (tooltip rico, legenda inline)
- [x] Tabela "Atividade recente" → Activity Feed por data
- [x] Atalhos contextuais por perfil (escola vs matriz)

### 7.3 Chamados
- [x] Filtros colapsáveis em pill group
- [x] Busca com clear button
- [x] Tabela: monospace, hover row, status pills semânticos
- [x] Paginação acessível (prev/next + números + ellipsis)
- [x] Empty state ilustrado + ação primária

### 7.4 Equipamentos
- [x] Grid de cards (não tabela) no mobile
- [x] Filtros laterais (desktop) / bottom sheet (mobile)
- [x] Status row color coding (linha inteira sutil)
- [x] Drill-down: categoria → marca → modelo

### 7.5 Unidades Escolares
- [x] Card por escola: nome, meta %, status, técnico responsável
- [x] Mapa de calor de visitas (calendar heatmap)
- [x] Filtro por situação (em dia / andamento / não visitada)

### 7.6 Configurações / Admin
- [ ] Sections colapsáveis com ícones
- [ ] Formulários com validação inline
- [ ] Tabelas de usuários/categorias com ações em lote

### 7.7 Chat IA
- [ ] Sidebar de conversas (collapsível)
- [ ] Streaming de resposta com cursor animado
- [ ] Code blocks com syntax highlight
- [ ] Ações rápidas (chips) abaixo do input

### 7.8 Cross-Cutting
- [x] Dark mode completo (não apenas inverter cores)
- [x] `prefers-reduced-motion` em **todas** animações
- [x] Focus visible 2px offset 2px em **todos** interativos
- [x] Touch targets ≥44px
- [x] Skeleton loaders que **matcham** layout final (CLS < 0.1)
- [x] Error Boundary com fallback amigável + retry

---

## 8. Próximas Implementações (Prioridade)

| Sprint | Foco | Arquivos |
|--------|------|----------|
| 1 | Header flutuante + Painel hero + KPI rings | `AppTopbar.tsx`, `PainelView.tsx`, `components/ui/ProgressRing.tsx` |
| 2 | Sidebar pills + Activity Feed | `AppSidebar.tsx`, `components/ui/ActivityFeed.tsx` |
| 3 | Chamados: filtros, tabela, paginação | `ChamadosView.tsx`, `components/ui/DataTable.tsx` |
| 4 | Equipamentos: cards + filtros | `EquipamentosView.tsx`, `components/ui/EquipamentoCard.tsx` |
| 5 | Unidades: heatmap + cards | `UnidadesView.tsx`, `components/ui/HeatmapCalendar.tsx` |
| 6 | Configurações, Chat IA, PWA | `ConfiguracoesView.tsx`, `ChatIaView.tsx`, `vite-plugin-pwa` |

---

## 9. Referências Visuais

- **SISTEC Suzano** — https://sistec-uresuzano.vercel.app/painel (header flutuante, gradient hero, pills, activity feed)
- **Apple HIG** — https://developer.apple.com/design/human-interface-guidelines/ (motion, glass, typography)
- **21st.dev** — https://21st.dev (spotlight cards, magnetic buttons, animated numbers)
- **Linear.app** — density, command palette, keyboard-first
- **Vercel Dashboard** — glassmorphism, data density, empty states

---

## 10. Como Usar Este Doc

1. **Leia** antes de iniciar qualquer view nova
2. **Copie** padrões de código das seções 5.x
3. **Marque** checkboxes na seção 7 conforme entrega
4. **Atualize** tokens na seção 2 se precisar de nova cor semântica
5. **Compartilhe** com o time — é fonte única de verdade visual

---

*Última atualização: 29/11/2026 — v1.1*