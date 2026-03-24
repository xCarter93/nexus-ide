# NEXUS IDE

## AI-First Integrated Development Environment

**MVP Requirements & Project Plan**

Version 1.0  •  March 2026

**CONFIDENTIAL — Internal Planning Document**

---

## Table of Contents

1. Executive Summary
2. Market Landscape & Competitive Analysis
3. Core Vision: The 2D Canvas Paradigm
4. Technical Architecture
5. Technology Stack Recommendations
6. Feature Specification (MVP)
7. Agent Orchestration System
8. Multi-Repo & Context Switching
9. Security & API Key Management
10. Development Roadmap & Phases
11. Risk Analysis
12. Success Metrics & KPIs
13. Appendix: Technology Comparison Matrix

---

## 1. Executive Summary

Nexus IDE is a next-generation, AI-first integrated development environment designed to fundamentally reimagine how developers interact with agentic AI workflows across multiple projects and repositories. Unlike existing tools that bolt AI capabilities onto traditional IDE paradigms, Nexus introduces a proprietary 2D spatial canvas as its primary interface, enabling developers to visually orchestrate AI agents, terminals, browser windows, code editors, and repository contexts within a single unified workspace.

The current landscape of AI-assisted development tools—Cursor, Windsurf, GitHub Copilot, and others—has demonstrated the transformative potential of LLM-powered coding. However, these tools share a fundamental limitation: they remain anchored to the single-project, single-window paradigm inherited from VS Code. Developers working across multiple repositories, microservices, or monorepo workspaces are forced to juggle separate windows, losing context and fragmenting their agentic workflows.

Nexus solves this by introducing three key innovations:

- **The Canvas Workspace:** A pannable, zoomable 2D infinite canvas where each project, terminal, browser, and agent session exists as a positioned node. Developers get a bird's-eye view of their entire development environment with visual connections between related processes.
- **Unified Agent Orchestration:** A proprietary system for spawning, monitoring, linking, and coordinating AI agents across repositories. Agents can be visually connected to their associated codebases, terminals, and browser previews, all visible and manageable from the canvas.
- **BYOK Model Flexibility:** Full bring-your-own-key support for Claude, OpenAI Codex, Gemini, and local models via Ollama, ensuring developers are never locked into a single AI provider.

This document outlines the complete MVP specification, technology stack recommendations, development roadmap, and risk analysis for Nexus IDE.

---

## 2. Market Landscape & Competitive Analysis

### 2.1 Current AI IDE Ecosystem

The AI-assisted development market has consolidated around several key players, each with distinct approaches and limitations. Understanding these competitors is critical to identifying Nexus's differentiation opportunities.

| Product | Approach | Strengths | Key Limitations |
|---------|----------|-----------|-----------------|
| Cursor | VS Code fork with deep AI | Composer multi-file editing, strong codebase indexing, inline AI | Single-project focus, no spatial canvas, closed ecosystem |
| Windsurf (Codeium) | Standalone IDE + JetBrains ext. | Cascade multi-step agent, Arena Mode for model comparison | No multi-repo orchestration, traditional panel layout |
| VS Code + Copilot | Extension-based AI | Massive ecosystem, agent mode, GitHub integration | AI bolted on, not AI-first; single-window paradigm |
| Zed | Rust-native, GPU-rendered | 120fps performance, real-time collab, Tree-sitter + LSP hybrid | Smaller extension ecosystem, no canvas concept |
| Eclipse Theia | Open framework for custom IDEs | Fully modular, VS Code ext. compatible, Theia AI framework | Requires significant customization, no canvas UI |
| Antigravity | Free AI IDE | Diverse model support, free during preview | Early stage, limited documentation |
| Void / PearAI | Privacy-first VS Code forks | Open source, BYOK support, data sovereignty | Limited features vs. incumbents, small teams |

### 2.2 Market Gaps Nexus Addresses

| Gap | Current Reality | Nexus Solution |
|-----|----------------|----------------|
| Multi-repo management | Separate windows per project; no unified view | Canvas nodes per repo with visual connections and shared agent context |
| Agent visibility | Agents run in chat panels with no spatial awareness | Agent sessions as canvas nodes linked to repos, terminals, and outputs |
| Context switching | Cmd+Tab between windows; mental overhead | Pan/zoom on canvas; instant focus on any project node |
| Agent-to-process linking | No visual connection between agent and its terminal/browser | Explicit edges on canvas connecting agents to their I/O surfaces |
| Model flexibility | Most IDEs lock into one provider or charge premium | BYOK architecture with provider-agnostic agent abstraction |

