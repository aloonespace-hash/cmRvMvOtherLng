<div align="center">

# CrossLang Diff

**Compare, Map, and Review Cross-Language Code Migrations**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=flat-square&logo=fastify&logoColor=white)](https://fastify.dev/)
[![Monaco Editor](https://img.shields.io/badge/Monaco-Editor-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white)](https://microsoft.github.io/monaco-editor/)
[![Co-Designed with Gemini Agents](https://img.shields.io/badge/Co--Designed_with-Gemini_Agents-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

*A local-first workbench for comparing legacy (**Architecture A**) and rewritten (**Architecture B**) codebases across different programming languages — e.g. PHP → Go, Java → TypeScript, or .NET → Rust.*

[Features](#-features) · [Screenshots](#-screenshots) · [Quick Start](#-quick-start) · [Roadmap](#-roadmap--future-ideas)

<br />

<img src="docs/screenshots/code-comparison.png" alt="CrossLang Diff — Code and Symbol Comparison" width="100%" />

</div>

> [!NOTE]
> **Experimental / Concept Project:** CrossLang Diff is an early-stage tool built to explore and validate ideas around cross-language migration review. Features, data schemas, and workflows are actively evolving and not yet production-hardened.

> [!WARNING]
> **AI (LLM) Code Privacy & Security:** No code-privacy controls, secret redaction, or data anonymization are implemented yet when using external LLM providers (**Google Gemini** / **OpenAI**). Enabling an external API sends snippets of your mapped source code directly to that provider. **Do not use external LLM providers with proprietary, confidential, or secret-containing codebases** — use the built-in **Offline Mock Agent** or non-sensitive repositories for testing.

---

## Why CrossLang Diff?

Standard `git diff` only compares lines within the same file and language. When rewriting a legacy system into a new language and architecture, one old file often splits into several new files (handlers, services, DTOs, middleware).

**CrossLang Diff** brings the whole review workflow into one local tool:
- Compare two separate folder architectures side by side.
- Link folders, files, methods, objects, and variables (`1:1` or `1:N`).
- Visualize migration steps and track architectural decisions over time.
- Let an AI Agent evaluate logic parity across all linked files.

---

## Features

- **Dual Architecture Explorer** — Browse Legacy (A) and Modern (B) folder trees side by side with inline Git branch switching and a local folder picker.
- **Granular Code & Symbol Sync** — Dual Monaco Editors with synchronized scrolling, responsive word wrap, and inline highlighting for **Methods**, **Objects/DTOs**, and **Variables** across `1 → N` target files.
- **Migration Flow Canvas** — Interactive **React Flow** graph documenting how legacy code transforms step by step into the new architecture.
- **AI Agent Review & Dual Comments** — Create a mapping and send all linked files straight to an AI Agent (**Google Gemini**, **OpenAI**, or **Offline Mock Agent**) for parity scoring and side-by-side review comments.
- **Dual-Repo Git Tools** — Inspect branches, commit logs, and colorized diffs for both Repo A and Repo B, with stale-mapping warnings when mapped files change.
- **Architecture Trace History** — Chronological ADR and audit log capturing mapping edits, branch switches, and AI reviews with Git snapshots and 1-click Markdown export.

---

## Screenshots

### Folder Architecture A ↔ B
Compare two folder structures, switch Git branches on each side, and open code only when you click a file.

<img src="docs/screenshots/architecture-overview.png" alt="Folder Architecture Overview" width="100%" />

### Side-by-Side Code & Symbol Highlighting
Filter by **Method**, **Object**, or **Variable**, switch between multiple targets in B, and click any symbol to jump straight to its counterpart.

<img src="docs/screenshots/code-comparison.png" alt="Code and Symbol Comparison" width="100%" />

### Migration Flow Proof
Visualize how one legacy component splits into handlers, services, and DTOs.

<img src="docs/screenshots/migration-flow.png" alt="Migration Flow Diagram" width="100%" />

### Architecture Trace History
Log ADRs, milestones, and automated review events with Git branch/commit snapshots.

<img src="docs/screenshots/trace-history.png" alt="Architecture Trace History" width="100%" />

---

## Architecture

```mermaid
flowchart LR
  FE["Frontend\nReact 19 · Monaco · React Flow"] <--> BE["Backend\nNode.js · Fastify · simple-git"]
  BE <--> Repos["Local Git Repos\nRepo A (Legacy) & Repo B (Modern)"]
  BE <--> AI["AI Agent\nGemini / OpenAI / Offline Mock"]
  BE <--> Store["Local Store\ndata/workspace-store.json"]
```

---

## Quick Start

**Requirements:** Node.js `>= 20` and Git `>= 2.30`.

```bash
# 1. Clone and install dependencies
git clone https://github.com/aloonespace-hash/cmRvMvOtherLng.git
cd cmRvMvOtherLng
npm install

# 2. Generate the built-in PHP (A) → Go (B) demo Git repositories
npm run seed:demo

# 3. Start both Backend (4000) and Frontend (5173)
npm run dev
```

Open **`http://localhost:5173`** in your browser.

- Click **Open Folders** to load any two local directories on your machine.
- Click **Mock Agent** in the top-right corner to add a **Gemini** or **OpenAI** API key.
- *(Windows PowerShell)* Use `npm.cmd` instead of `npm` if script execution is restricted.

---

## Roadmap & Future Ideas

Planned directions to grow CrossLang Diff further:

- [ ] **Local LLM & Code Privacy Guard** — Support local models (Ollama / LM Studio) plus automatic secret redaction and PII/code sanitization before sending context to any LLM.
- [ ] **AI Auto-Discover Mappings** — Scan Repo A and Repo B automatically to suggest initial folder, file, and symbol mappings without manual setup.
- [ ] **Real Multi-Language AST Parsing (`web-tree-sitter`)** — Upgrade symbol extraction from regex to true AST parsing across PHP, Go, TypeScript, Java, Python, C#, and Rust.
- [ ] **API Contract & Parity Runner** — Send the same test request to Legacy Server A and New Server B and diff HTTP status codes and JSON payloads side by side.
- [ ] **Automated Verification & Test Sync** — Generate cross-language parity test cases from each mapping to confirm identical edge-case behavior.
- [ ] **GitHub PR Integration & Team Mode** — Sync review comments, AI scores, and exported ADR traces directly into Pull Requests for team reviews.
- [ ] **Portable Single-File Export** — Export a full migration review bundle (mappings, flow diagrams, and trace history) as a shareable report.

---

## Project Structure

```text
├── shared/            # Shared TypeScript types
├── server/            # Fastify API, local FS picker, simple-git, AI Agent
├── client/            # React + Vite + Monaco + React Flow UI
├── scripts/           # Demo PHP & Go Git repo generator
├── docs/screenshots/  # README screenshots
└── DESIGN.md          # Obsidian Graphite design system tokens
```

---

## Credits & License

- **Co-Designed & Supported by:** **Gemini (Agents)** — architecture design, Obsidian Graphite UI/UX design system (`DESIGN.md`), and full-stack engineering support.
- **License:** MIT © CrossLang Diff
