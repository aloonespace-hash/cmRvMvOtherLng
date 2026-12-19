<div align="center">

# CrossLang Diff

**Cross-Language Code Architecture Comparison, Migration Flow Proof & AI Review Workbench**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white)](https://fastify.dev/)
[![Monaco Editor](https://img.shields.io/badge/Monaco-Editor-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white)](https://microsoft.github.io/monaco-editor/)
[![React Flow](https://img.shields.io/badge/React_Flow-12-FF0072?style=flat-square)](https://reactflow.dev/)
[![Co-Designed with Gemini Agents](https://img.shields.io/badge/Co--Designed_with-Gemini_Agents-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

*A local-first developer workbench for auditing and reviewing large-scale codebase migrations across different programming languages and architectures (e.g., PHP MVC → Go Clean Architecture, Java → TypeScript, .NET → Rust).*

[Key Features](#-key-features) · [Screenshots](#-visual-walkthrough) · [Architecture](#-system-architecture) · [Quick Start](#-quick-start) · [API Reference](#-api-overview)

<br />

<img src="docs/screenshots/code-comparison.png" alt="CrossLang Diff — Granular Side-by-Side Code & Symbol Comparison" width="100%" />

</div>

---

## Overview

Standard `git diff` tools only compare line changes within the **same file and language**. When migrating an existing legacy system (**Architecture A**) to a completely redesigned architecture in another language (**Architecture B**), one monolithic legacy controller often splits into multiple handlers, services, DTOs, middleware, and repositories.

**CrossLang Diff** solves this by treating cross-language migration as a structured review problem:
- **Map** legacy folders, files, methods, objects/DTOs, and variables in **A** to their `1:1`, `1:N`, or `N:1` counterparts in **B**.
- **Prove** architectural transformations step-by-step on an interactive flow canvas.
- **Inspect** both local Git repositories side by side (branch switching, commit history, working-tree diffs, stale-mapping alerts).
- **Review** with dual-side human comment threads and an integrated **AI Review Agent** (Google Gemini, OpenAI, or offline heuristic mode) that evaluates semantic equivalence across all linked files.
- **Trace** every architectural decision (ADR), mapping change, branch switch, and AI audit in an exportable Markdown audit trail.

---

## Key Features

| Capability | Description |
| :--- | :--- |
| **Dual Folder Architecture Explorer** | Side-by-side directory trees for **Architecture A (Legacy)** and **Architecture B (Modern)** with semantic file icons, folder-to-folder linking, and inline **Git branch selectors** on both repositories. |
| **Granular Code & Symbol Highlighting** | Synchronized side-by-side **Monaco Editors** with inline highlighting by **Method (`fn`)**, **Object / Struct / DTO (`obj`)**, and **Variable (`var`)**. Clicking a symbol in A automatically jumps to the exact target file and line in B—even across `1 → N` splits—with bidirectional scroll sync and responsive word wrap. |
| **Interactive Migration Flow Canvas** | Powered by **React Flow**, visualizes step-by-step transformation evidence (`split`, `extract_layer`, `pattern_shift`, `rewrite`, `merge`) connecting legacy sources in A to modern targets in B. |
| **Mapping → AI Agent Review Pipeline** | Create a mapping across one or multiple target files and send it straight to the **AI Review Agent** (supports **Google Gemini API**, **OpenAI API**, and an **Offline Smart Mock Agent**) with custom comparison criteria. Automatically scores semantic equivalence (`0–100`), pinpoints gaps per side, and attaches review comments. |
| **Dual-Repository Git Workbench** | Built on `simple-git` for both local repos independently: switch branches, browse commit logs, inspect colorized diffs, and receive warnings when modified files affect existing mappings. |
| **Architecture Trace History (ADR Log)** | Automatic audit log of mapping changes, branch checkouts, AI reviews, and resolved comments—plus manual ADR/milestone checkpoints with automatic Repo B branch & commit snapshots and 1-click **Markdown export**. |
| **Local Directory Picker & Themes** | Point to any two local folders via an inline directory browser (with `.git` detection) or native OS folder dialog. Includes calm **Obsidian Dark** and **Daylight Light** themes (documented in [`DESIGN.md`](DESIGN.md)). |

---

## Visual Walkthrough

### 1. Dual Folder Architecture Overview & Mapping Panel
Browse **Architecture A** and **Architecture B** side by side with inline branch switchers, semantic role icons, custom content comparison prompts, and a collapsible right-hand **Architecture Mapping** panel. Code editors stay out of the way until you click a file.

<img src="docs/screenshots/architecture-overview.png" alt="Dual Folder Architecture Overview" width="100%" />

---

### 2. Granular Method, Object & Variable Code Comparison
Click any file to enter synchronized side-by-side code comparison. Filter highlights by **Method**, **Object / DTO**, or **Variable**, switch across `1 → N` targets in B (e.g., `order_handler.go`, `order_service.go`, `order_dto.go`), and click any identifier (such as `$subtotal → subtotalCents`) to jump directly to its counterpart.

<img src="docs/screenshots/code-comparison.png" alt="Side-by-Side Monaco Code Comparison with Symbol Highlighting" width="100%" />

---

### 3. Migration Flow Proof Canvas
Inspect how a legacy component transforms through discrete architectural steps into its modern target layers on an interactive left-to-right **React Flow** graph.

<img src="docs/screenshots/migration-flow.png" alt="Interactive Migration Flow Canvas" width="100%" />

---

### 4. Architecture Trace History & ADR Checkpoints
Track the evolution of **Architecture B** chronologically with automatic Git branch/commit snapshots, filterable timeline events, manual ADR/milestone recording, and Markdown report export.

<img src="docs/screenshots/trace-history.png" alt="Architecture Trace History and ADR Composer" width="100%" />

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (React 19 + Vite + Tailwind v4)"]
    UI["Architecture Explorer & Trace UI"]
    Monaco["Dual Monaco Editors\n(Symbol Highlights + Sync Scroll)"]
    Flow["React Flow Canvas\n(A → B Transformation Proof)"]
  end

  subgraph Server["Backend (Node.js + TypeScript + Fastify 5)"]
    API["REST API Layer"]
    FS["Local FS Scanner &\nDirectory Picker"]
    GIT["Dual-Repo Git Service\n(simple-git)"]
    AI["AI Review Agent\n(Gemini / OpenAI / Heuristic)"]
    Store["Persistent JSON Store\n(data/workspace-store.json)"]
  end

  subgraph Local["Local Machine"]
    RepoA["Repo A — Legacy Architecture\n(.git)"]
    RepoB["Repo B — Modern Architecture\n(.git)"]
  end

  UI --> API
  Monaco --> API
  Flow --> API
  API --> FS
  API --> GIT
  API --> AI
  API --> Store
  FS --> RepoA
  FS --> RepoB
  GIT --> RepoA
  GIT --> RepoB
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Monorepo & Language** | TypeScript 5.7 (npm workspaces: `shared`, `server`, `client`) |
| **Backend API** | Node.js 22+, Fastify 5, `@fastify/cors`, `simple-git` |
| **Frontend UI** | React 19, Vite 6, Tailwind CSS v4, Lucide Icons |
| **Code Comparison** | `@monaco-editor/react` with custom `crosslang-dark` / `crosslang-light` themes |
| **Flow Visualization** | `@xyflow/react` (React Flow v12) |
| **AI Review Engine** | Configurable Google Gemini API, OpenAI API, and built-in offline heuristic analyzer |

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20` (tested on `v22.13+`)
- **Git** `>= 2.30`

### 1. Clone & Install

```bash
git clone https://github.com/aloonespace-hash/cmRvMvOtherLng.git
cd cmRvMvOtherLng
npm install
```

> **Windows PowerShell note:** If PowerShell script execution is restricted on your system, use `npm.cmd` instead of `npm`.

### 2. Initialize the Built-in Demo Git Workspace

Generate two real local Git repositories (**PHP 7.4 MVC Monolith** → **Go 1.23 Clean Architecture**) with multiple commits, branches, and a live uncommitted change so you can explore every feature immediately:

```bash
npm run seed:demo
```

### 3. Run Development Servers

```bash
npm run dev
```

- **Web App:** `http://localhost:5173`
- **Backend API:** `http://127.0.0.1:4000`

### 4. Build for Production

```bash
npm run build
```

---

## Using Your Own Local Repositories & AI Providers

1. **Open any local project pair**: Click **Mở thư mục** (Open Folder) in the header, then use the built-in local folder browser or native OS folder dialog to select your **Architecture A** and **Architecture B** directories.
2. **Configure real LLM evaluation**: Click the AI engine button in the top-right corner (`Mock Agent`) to switch to **Google Gemini** (e.g., `gemini-2.5-flash`) or **OpenAI** (e.g., `gpt-4o-mini`) with your API key. Keys are stored locally in `data/workspace-store.json` (git-ignored).

---

## Project Structure

```text
.
├── shared/                    # Shared TypeScript domain contracts (Mappings, Symbols, Traces, Git)
├── server/                    # Fastify REST API, FS browser, simple-git, AI Agent service, JSON store
├── client/                    # React + Vite + Tailwind + Monaco + React Flow workbench
│   └── src/
│       ├── components/        # ArchitectureOverview, CodeComparePane, FileTreePanel,
│       │                      # MigrationFlowCanvas, TraceHistoryPanel, GitToolsPanel, Modals
│       └── utils/             # Cross-language symbol extractor & token locator
├── scripts/
│   └── init-demo-repos.mjs    # Seeds demo PHP (A) & Go (B) Git repositories with branches
├── docs/screenshots/          # Application screenshots used in documentation
└── DESIGN.md                  # Standardized Obsidian Graphite design system tokens & rules
```

---

## API Overview

| Method & Endpoint | Purpose |
| :--- | :--- |
| `GET /api/projects` · `POST /api/projects` | List or register local A ↔ B project workspaces |
| `GET /api/projects/:id/workspace` | Load mappings, comments, AI reviews, and trace history |
| `GET /api/projects/:id/tree/:side` | Scan directory tree for Side `A` or `B` |
| `GET /api/projects/:id/file/:side?path=...` | Read file contents with language detection |
| `POST / PUT / DELETE /api/projects/:id/mappings` | Manage folder, file, code, and symbol mappings |
| `POST /api/projects/:id/agent-review` | Run multi-file AI Agent evaluation across A & B |
| `POST / DELETE /api/projects/:id/traces` | Record or remove Architecture Trace / ADR events |
| `GET /api/projects/:id/git/:side/summary` | Inspect branch list, modified files, and commit history |
| `GET /api/projects/:id/git/:side/diff` | Retrieve working-tree or commit patch diff |
| `POST /api/projects/:id/git/:side/checkout` | Switch source code Git branch on Side `A` or `B` |
| `GET /api/fs/browse` · `POST /api/fs/pick-folder` | Browse local directories or open native OS folder picker |

---

## Credits & Acknowledgments

- **Architecture, UI/UX Design & Engineering Support:** Co-designed and built with **Gemini (Agents)** — including the full-stack TypeScript architecture, **Obsidian Graphite** design system (`DESIGN.md`), granular cross-language symbol highlighting, interactive migration flow visualization, and AI review workflows.

---

## License

MIT © CrossLang Diff