### 2.3 Key Industry Trends (2025–2026)

- **MCP Adoption:** The Model Context Protocol, donated to the Linux Foundation's Agentic AI Foundation by Anthropic, Block, and OpenAI, has become the de facto standard for connecting AI agents to external tools and data sources. Over 84% of developers now use or plan to use AI tools.
- **Agent-to-Agent Protocols:** Google's A2A (Agent-to-Agent) protocol and complementary standards like ACP and ANP are enabling multi-agent orchestration patterns that Nexus can leverage.
- **Hybrid IDE Architecture:** Modern editors like Zed and Helix have proven that combining Tree-sitter for fast syntax parsing with LSP for semantic intelligence delivers superior performance—10x faster highlighting with full semantic features.
- **Electron Alternatives:** Tauri v2 has emerged as a serious Electron competitor, offering app sizes under 10MB vs. Electron's 100MB+, with 30–40MB idle RAM vs. 200–400MB, while maintaining full web-tech frontend compatibility.
- **Infinite Canvas Interfaces:** Tools like tldraw, Excalidraw, and Haystack IDE have validated the infinite canvas as a productive spatial interface for complex workflows, with tldraw's SDK now supporting custom React shapes, multiplayer, and AI agent integration.

---

## 3. Core Vision: The 2D Canvas Paradigm

### 3.1 The Canvas as Primary Interface

The central innovation of Nexus is replacing the traditional IDE panel/tab layout with a 2D infinite canvas as the primary workspace metaphor. Instead of arranging code editors, terminals, and browsers in fixed split-pane layouts, every development surface becomes a node on a spatial canvas that can be freely positioned, grouped, connected, resized, and navigated.

This is not a whiteboard bolted onto an IDE. The canvas IS the IDE. Every element developers interact with—code editors, terminals, agent chat sessions, browser previews, file explorers, diff views—lives as a first-class canvas node.

### 3.2 Canvas Node Types

| Node Type | Description | Key Capabilities |
|-----------|-------------|------------------|
| Project Node | Represents a repository or project workspace | File tree, git status, settings; serves as anchor for child nodes |
| Editor Node | Monaco-powered code editor panel | Full LSP support, inline AI completions, multi-tab, syntax highlighting |
| Terminal Node | xterm.js-based terminal emulator | Shell sessions, command history, linkable to agents for command execution |
| Agent Node | AI agent chat/task session | Conversational UI, task status, model selector, context scope display |
| Browser Node | Embedded web preview (WebView) | Live reload, URL bar, dev tools toggle, responsive sizing |
| Diff Node | Side-by-side or unified diff viewer | Git diff, agent-proposed changes review, accept/reject controls |
| Notes Node | Markdown note-taking surface | Rich text, checklists, @-mentions of other nodes, agent-generated summaries |
| Pipeline Node | Visual workflow/automation builder | Connect agent steps, conditional branching, approval gates |

### 3.3 Canvas Interactions

- **Pan & Zoom:** Infinite canvas with smooth pan (scroll/drag) and zoom (pinch/scroll). Minimap for orientation.
- **Node Connections (Edges):** Visual lines connecting related nodes—e.g., an Agent Node connected to its target Editor Node, Terminal Node, and Browser Node. Edges indicate data flow and process ownership.
- **Grouping & Frames:** Drag nodes into named groups (e.g., "Frontend Service", "Backend API") for visual organization. Groups can be collapsed/expanded.
- **Quick Focus:** Double-click any node to zoom-to-fit it in the viewport. Keyboard shortcut (Cmd+1, Cmd+2...) for bookmarked canvas positions.
- **Snap-to-Layout:** Auto-arrange nodes in grid, tree, or force-directed layouts with one click. Manual positioning is always preserved.
- **Canvas Search:** Global search bar that searches across all nodes—file contents, terminal history, agent conversations, and node names.

### 3.4 Traditional Mode (Fallback)

