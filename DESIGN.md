# CrossLang Diff — Standardized Design System (`DESIGN.md`)

## 1. Design Philosophy
CrossLang Diff is a **Precision Developer Workbench** for reviewing cross-language architecture migrations (**Architecture A — Legacy** → **Architecture B — Modern**).

Because **color highlighting** across **Folders, Files, Code Blocks, and Flow Nodes** is the core analytical signal of this tool, the application chrome MUST remain **calm, neutral, and architectural** (inspired by Linear, Zed, and Vercel Geist). Chrome never competes visually with semantic mapping colors.

---

## 2. Color Tokens & Surface Hierarchy

### Dark Theme (Default IDE Surface)
| Token | Value | Role |
| :--- | :--- | :--- |
| `--bg-app` | `#09090b` | Root canvas & top chrome |
| `--bg-panel` | `#0f1014` | File explorers, drawers, inspectors |
| `--bg-editor` | `#0b0c10` | Monaco editor background (exact theme match) |
| `--bg-elevated` | `#16181f` | Cards, dialogs, dropdown surfaces |
| `--bg-subtle` | `#1e2029` | Active pills, segmented controls, hover fills |
| `--border-hairline` | `#232632` | Subtle structural dividers |
| `--border-strong` | `#3a3f52` | Input boundaries, focus rings (≥ 3:1 contrast) |
| `--text-primary` | `#f4f4f5` | Primary headings, active code & labels (≥ 14:1) |
| `--text-secondary` | `#a1a1aa` | Metadata, paths, secondary controls (≥ 6.5:1) |
| `--text-muted` | `#71717a` | Subtle hints & timestamps |
| `--btn-primary-bg` | `#f4f4f5` | High-contrast monochrome primary CTA |
| `--btn-primary-fg` | `#09090b` | Primary CTA text |

### Light Theme (Daylight Mode)
| Token | Value | Role |
| :--- | :--- | :--- |
| `--bg-app` | `#f4f5f7` | Root canvas & top chrome |
| `--bg-panel` | `#ffffff` | Sidebars, trees, inspectors |
| `--bg-editor` | `#fcfcfd` | Monaco editor light surface |
| `--bg-elevated` | `#f8fafc` | Cards & elevated boxes |
| `--bg-subtle` | `#e9edf2` | Active pills & hover surfaces |
| `--border-hairline` | `#e2e6ed` | Structural dividers |
| `--border-strong` | `#94a3b8` | Inputs & interactive borders |
| `--text-primary` | `#0f172a` | Primary text |
| `--text-secondary` | `#475569` | Secondary text |
| `--text-muted` | `#64748b` | Muted text |
| `--btn-primary-bg` | `#0f172a` | Primary CTA |
| `--btn-primary-fg` | `#ffffff` | Primary CTA text |

### Architecture Side Indicators
- **Side A (Legacy)**: Subtle amber dot `#f59e0b` + explicit text badge `A · Cũ` (never relies on color alone — WCAG 1.4.1).
- **Side B (Modern)**: Subtle emerald dot `#10b981` + explicit text badge `B · Mới`.

### Mapping Highlight Palette (Reserved for Folder / File / Code / Flow)
8 curated semantic accents (`blue`, `emerald`, `amber`, `rose`, `violet`, `cyan`, `orange`, `lime`) used consistently across:
1. Folder accent bar + icon tint in File Tree
2. File row tint + dot indicator
3. Monaco Editor line-range background + 3px gutter bar
4. Migration Flow React Flow nodes & animated edges
5. Cross-Architecture Notification Strip accent border

---

## 3. Typography & Spacing Scale
- **UI Font**: `Inter`, system-ui, `-apple-system`, sans-serif
- **Code Font**: `JetBrains Mono`, `Cascadia Code`, ui-monospace, monospace
- **Scale**:
  - `11px` (`text-[11px]`): Micro badges, line numbers, branch names
  - `12px` (`text-xs`): Tree items, toolbar controls, metadata
  - `13px` (`text-[13px]`): Monaco code, body prose, review comments
  - `14px` (`text-sm`): Section headers, modal titles
- **Radius**: `6px` (`rounded-md`) for inputs/buttons/rows; `8px` (`rounded-lg`) for cards/panels; `12px` (`rounded-xl`) for dialogs.
- **Spacing**: Strict `4px` base grid (`4 / 8 / 12 / 16 / 20px`).

---

## 4. Accessibility & Modern Web Standards
- Native `<dialog>` modals with `showModal()`, `closedby="any"` + pointer light-dismiss fallback, `overscroll-behavior: contain` on `:modal` and `::backdrop`.
- Standard `color-scheme` on `:root` and `<meta name="color-scheme" content="dark light">`.
- Standard `scrollbar-color` and `scrollbar-width: thin` with `@supports not (scrollbar-color: auto)` WebKit fallback.
- Every state pairs color with an icon and text label (WCAG 1.4.1); `@media (forced-colors: active)` borders preserved.