For developers who prefer a conventional IDE layout, Nexus offers a "Classic Mode" that presents a familiar VS Code-style panel arrangement. Classic Mode uses the same underlying node system but renders nodes in a fixed split-pane layout rather than on the canvas. Developers can switch between Canvas and Classic modes at any time, with node positions preserved.

---

## 4. Technical Architecture

### 4.1 High-Level Architecture

Nexus follows a layered architecture separating the shell (desktop runtime), the canvas engine (spatial UI), the IDE core (editor, terminal, file system), and the agent orchestration layer.

| Layer | Responsibility | Key Technologies |
|-------|---------------|-----------------|
| Desktop Shell | Native window management, OS integration, IPC, auto-update | Electron (MVP) with migration path to Tauri v2 |
| Canvas Engine | 2D spatial layout, node rendering, edges, pan/zoom, minimap | React + tldraw SDK or React Flow (xyflow) |
| IDE Core | Code editing, file system, terminal, git, LSP, Tree-sitter | Monaco Editor, xterm.js, node-pty, isomorphic-git |
| Agent Layer | LLM integration, agent lifecycle, MCP client, tool execution | Custom orchestration + MCP SDK + provider adapters |
| State & Storage | Canvas state, project configs, agent history, settings | SQLite (local) + Zustand/Jotai (in-memory) |
| Extension System | Plugin API for custom nodes, tools, themes, AI providers | Custom plugin host (VS Code ext. compatibility layer) |

### 4.2 Process Architecture

The application follows a multi-process model similar to VS Code and Electron best practices:

- **Main Process:** Electron/Tauri main process handling window management, native menus, file system access, auto-update, and IPC routing. Manages the lifecycle of all child processes.
- **Renderer Process (Canvas):** The primary UI process running React with the canvas engine. Renders all canvas nodes, handles user interactions, and communicates with backend services via IPC.
- **Extension Host Process:** Sandboxed Node.js process running extensions and plugins. Communicates with the renderer via message passing. Isolates extension crashes from the main UI.
- **LSP Server Processes:** One process per active language server (TypeScript, Python, Rust, etc.). Managed by the IDE Core and fed editor state for completions, diagnostics, and refactoring.
- **Terminal Processes:** node-pty spawned shell processes, one per Terminal Node. Connected to xterm.js instances in the renderer via IPC streams.
- **Agent Worker Processes:** Dedicated workers for each active AI agent session. Handle streaming LLM responses, tool execution, MCP client connections, and agent state management.

### 4.3 Data Flow

When a developer creates an agent task on the canvas, the following flow occurs:

- Developer creates Agent Node on canvas and draws edges to target Editor and Terminal nodes
- Canvas Engine registers the node connections and sends agent configuration to the Agent Layer
- Agent Layer spawns an Agent Worker process with the linked context (file paths, terminal state, current diffs)
- Agent Worker connects to the selected LLM provider using the developer's API key via the secure credential store
- Agent Worker optionally connects to relevant MCP servers (GitHub, file system, database, etc.)
- LLM responses stream back to the Agent Node UI; tool calls are routed to linked Terminal/Editor nodes
- Changes proposed by the agent appear as a Diff Node connected to the original Editor Node
- Developer reviews, accepts/rejects changes on the canvas; state is persisted to SQLite

---

## 5. Technology Stack Recommendations

### 5.1 Desktop Runtime: Electron (MVP) → Tauri (v2)

| Criteria | Electron | Tauri v2 |
|----------|----------|----------|
| Bundle Size | ~100–150 MB (ships Chromium) | ~5–10 MB (uses system WebView) |
| Idle RAM | 200–400 MB | 30–40 MB |
| Launch Time | 1–2 seconds | < 0.5 seconds |
| Backend Language | Node.js (JavaScript) | Rust (with JS bridge) |
| Ecosystem | Massive, mature, battle-tested | Growing rapidly, v2 stable |
| Cross-Platform | Windows, macOS, Linux | Windows, macOS, Linux, mobile (v2) |
| Security Model | Permissive by default, must lock down | Locked down by default, opt-in access |
| Monaco/xterm.js | Native support, proven | Full support via WebView |
| Recommendation | Use for MVP (faster dev, larger talent pool) | Migrate post-MVP for performance |

### 5.2 Canvas Engine

| Option | Architecture | Best For | Recommendation |
|--------|-------------|----------|----------------|
| tldraw SDK | React, DOM-based canvas, custom shapes as React components | Interactive embedded widgets, AI integrations, multiplayer | PRIMARY: Best for embedding full IDE surfaces (editors, terminals) as canvas nodes |
| React Flow (xyflow) | React, node-based graph UI, handles/edges | Workflow builders, node editors, DAG visualization | ALTERNATIVE: Better for pipeline/workflow views; could complement tldraw |
| Excalidraw | React, SVG-based whiteboard | Freehand drawing, diagramming | NOT RECOMMENDED: Too focused on drawing, not interactive widgets |
| Custom (Canvas2D/WebGL) | Low-level rendering | Maximum performance control | NOT RECOMMENDED for MVP: Too much engineering overhead |

tldraw is the recommended canvas engine because its DOM-based rendering means any React component—including Monaco editors, xterm.js terminals, and iframe-based browser previews—can be embedded as a canvas node. This is a critical capability that SVG or Canvas2D-based engines cannot provide. tldraw also offers multiplayer support, a runtime Editor API, and an active ecosystem of AI integrations.

### 5.3 Code Editor: Monaco Editor

Monaco Editor, the same editor core powering VS Code, is the only viable choice for production-grade code editing. It provides IntelliSense, syntax highlighting via TextMate grammars, multi-cursor editing, minimap, diff viewer, and Language Server Protocol integration. The monaco-languageclient library from TypeFox enables full LSP support within custom web applications.

For enhanced performance, we will layer Tree-sitter on top of Monaco for incremental syntax parsing, enabling sub-millisecond updates on keystroke—critical for maintaining UI responsiveness within the canvas environment where multiple editors may be visible simultaneously.

### 5.4 Terminal: xterm.js + node-pty

xterm.js is the industry-standard web terminal emulator, used by VS Code, Theia, Hyper, and Azure Cloud Shell. Paired with node-pty for spawning pseudo-terminal processes, it provides a full terminal experience including ANSI color support, Unicode rendering, and shell integration. xterm.js supports both Electron and Tauri environments seamlessly.

### 5.5 AI/Agent Infrastructure

| Component | Technology | Purpose |
|-----------|-----------|---------|
| LLM Provider Abstraction | Custom adapter layer | Unified API across Claude, OpenAI, Gemini, Ollama, etc. |
| MCP Client | Official MCP TypeScript SDK | Connect agents to external tools (GitHub, databases, file systems) |
| Agent Orchestration | Custom state machine + mcp-agent patterns | Manage agent lifecycle, context, tool routing, and multi-step workflows |
| Credential Store | Electron safeStorage / OS keychain | Secure storage for API keys, encrypted at rest |
| Streaming | Server-Sent Events / WebSocket | Real-time LLM response streaming to Agent Nodes |
| Context Engine | Tree-sitter AST + vector embeddings | Codebase-aware context selection for agent prompts |

### 5.6 Full Stack Summary

| Category | Technology | Version/Notes |
|----------|-----------|---------------|
| Language | TypeScript | Strict mode, throughout the entire application |
| UI Framework | React 19 | Concurrent features for smooth canvas rendering |
| Canvas Engine | tldraw SDK | v4.x with custom shape kit |
| Code Editor | Monaco Editor | Via @monaco-editor/react |
| Terminal | xterm.js + node-pty | Latest stable |
| Syntax Parsing | Tree-sitter (WASM) | web-tree-sitter for in-browser parsing |
| Language Intelligence | LSP (via monaco-languageclient) | TypeScript, Python, Rust, Go, etc. |
| Desktop Shell | Electron 34+ (MVP) / Tauri v2 (post-MVP) | Multi-process architecture |
| State Management | Zustand + SQLite | In-memory for UI, persisted for projects/history |
| Build System | Vite + Turborepo | Monorepo with fast HMR |
| AI Protocols | MCP (Model Context Protocol) | Official TypeScript SDK |
| Git Integration | isomorphic-git + native git | In-app git UI + CLI fallback |
| Testing | Vitest + Playwright | Unit + E2E |
| CI/CD | GitHub Actions | Build, test, sign, distribute |

---

## 6. Feature Specification (MVP)

### 6.1 Tier 1: Must Have (MVP Launch)

| Feature | Description | Priority |
|---------|-------------|----------|
| Canvas Workspace | Infinite 2D canvas with pan, zoom, minimap, node creation, and edge connections | P0 |
| Project Nodes | Open local folders as project nodes with file tree, git status indicator | P0 |
| Editor Nodes | Monaco-based code editors embeddable as canvas nodes with full LSP support | P0 |
| Terminal Nodes | xterm.js terminals as canvas nodes, each running independent shell sessions | P0 |
| Agent Nodes | Chat-based AI agent interface with streaming responses and tool call visualization | P0 |
| BYOK Configuration | Settings panel for adding API keys for Claude, OpenAI, Gemini, Ollama endpoints | P0 |
| Agent-Node Linking | Draw edges from Agent nodes to Editor/Terminal/Browser nodes to define agent scope | P0 |
| File Management | Create, rename, delete, move files/folders within Project Nodes | P0 |
| Basic Git Operations | Commit, push, pull, branch, status visible per Project Node | P0 |
| Search | Global search across all open projects, files, terminal history, and agent conversations | P0 |
| Settings & Themes | User preferences, keybindings, dark/light themes | P0 |
| Classic Mode Toggle | Switch between canvas view and traditional split-pane layout | P0 |

### 6.2 Tier 2: Should Have (Fast Follow)

| Feature | Description | Priority |
|---------|-------------|----------|
| Browser Nodes | Embedded web preview (WebView/iframe) with live reload and URL bar | P1 |
| Diff Review Nodes | Agent-proposed changes shown as reviewable diffs with accept/reject | P1 |
| MCP Integration | Connect agents to MCP servers (GitHub, Slack, databases, file system tools) | P1 |
| Multi-Agent Sessions | Run multiple agents simultaneously, each scoped to different projects/tasks | P1 |
| Canvas Groups/Frames | Group related nodes into named frames; collapse/expand groups | P1 |
| Auto-Layout | One-click arrange nodes in grid, tree, or force-directed layout | P1 |
| Agent Templates | Pre-built agent configurations for common tasks (code review, refactoring, docs) | P1 |
| Extension API (Basic) | Plugin system for custom node types and AI provider adapters | P1 |
| Snippet Library | Shared code snippets accessible from any Editor Node | P1 |

### 6.3 Tier 3: Nice to Have (Post-MVP)

| Feature | Description | Priority |
|---------|-------------|----------|
| Real-Time Collaboration | Multiplayer canvas editing via CRDT sync (tldraw sync) | P2 |
| Pipeline Nodes | Visual workflow builder for multi-step agent automations | P2 |
| Voice Interface | Voice commands for agent interaction and canvas navigation | P2 |
| Notes Nodes | Markdown note-taking surfaces on the canvas | P2 |
| VS Code Extension Compat | Run a subset of VS Code extensions via compatibility layer | P2 |
| Cloud Workspace Sync | Sync canvas state and project configs across devices | P2 |
| Tauri Migration | Port from Electron to Tauri v2 for smaller footprint | P2 |
| Team Features | Shared canvas templates, team model configurations, usage dashboards | P2 |

---

## 7. Agent Orchestration System

### 7.1 Agent Lifecycle

Each Agent Node on the canvas represents a discrete agent session with a well-defined lifecycle:

- **Idle:** Agent Node exists on canvas but has no active task. Ready to accept instructions.
- **Configuring:** Developer is drawing edges to define the agent's scope (which repos, terminals, browsers it can access).
- **Running:** Agent is actively processing a task—sending prompts to LLM, executing tool calls, streaming responses.
- **Awaiting Review:** Agent has proposed changes (visible as connected Diff Nodes) and is waiting for developer approval.
- **Completed:** Task finished. Agent history is preserved; session can be resumed or archived.
- **Error:** Agent encountered a failure. Error details shown in node; retry/debug options available.

### 7.2 Context Scoping via Canvas Edges

The canvas's edge system is the primary mechanism for defining an agent's execution context. When a developer draws an edge from an Agent Node to other nodes, this establishes:

| Edge Target | Context Provided to Agent | Agent Capability Unlocked |
|-------------|--------------------------|--------------------------|
| Project Node | Full file tree, git state, project config | Read/write files, run git commands, understand project structure |
| Editor Node | Currently open file content, cursor position, selections | Edit specific files, suggest inline changes, understand current work |
| Terminal Node | Terminal output history, running processes | Execute commands, read output, install packages, run tests |
| Browser Node | Current URL, page content (via MCP) | Navigate pages, inspect elements, test UI changes |
| Another Agent Node | Other agent's conversation history and outputs | Collaborate on tasks, hand off work, share context |

This visual scoping system is Nexus's key differentiator. In existing AI IDEs, agent context is implicitly defined by the open file or selected text. In Nexus, context is explicitly, visually, and flexibly defined by the developer through canvas connections. An agent connected to three project nodes has cross-repository awareness—something no existing tool provides natively.

### 7.3 MCP Integration Architecture

Nexus implements the Model Context Protocol client specification to connect agents to external tool servers. Each agent worker process can maintain connections to multiple MCP servers simultaneously.

- **Built-in MCP Servers:** Nexus ships with MCP servers for local file system access, Git operations, terminal command execution, and browser automation.
- **Community MCP Servers:** Developers can connect to any standards-compliant MCP server—GitHub, Slack, PostgreSQL, Jira, Confluence, and hundreds more in the growing ecosystem.
- **Custom MCP Servers:** The extension API allows developers to create and register custom MCP servers for proprietary tools and workflows.

The MCP transport layer supports both stdio (local servers) and Streamable HTTP (remote servers), with auto-discovery and configuration managed through a visual MCP connection panel in the settings.

---

## 8. Multi-Repo & Context Switching

### 8.1 The Multi-Repo Problem

Modern development increasingly involves working across multiple repositories simultaneously—microservices, shared libraries, monorepo packages, infrastructure-as-code alongside application code. Current IDEs force developers into one of two unsatisfying patterns: opening separate IDE windows per repository (losing overview and shared context), or using monorepo tooling that still treats each package as isolated.

Nexus solves this at the canvas level. Each repository is a Project Node on the canvas. Developers arrange them spatially to reflect their mental model of the system—frontend next to its API, API next to its database migration repo, shared libraries positioned between their consumers.

### 8.2 Canvas-Based Context Switching

- **Spatial Navigation:** Pan the canvas to move between projects. The spatial position creates muscle memory—"frontend is top-left, API is center, infra is bottom-right."
- **Bookmarked Views:** Save named canvas positions (viewport + zoom level) for instant recall. Cmd+1 for "Full System View," Cmd+2 for "Frontend Focus," Cmd+3 for "Database Work."
- **Focus Mode:** Double-click a Project Node to zoom in and collapse all other nodes to minimal indicators. The focused project expands to fill the viewport like a traditional IDE. Press Escape to return to canvas view.
- **Cross-Repo Search:** Search across all open projects simultaneously. Results are grouped by project with quick-jump to the relevant canvas position.
- **Shared Terminal Nodes:** Terminal Nodes can be positioned between projects for commands that span repos (e.g., docker-compose, integration tests, deployment scripts).

### 8.3 Agent Cross-Repo Awareness

When an Agent Node is connected to multiple Project Nodes via canvas edges, it gains cross-repository awareness. This enables uniquely powerful workflows:

- An agent connected to both a frontend and API repo can update an API endpoint and its corresponding frontend client code in a single task
- An agent with access to a shared types library and its consumer repos can propagate type changes across the system
- A code review agent connected to multiple service repos can assess the impact of a change across service boundaries
- A documentation agent with cross-repo access can generate architecture documentation that reflects the actual system topology

---

## 9. Security & API Key Management

### 9.1 BYOK (Bring Your Own Key) Architecture

Nexus never stores, transmits, or proxies API keys through any Nexus-operated server. All LLM API calls are made directly from the developer's machine to the provider's API endpoint. Keys are stored locally using the operating system's native secure credential store.

| Platform | Credential Store | Encryption |
|----------|-----------------|------------|
| macOS | Keychain Access (via Electron safeStorage) | AES-256 with hardware-backed key |
| Windows | Credential Manager (DPAPI) | User-scoped DPAPI encryption |
| Linux | libsecret (GNOME Keyring / KWallet) | Session-scoped encryption |

### 9.2 Supported LLM Providers

| Provider | Models | Connection |
|----------|--------|------------|
| Anthropic (Claude) | Claude Opus 4.6, Sonnet 4.6, Haiku 4.5 | Direct API (api.anthropic.com) |
| OpenAI | GPT-4.1, Codex, o-series | Direct API (api.openai.com) |
| Google (Gemini) | Gemini 3 Pro, Flash | Direct API (generativelanguage.googleapis.com) |
| Ollama (Local) | Llama, CodeLlama, Mistral, Qwen, etc. | Local HTTP (localhost:11434) |
| OpenRouter | Aggregated access to 100+ models | Direct API (openrouter.ai/api) |
| Custom/Self-Hosted | Any OpenAI-compatible API | Configurable base URL |

### 9.3 Security Principles

- **Zero Trust Agent Execution:** Agents require explicit permission for file writes, terminal commands, and network requests. All tool calls are logged and can be approved individually.
- **MCP Security:** MCP server connections require explicit developer approval. Tool descriptions are treated as untrusted. Nexus implements toxic flow analysis to detect potential prompt injection or tool poisoning.
- **Extension Sandboxing:** Extensions run in isolated processes with capability-based permissions. No extension can access API keys, file system, or network without explicit grants.
- **Local-First:** All project data, canvas state, and agent history is stored locally by default. No telemetry or data collection without explicit opt-in.

---

## 10. Development Roadmap & Phases

### Phase 1: Foundation (Weeks 1–8)

*Goal: Working canvas with basic IDE functionality.*

- Set up monorepo with Turborepo, TypeScript strict, Vite, React 19
- Initialize Electron shell with multi-process architecture
- Integrate tldraw SDK as canvas engine with custom node type system
- Implement Project Node with file tree (read-only)
- Implement Editor Node with Monaco Editor (basic editing, syntax highlighting)
- Implement Terminal Node with xterm.js + node-pty
- Canvas interactions: pan, zoom, minimap, node creation, basic edge drawing
- Local persistence with SQLite for canvas state

**Deliverable:** Desktop app where you can open folders, edit files, and run terminals on an infinite canvas.

### Phase 2: AI Integration (Weeks 9–16)

*Goal: Agent nodes with BYOK and context scoping.*

- Build LLM provider abstraction layer with adapter pattern
- Implement BYOK settings UI and OS keychain integration
- Build Agent Node with streaming chat UI
- Implement canvas edge-based context scoping (Agent → Editor, Terminal, Project)
- Add basic tool execution: file read/write, terminal commands via agent
- Implement Diff Node for reviewing agent-proposed changes
- Add model selector per Agent Node (choose provider + model)
- Basic MCP client integration for local file system and git

**Deliverable:** AI agents that can read your code, execute commands, and propose changes—all visually connected on the canvas.

### Phase 3: Multi-Repo & Polish (Weeks 17–24)

*Goal: Production-ready multi-repo workflow with polished UX.*

- Full LSP integration via monaco-languageclient (TypeScript, Python, Rust, Go)
- Tree-sitter WASM integration for fast syntax parsing
- Full git integration: commit, push, pull, branch, merge, status per Project Node
- Multi-agent sessions with independent contexts
- Canvas groups/frames for organizing related nodes
- Auto-layout algorithms (grid, tree, force-directed)
- Global search across all nodes (files, terminals, agents)
- Classic Mode toggle (traditional split-pane layout)
- Bookmarked canvas views and keyboard shortcuts
- Browser Node with embedded WebView for live preview
- Agent templates for common tasks
- Settings, themes, keybindings system

**Deliverable:** Feature-complete MVP ready for private beta.

### Phase 4: Beta & Extension Ecosystem (Weeks 25–32)

*Goal: Private beta, extension API, community feedback loop.*

- Private beta release to select developers (target: 100–500 users)
- Extension API for custom nodes, AI providers, themes, and tools
- Community MCP server directory integration
- Performance optimization: lazy rendering, virtualized canvas, memory profiling
- Crash reporting, telemetry (opt-in), and auto-update system
- Documentation: user guide, extension development guide, API reference
- Bug fixing and UX refinement based on beta feedback

**Deliverable:** Public beta with extension ecosystem.

---

## 11. Risk Analysis

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Canvas performance with many nodes | High | High | Virtualized rendering (only render visible nodes), LOD system for zoomed-out views, offscreen node hibernation |
| Monaco + tldraw integration complexity | Medium | High | Early proof-of-concept spike in Phase 1; fallback to iframe-based editor nodes if direct embedding fails |
| Electron memory overhead with multiple editors/terminals | High | Medium | Aggressive process pooling, shared LSP instances, lazy initialization of non-visible nodes |
| MCP security vulnerabilities | Medium | High | Implement tool approval flows, MCP-scan integration, toxic flow analysis, sandboxed tool execution |
| BYOK credential leakage | Low | Critical | OS-level keychain only, no in-memory key caching, process isolation for API calls |
| Competing with Cursor/Windsurf feature velocity | High | Medium | Focus on canvas differentiation rather than feature parity; build community around unique workflow |
| User adoption friction (new paradigm) | Medium | High | Classic Mode as onramp; excellent onboarding tutorial; canvas features are opt-in enhancements |
| Tree-sitter WASM performance in browser | Low | Medium | Use web-tree-sitter with WASM; benchmark early; fallback to TextMate grammars for highlighting |

---

## 12. Success Metrics & KPIs

### 12.1 MVP Launch Metrics (Phase 3 Completion)

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Canvas render FPS | ≥ 60fps with 20+ visible nodes | Performance profiling in DevTools |
| Editor node responsiveness | < 50ms keystroke-to-render | Instrumented event timing |
| Agent response streaming | First token < 500ms after send | Network timing instrumentation |
| App cold start | < 3 seconds to interactive canvas | Automated startup benchmark |
| Memory usage (10 nodes) | < 500 MB total process RAM | OS process monitoring |
| Crash rate | < 1% of sessions | Crash reporting telemetry |

### 12.2 Beta Success Metrics

| Metric | Target | Timeline |
|--------|--------|----------|
| Private beta signups | 500+ developers | Week 25 |
| Weekly active users | 200+ during beta | Weeks 25–32 |
| Average session duration | > 45 minutes | Ongoing |
| Multi-repo usage | > 40% of users open 2+ projects | Weeks 28–32 |
| Agent feature adoption | > 60% of users create Agent Nodes | Weeks 28–32 |
| Canvas vs. Classic Mode | > 50% primarily use Canvas Mode | Weeks 28–32 |
| NPS score | ≥ 40 | Survey at week 30 |
| Bug reports | < 20 critical/high per week | Ongoing |

---

## 13. Appendix: Technology Comparison Matrix

### 13.1 IDE Framework Comparison

| Framework | Type | VS Code Ext. Support | AI Framework | License |
|-----------|------|---------------------|-------------|---------|
| Eclipse Theia | Full IDE platform | Yes (via Open VSX) | Theia AI (built-in) | EPL 2.0 |
| Monaco Editor | Editor component only | N/A (editor only) | None (add your own) | MIT |
| VS Code OSS | Full IDE (fork base) | Yes (marketplace) | Copilot extension | MIT |
| Zed (GPUI) | Custom Rust framework | No (own extension system) | Built-in agent editing | Apache 2.0 / AGPL |

### 13.2 Canvas Framework Comparison

| Framework | Rendering | Custom React Nodes | Multiplayer | License |
|-----------|-----------|-------------------|-------------|---------|
| tldraw SDK | DOM (React components) | Yes (first-class) | Yes (tldraw sync) | tldraw License (free dev) |
| React Flow (xyflow) | DOM (React components) | Yes (custom nodes) | Community solutions | MIT |
| Excalidraw | SVG/Canvas2D | Limited | Yes (built-in) | MIT |
| Konva / react-konva | HTML5 Canvas | No (Canvas2D shapes) | No | MIT |
| Fabric.js | HTML5 Canvas | No | No | MIT |

### 13.3 Key Open Source Dependencies

| Package | Purpose | GitHub Stars | License |
|---------|---------|-------------|---------|
| tldraw/tldraw | Infinite canvas SDK | 42k+ | tldraw License |
| microsoft/monaco-editor | Code editor component | 42k+ | MIT |
| xtermjs/xterm.js | Terminal emulator | 18k+ | MIT |
| MCP TypeScript SDK | MCP TypeScript SDK | Active dev | MIT |
| isomorphic-git | JavaScript git implementation | 7k+ | MIT |
| web-tree-sitter | Tree-sitter WASM bindings | Active | MIT |
| xyflow/xyflow | Node-based UI (alternative canvas) | 28k+ | MIT |
| zustand | Lightweight state management | 50k+ | MIT |

---

*End of Document*

Nexus IDE — MVP Requirements & Project Plan v1.0
